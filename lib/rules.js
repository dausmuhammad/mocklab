import { z } from "zod";
import { requestValidationSchema } from "./request-validation.js";

export const MAX_REQUEST_BYTES = 65536;
export const MAX_RESPONSE_BYTES = 262144;
export const MAX_DELAY = 5000;
export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
export const SAFE_HEADERS = [
  "cache-control",
  "content-language",
  "x-mock-scenario",
  "x-request-id",
  "retry-after",
];
export const projectSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Gunakan huruf kecil, angka, dan tanda hubung.",
    )
    .max(80),
  description: z.string().max(1000).default(""),
  active: z.boolean().default(true),
  accessMode: z.enum(["PUBLIC", "API_KEY"]).default("PUBLIC"),
  corsOrigins: z
    .array(
      z
        .string()
        .url()
        .refine((v) => {
          try {
            return (
              ["http:", "https:"].includes(new URL(v).protocol) &&
              new URL(v).origin === v
            );
          } catch {
            return false;
          }
        }, "Masukkan origin tanpa path."),
    )
    .max(20)
    .default([]),
});
export function normalizePattern(path) {
  return path
    .split("/")
    .map((s) => (s.startsWith(":") ? ":" : s))
    .join("/");
}
export const endpointSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().max(1000).default(""),
    method: z.enum(METHODS),
    path: z
      .string()
      .max(200)
      .regex(
        /^\/(?:[A-Za-z0-9._~-]+|:[A-Za-z][A-Za-z0-9_]*)(?:\/(?:[A-Za-z0-9._~-]+|:[A-Za-z][A-Za-z0-9_]*))*$|^\/$/,
        "Contoh path: /users atau /users/:id.",
      )
      .refine((p) => {
        const names = p.split("/").filter((s) => s.startsWith(":"));
        return (
          new Set(names).size === names.length &&
          !p.split("/").some((s) => s === "." || s === "..")
        );
      }, "Parameter harus unik; segmen . dan .. tidak diizinkan."),
    active: z.boolean().default(true),
    requestValidation: requestValidationSchema.optional(),
  })
  .superRefine((endpoint, ctx) => {
    if (endpoint.method === "GET" && endpoint.requestValidation?.enabled)
      ctx.addIssue({
        code: "custom",
        path: ["requestValidation"],
        message:
          "GET tidak menggunakan request body. Nonaktifkan validasi body atau pilih method lain.",
      });
  });
export const scenarioSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    status: z.number().int().min(200).max(599),
    headers: z
      .record(z.string(), z.string().max(500))
      .default({})
      .superRefine((h, ctx) => {
        for (const [key, val] of Object.entries(h))
          if (
            !SAFE_HEADERS.includes(key.toLowerCase()) ||
            /[^\x20-\x7e]/.test(val)
          )
            ctx.addIssue({
              code: "custom",
              message: `Header ${key} tidak diizinkan atau mengandung karakter non-ASCII/control. Allowlist: ${SAFE_HEADERS.join(", ")}.`,
            });
        if (
          new Set(Object.keys(h).map((k) => k.toLowerCase())).size !==
          Object.keys(h).length
        )
          ctx.addIssue({ code: "custom", message: "Nama header duplikat." });
      }),
    body: z.json().nullable(),
    delay: z.number().int().min(0).max(MAX_DELAY),
    isDefault: z.boolean().default(false),
  })
  .superRefine((s, ctx) => {
    if ([204, 205, 304].includes(s.status) && s.body !== null)
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message:
          "Status 204, 205, dan 304 harus menggunakan body null (tanpa body).",
      });
    if (Buffer.byteLength(JSON.stringify(s.body)) > MAX_RESPONSE_BYTES)
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: "Response maksimum 256 KiB.",
      });
  });
export function ambiguous(a, b) {
  const aa = a.split("/"),
    bb = b.split("/");
  if (aa.length !== bb.length) return false;
  let aStatic = 0,
    bStatic = 0;
  for (let i = 0; i < aa.length; i++) {
    const ap = aa[i].startsWith(":"),
      bp = bb[i].startsWith(":");
    if (!ap && !bp && aa[i] !== bb[i]) return false;
    if (!ap && bp) aStatic++;
    if (ap && !bp) bStatic++;
  }
  return aStatic === bStatic;
}
export function matchEndpoint(endpoints, method, path) {
  const parts = path.split("/");
  return (
    endpoints
      .filter(
        (e) =>
          e.active &&
          e.method === method &&
          e.path.split("/").length === parts.length &&
          e.path
            .split("/")
            .every((s, i) => s.startsWith(":") || s === parts[i]),
      )
      .sort(
        (a, b) =>
          b.path.split("/").filter((s) => !s.startsWith(":")).length -
          a.path.split("/").filter((s) => !s.startsWith(":")).length,
      )[0] ?? null
  );
}
export function selectScenario(scenarios, requested = null) {
  if (requested !== null)
    return scenarios.find((s) => s.id === requested) ||
      scenarios.find((s) => s.name === requested) || null;
  return scenarios.find((s) => s.isDefault) ?? null;
}
export function canManage(userId, project) {
  return !!userId && !!project && project.ownerId === userId;
}
