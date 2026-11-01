import { auth } from "@/auth";
import { db } from "./db";
import { canManage, MAX_REQUEST_BYTES } from "./rules";
import { appOrigin } from "./origin";
export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}
export async function userId() {
  const session = await auth();
  if (!session?.user?.id) throw new HttpError(401, "Silakan login kembali.");
  return session.user.id;
}
export async function ownedProject(id, uid, tx = db) {
  const p = await tx.project.findUnique({ where: { id } });
  if (!canManage(uid, p)) throw new HttpError(404, "Proyek tidak ditemukan.");
  return p;
}
export async function ownedEndpoint(id, uid, tx = db) {
  const e = await tx.endpoint.findUnique({
    where: { id },
    include: { project: true },
  });
  if (!e || !canManage(uid, e.project))
    throw new HttpError(404, "Endpoint tidak ditemukan.");
  return e;
}
export async function readLimited(request, limit = MAX_REQUEST_BYTES) {
  if (Number(request.headers.get("content-length")) > limit)
    throw new HttpError(413, "Ukuran request melebihi batas.");
  const reader = request.body?.getReader();
  if (!reader) return "";
  let size = 0;
  const chunks = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new HttpError(413, "Ukuran request melebihi batas.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
export async function jsonInput(request) {
  try {
    return JSON.parse(await readLimited(request, 320000));
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "JSON tidak valid.");
  }
}
export function assertOrigin(request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== appOrigin(request.url))
    throw new HttpError(403, "Origin tidak diizinkan.");
}
export function versionOf(data) {
  if (!Number.isInteger(data.version) || data.version < 1)
    throw new HttpError(400, "Versi data wajib disertakan.");
  return data.version;
}
export function changed(result) {
  if (!result.count)
    throw new HttpError(
      409,
      "Data telah berubah. Muat ulang sebelum menyimpan.",
    );
}
export async function transaction(fn) {
  return db.$transaction(fn, { isolationLevel: "Serializable" });
}
export function api(fn) {
  return async (request, context) => {
    try {
      if (!["GET", "HEAD"].includes(request.method)) assertOrigin(request);
      return await fn(request, context);
    } catch (e) {
      if (e.name === "ZodError")
        return Response.json(
          {
            error: "Periksa formulir.",
            fields: e.issues.map((i) => ({
              path: i.path.join("."),
              message: i.message,
            })),
          },
          { status: 400 },
        );
      if (e.code === "P2002")
        return Response.json(
          {
            error:
              "Slug, nama scenario, atau kombinasi method dan path sudah digunakan.",
          },
          { status: 409 },
        );
      if (e.code === "P2034")
        return Response.json(
          {
            error:
              "Perubahan bersamaan terdeteksi. Muat ulang dan coba kembali.",
          },
          { status: 409 },
        );
      return Response.json(
        {
          error:
            e instanceof HttpError
              ? e.message
              : "Database tidak tersedia atau operasi gagal. Periksa koneksi server.",
          fields: e.fields,
        },
        { status: e.status || 503 },
      );
    }
  };
}
