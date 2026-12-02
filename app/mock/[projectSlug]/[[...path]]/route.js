import { createHash, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import {
  matchEndpoint,
  selectScenario,
  scenarioSchema,
  MAX_REQUEST_BYTES,
} from "@/lib/rules";
import { readLimited } from "@/lib/server";
import { appOrigin } from "@/lib/origin";
import {
  requestValidationSchema,
  validateRequestBody,
} from "@/lib/request-validation";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request, context) {
  const started = Date.now();
  const { projectSlug, path = [] } = await context.params;
  let project, endpoint, scenario;
  const cors = new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  async function finish(body, status) {
    if (project && request.method !== "OPTIONS") {
      try {
        await db.$transaction(async (tx) => {
          await tx.requestLog.deleteMany({
            where: {
              projectId: project.id,
              createdAt: { lt: new Date(Date.now() - 7 * 86400000) },
            },
          });
          const boundary = await tx.requestLog.findMany({
            where: { projectId: project.id },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            skip: 9999,
            take: 1,
            select: { createdAt: true },
          });
          if (boundary[0])
            await tx.requestLog.deleteMany({
              where: {
                projectId: project.id,
                createdAt: { lte: boundary[0].createdAt },
              },
            });
          await tx.requestLog.create({
            data: {
              projectId: project.id,
              endpointId: endpoint?.id,
              scenarioId: scenario?.id,
              method: request.method,
              path: endpoint?.path || "(tidak cocok)",
              status,
              duration: Date.now() - started,
            },
          });
        });
      } catch {
        /* Do not log request data or credentials. */
      }
    }
    if ([204, 205, 304].includes(status))
      return new Response(null, { status, headers: cors });
    cors.set("Content-Type", "application/json; charset=utf-8");
    return new Response(JSON.stringify(body), { status, headers: cors });
  }
  try {
    project = await db.project.findUnique({
      where: { slug: projectSlug },
      include: { apiKeys: true },
    });
    if (!project || !project.active)
      return finish(
        { error: "Proyek mock tidak ditemukan atau nonaktif." },
        404,
      );
    const origin = request.headers.get("origin");
    if (origin) {
      cors.set("Vary", "Origin");
      if (project.corsOrigins.includes(origin)) {
        cors.set("Access-Control-Allow-Origin", origin);
        cors.set(
          "Access-Control-Expose-Headers",
          "cache-control, content-language, x-mock-scenario, x-request-id, retry-after",
        );
      } else if (origin !== appOrigin(request.url))
        return finish(
          { error: "Origin tidak diizinkan oleh konfigurasi proyek." },
          403,
        );
    }
    if (request.method === "OPTIONS") {
      cors.set(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      );
      cors.set("Access-Control-Allow-Headers", "Content-Type, X-API-Key, X-Mock-Scenario, Accept, X-Request-ID");
      cors.set("Access-Control-Max-Age", "600");
      return finish(null, 204);
    }
    if (project.accessMode === "API_KEY") {
      const supplied = request.headers.get("x-api-key") || "";
      const hash = createHash("sha256").update(supplied).digest();
      if (
        !supplied ||
        !project.apiKeys.some((k) =>
          timingSafeEqual(Buffer.from(k.hash, "hex"), hash),
        )
      )
        return finish(
          { error: "API key tidak valid. Gunakan header X-API-Key." },
          401,
        );
    }
    const requestText = await readLimited(request, MAX_REQUEST_BYTES);
    const endpoints = await db.endpoint.findMany({
      where: { projectId: project.id, method: request.method, active: true },
      include: { scenarios: true },
    });
    endpoint = matchEndpoint(endpoints, request.method, `/${path.join("/")}`);
    if (!endpoint)
      return finish(
        { error: "Endpoint aktif untuk method dan path ini tidak ditemukan." },
        404,
      );
    const validation = requestValidationSchema.parse(
      endpoint.requestValidation,
    );
    if (validation.enabled && request.method !== "GET") {
      const contentType = (request.headers.get("content-type") || "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      if (
        contentType !== "application/json" &&
        !/^application\/[a-z0-9.+-]+\+json$/.test(contentType)
      )
        return finish(
          {
            success: false,
            message: "Gunakan Content-Type: application/json.",
          },
          415,
        );
      let body;
      try {
        body = requestText.trim() ? JSON.parse(requestText) : null;
      } catch {
        return finish(
          { success: false, message: "Request body bukan JSON yang valid." },
          400,
        );
      }
      const checked = validateRequestBody(body, validation);
      if (!checked.valid)
        return finish(
          {
            success: false,
            message: "Validasi request body gagal.",
            errors: checked.errors,
          },
          422,
        );
    }
    const requestedScenario = request.headers.get("x-mock-scenario");
    if (requestedScenario !== null && (!requestedScenario.trim() || requestedScenario.length > 200))
      return finish({ error: "X-Mock-Scenario harus berisi ID atau nama scenario, maksimum 200 karakter." }, 400);
    scenario = selectScenario(endpoint.scenarios, requestedScenario?.trim() ?? null);
    if (!scenario)
      return finish(
        { error: requestedScenario !== null ? "Scenario yang diminta tidak ditemukan pada endpoint ini." : "Endpoint belum memiliki scenario default." },
        requestedScenario !== null ? 404 : 503,
      );
    const safe = scenarioSchema.parse(scenario);
    await new Promise((resolve) => setTimeout(resolve, safe.delay));
    for (const [key, value] of Object.entries(safe.headers))
      cors.set(key, value);
    cors.set("X-Mock-Resolved-Scenario", scenario.id);
    return finish(safe.body, safe.status);
  } catch (error) {
    return finish(
      {
        error:
          error.status === 413
            ? "Request maksimum 64 KiB."
            : "Layanan mock belum tersedia. Periksa koneksi database dan konfigurasi scenario.",
      },
      error.status === 413 ? 413 : 503,
    );
  }
}
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
