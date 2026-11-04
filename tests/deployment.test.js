import test from "node:test";
import assert from "node:assert/strict";
import { validateProductionConfig } from "../lib/production-config.js";
import { appOrigin } from "../lib/origin.js";
const valid = {
  AUTH_PROVIDER: "local",
  DATABASE_URL: "postgresql://user:password@db:5432/mocklab",
  AUTH_SECRET: "a".repeat(48),
  AUTH_URL: "https://mocklab.example.com",
};
test("konfigurasi produksi menolak secret kosong, placeholder, dan URL tidak aman", () => {
  assert.doesNotThrow(() => validateProductionConfig(valid));
  for (const patch of [
    { AUTH_SECRET: "short" },
    { AUTH_SECRET: "replace-with" },
    { DATABASE_URL: "mysql://db/mocklab" },
    { AUTH_URL: "http://public.example.com" },
    { AUTH_URL: "https://example.com/login" },
    { AUTH_URL: "https://example.com?key=secret" },
  ])
    assert.throws(() => validateProductionConfig({ ...valid, ...patch }));
  assert.doesNotThrow(() =>
    validateProductionConfig({ ...valid, AUTH_URL: "http://127.0.0.1:3001" }),
  );
});
test("origin produksi memakai domain publik, bukan alamat internal reverse proxy", () => {
  assert.equal(
    appOrigin("http://app:3000/api/manage/projects", {
      NODE_ENV: "production",
      AUTH_URL: valid.AUTH_URL,
    }),
    valid.AUTH_URL,
  );
  assert.equal(
    appOrigin("http://localhost:3000/test", {
      NODE_ENV: "development",
      AUTH_URL: valid.AUTH_URL,
    }),
    "http://localhost:3000",
  );
});
