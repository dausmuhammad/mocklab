import { PrismaClient, Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { normalizePattern } from "../lib/rules.js";
const db = new PrismaClient();
async function main() {
  if (
    !process.env.SEED_PASSWORD ||
    process.env.SEED_PASSWORD.length < 12 ||
    process.env.SEED_PASSWORD.startsWith("replace-")
  )
    throw new Error("Atur SEED_PASSWORD minimal 12 karakter pada .env.");
  const email = (
    process.env.SEED_EMAIL || "developer@mocklab.local"
  ).toLowerCase();
  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Developer",
      passwordHash: await bcrypt.hash(process.env.SEED_PASSWORD, 12),
    },
  });
  const existing = await db.project.findUnique({
    where: { slug: "customer-portal-api" },
  });
  if (existing) {
    console.info("Seed contoh sudah tersedia; data yang ada dipertahankan.");
    return;
  }
  const fictional = {
    id: 1,
    name: "Nadia Pratama",
    email: "nadia@example.test",
    role: "customer",
  };
  const configs = [
    [
      "GET",
      "/users",
      "Daftar pengguna",
      200,
      {
        data: [
          fictional,
          {
            id: 2,
            name: "Arif Wicaksono",
            email: "arif@example.test",
            role: "customer",
          },
        ],
        total: 2,
      },
    ],
    ["GET", "/users/:id", "Detail pengguna", 200, { data: fictional }],
    [
      "POST",
      "/users",
      "Buat pengguna",
      201,
      { data: fictional, message: "Pengguna berhasil dibuat" },
    ],
    [
      "PATCH",
      "/users/:id",
      "Perbarui pengguna",
      200,
      { data: fictional, message: "Pengguna berhasil diperbarui" },
    ],
    ["DELETE", "/users/:id", "Hapus pengguna", 204, null],
  ];
  await db.project.create({
    data: {
      ownerId: user.id,
      name: "Customer Portal API",
      slug: "customer-portal-api",
      description:
        "Mock layanan pengguna untuk integrasi customer portal. Data fiktif, siap untuk pengembangan frontend.",
      endpoints: {
        create: configs.map(([method, path, name, status, body]) => ({
          method,
          path,
          pattern: normalizePattern(path),
          name,
          description: `${name} pada Customer Portal. Response JSON statis.`,
          scenarios: {
            create: [
              {
                name: "Berhasil",
                status,
                body: body === null ? Prisma.DbNull : body,
                isDefault: true,
                headers: { "x-mock-scenario": "success" },
              },
              ...(path.includes(":id")
                ? [
                    {
                      name: "Data tidak ditemukan",
                      status: 404,
                      body: { error: "Pengguna tidak ditemukan" },
                    },
                  ]
                : []),
              ...(["POST", "PATCH"].includes(method)
                ? [
                    {
                      name: "Validasi gagal",
                      status: 422,
                      body: {
                        error: "Validasi gagal",
                        fields: { email: "Format email tidak valid" },
                      },
                    },
                  ]
                : []),
              {
                name: "Server error",
                status: 500,
                body: { error: "Terjadi kesalahan server" },
                delay: 300,
              },
            ],
          },
        })),
      },
    },
  });
  console.info(
    "Akun dan proyek Customer Portal API siap. Password tidak ditampilkan.",
  );
}
main()
  .catch(() => {
    console.error(
      "Seed gagal. Periksa koneksi database dan SEED_PASSWORD (minimal 12 karakter).",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
