import { randomBytes, createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  api,
  userId,
  ownedProject,
  ownedEndpoint,
  jsonInput,
  HttpError,
  versionOf,
  changed,
  transaction,
} from "@/lib/server";
import {
  projectSchema,
  endpointSchema,
  scenarioSchema,
  normalizePattern,
  ambiguous,
  METHODS,
} from "@/lib/rules";

const detail = {
  endpoints: {
    include: { scenarios: { orderBy: { createdAt: "asc" } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  },
  apiKeys: { select: { id: true, prefix: true, createdAt: true } },
  _count: { select: { logs: true } },
};
const cleanScenario = (data) => ({
  ...data,
  body: data.body === null ? Prisma.DbNull : data.body,
});
async function route(request, context) {
  const uid = await userId();
  const { parts } = await context.params;
  const [resource, id, action] = parts;
  const url = new URL(request.url);
  const method = request.method;
  if (resource === "overview" && method === "GET") {
    const since = new Date(Date.now() - 7 * 86400000);
    const where = { project: { ownerId: uid }, createdAt: { gte: since } };
    const [projects, activeEndpoints, requests, distribution, recent] =
      await Promise.all([
        db.project.findMany({
          where: { ownerId: uid },
          include: { _count: { select: { endpoints: true, logs: true } } },
          orderBy: { updatedAt: "desc" },
        }),
        db.endpoint.count({
          where: { project: { ownerId: uid }, active: true },
        }),
        db.requestLog.count({ where }),
        db.requestLog.groupBy({ by: ["status"], where, _count: true }),
        db.requestLog.findMany({
          where,
          take: 8,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          include: {
            project: { select: { name: true } },
            scenario: { select: { name: true } },
          },
        }),
      ]);
    return Response.json({
      projects,
      activeEndpoints,
      requests,
      distribution,
      recent,
      since,
    });
  }
  if (resource === "projects") {
    if (method === "GET") {
      if (id) {
        await ownedProject(id, uid);
        return Response.json(
          await db.project.findUnique({ where: { id }, include: detail }),
        );
      }
      return Response.json(
        await db.project.findMany({
          where: {
            ownerId: uid,
            name: {
              contains: url.searchParams.get("q") || "",
              mode: "insensitive",
            },
          },
          include: { _count: { select: { endpoints: true, logs: true } } },
          orderBy: { updatedAt: "desc" },
        }),
      );
    }
    const data = await jsonInput(request);
    if (method === "POST" && !id)
      return Response.json(
        await db.project.create({
          data: { ...projectSchema.parse(data), ownerId: uid },
        }),
        { status: 201 },
      );
    await ownedProject(id, uid);
    if (method === "POST" && action === "rotate-key") {
      const key = `ml_${randomBytes(32).toString("hex")}`;
      await transaction(async (tx) => {
        await ownedProject(id, uid, tx);
        changed(
          await tx.project.updateMany({
            where: { id, version: versionOf(data) },
            data: { version: { increment: 1 } },
          }),
        );
        await tx.apiKey.deleteMany({ where: { projectId: id } });
        await tx.apiKey.create({
          data: {
            projectId: id,
            hash: createHash("sha256").update(key).digest("hex"),
            prefix: key.slice(0, 10),
          },
        });
      });
      return Response.json({ key });
    }
    if (method === "PUT") {
      changed(
        await db.project.updateMany({
          where: { id, ownerId: uid, version: versionOf(data) },
          data: { ...projectSchema.parse(data), version: { increment: 1 } },
        }),
      );
      return Response.json({ ok: true });
    }
    if (method === "DELETE") {
      changed(
        await db.project.deleteMany({
          where: { id, ownerId: uid, version: versionOf(data) },
        }),
      );
      return Response.json({ ok: true });
    }
  }
  if (resource === "endpoints") {
    if (method === "GET" && !id)
      return Response.json(
        await db.endpoint.findMany({
          where: { project: { ownerId: uid } },
          include: {
            project: { select: { id: true, name: true } },
            scenarios: true,
          },
          orderBy: { updatedAt: "desc" },
        }),
      );
    if (method === "GET" && id) {
      await ownedEndpoint(id, uid);
      return Response.json(
        await db.endpoint.findUnique({
          where: { id },
          include: {
            scenarios: { orderBy: { createdAt: "asc" } },
            project: { select: { id: true, name: true, slug: true } },
          },
        }),
      );
    }
    const data = await jsonInput(request);
    if (method === "DELETE") {
      await ownedEndpoint(id, uid);
      changed(
        await db.endpoint.deleteMany({
          where: { id, version: versionOf(data), project: { ownerId: uid } },
        }),
      );
      return Response.json({ ok: true });
    }
    const result = await transaction(async (tx) => {
      let existing;
      let projectId = data.projectId;
      if (id) {
        existing = await ownedEndpoint(id, uid, tx);
        projectId = existing.projectId;
      }
      await ownedProject(projectId, uid, tx);
      if (action === "duplicate" && method === "POST") {
        const scenarios = await tx.responseScenario.findMany({
          where: { endpointId: id },
        });
        const suffix = randomBytes(3).toString("hex");
        return tx.endpoint.create({
          data: {
            projectId,
            name: `${existing.name.slice(0, 85)} (salinan)`,
            description: existing.description,
            requestValidation: existing.requestValidation,
            method: existing.method,
            path: `${existing.path === "/" ? "" : existing.path}/copy-${suffix}`,
            pattern: `${existing.pattern === "/" ? "" : existing.pattern}/copy-${suffix}`,
            active: false,
            scenarios: {
              create: scenarios.map((s) =>
                cleanScenario({
                  name: s.name,
                  status: s.status,
                  headers: s.headers,
                  body: s.body,
                  delay: s.delay,
                  isDefault: s.isDefault,
                }),
              ),
            },
          },
        });
      }
      const parsed = endpointSchema.parse(data);
      const others = await tx.endpoint.findMany({
        where: {
          projectId,
          method: parsed.method,
          ...(id ? { id: { not: id } } : {}),
        },
      });
      if (others.some((e) => ambiguous(e.path, parsed.path)))
        throw new HttpError(
          409,
          "Pola path duplikat atau ambigu dengan endpoint lain. Gunakan pola yang lebih spesifik.",
        );
      if (id) {
        changed(
          await tx.endpoint.updateMany({
            where: { id, version: versionOf(data) },
            data: {
              ...parsed,
              pattern: normalizePattern(parsed.path),
              version: { increment: 1 },
            },
          }),
        );
        return { id };
      }
      return tx.endpoint.create({
        data: { ...parsed, pattern: normalizePattern(parsed.path), projectId },
      });
    });
    return Response.json(result, { status: id ? 200 : 201 });
  }
  if (resource === "scenarios") {
    const data = await jsonInput(request);
    const result = await transaction(async (tx) => {
      const existing = id
        ? await tx.responseScenario.findUnique({ where: { id } })
        : null;
      if (id && !existing)
        throw new HttpError(404, "Scenario tidak ditemukan.");
      const endpointId = existing?.endpointId || data.endpointId;
      await ownedEndpoint(endpointId, uid, tx);
      if (method === "DELETE") {
        changed(
          await tx.responseScenario.deleteMany({
            where: { id, version: versionOf(data) },
          }),
        );
        return { ok: true };
      }
      const parsed = scenarioSchema.parse(data);
      if (parsed.isDefault)
        await tx.responseScenario.updateMany({
          where: {
            endpointId,
            isDefault: true,
            ...(id ? { id: { not: id } } : {}),
          },
          data: { isDefault: false, version: { increment: 1 } },
        });
      if (id) {
        changed(
          await tx.responseScenario.updateMany({
            where: { id, version: versionOf(data) },
            data: { ...cleanScenario(parsed), version: { increment: 1 } },
          }),
        );
        return { id };
      }
      return tx.responseScenario.create({
        data: { ...cleanScenario(parsed), endpointId },
      });
    });
    return Response.json(result, { status: id ? 200 : 201 });
  }
  if (resource === "logs" && method === "GET") {
    const page = Number(url.searchParams.get("page") || 1);
    if (!Number.isInteger(page) || page < 1 || page > 100000) throw new HttpError(400, "Halaman log harus bilangan bulat antara 1 dan 100.000.");
    const projectId = url.searchParams.get("projectId");
    const status = Number(url.searchParams.get("status"));
    const successOnly = url.searchParams.get("status") === "success";
    const m = url.searchParams.get("method");
    if (m && !METHODS.includes(m)) throw new HttpError(400, "Method filter tidak valid.");
    if (url.searchParams.has("status") && !successOnly && ![200, 300, 400, 500].includes(status)) throw new HttpError(400, "Filter status tidak valid.");
    const where = {
      project: { ownerId: uid },
      ...(projectId ? { projectId } : {}),
      ...(successOnly ? { status: { gte: 200, lt: 400 } } : status ? { status: { gte: status, lt: status + 100 } } : {}),
      ...(m ? { method: m } : {}),
      createdAt: { gte: new Date(Date.now() - 7 * 86400000) },
    };
    const [items, total] = await Promise.all([
      db.requestLog.findMany({
        where,
        skip: (page - 1) * 15,
        take: 15,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          project: { select: { name: true } },
          scenario: { select: { name: true } },
        },
      }),
      db.requestLog.count({ where }),
    ]);
    return Response.json({ items, total, page });
  }
  throw new HttpError(404, "Operasi tidak ditemukan.");
}
export const GET = api(route);
export const POST = api(route);
export const PUT = api(route);
export const DELETE = api(route);
