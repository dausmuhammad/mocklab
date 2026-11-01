import test from "node:test";
import assert from "node:assert/strict";
import {
  ambiguous,
  canManage,
  matchEndpoint,
  normalizePattern,
  selectScenario,
  scenarioSchema,
  projectSchema,
  endpointSchema,
} from "../lib/rules.js";
const endpoint = (path, method = "GET", active = true) => ({
  path,
  method,
  active,
});
test("otorisasi menolak pengguna lain dan pengguna tanpa sesi", () => {
  assert.equal(canManage("alice", { ownerId: "alice" }), true);
  assert.equal(canManage("bob", { ownerId: "alice" }), false);
  assert.equal(canManage(null, { ownerId: "alice" }), false);
  assert.equal(canManage("alice", null), false);
});
test("route statis diprioritaskan, terlepas urutan deklarasi", () => {
  const endpoints = [endpoint("/users/:id"), endpoint("/users/me")];
  assert.equal(matchEndpoint(endpoints, "GET", "/users/me").path, "/users/me");
  assert.equal(
    matchEndpoint(endpoints.reverse(), "GET", "/users/me").path,
    "/users/me",
  );
  assert.equal(
    matchEndpoint(endpoints, "GET", "/users/123").path,
    "/users/:id",
  );
  assert.equal(matchEndpoint(endpoints, "POST", "/users/123"), null);
  assert.equal(
    matchEndpoint([endpoint("/users", "GET", false)], "GET", "/users"),
    null,
  );
});
test("route ambigu ditolak dan pola parameter dinormalisasi", () => {
  assert.equal(ambiguous("/users/:id", "/users/:userId"), true);
  assert.equal(ambiguous("/:kind/new", "/users/:id"), true);
  assert.equal(ambiguous("/users/me", "/users/:id"), false);
  assert.equal(ambiguous("/users/:id", "/posts/:id"), false);
  assert.equal(ambiguous("/users", "/users/:id"), false);
  assert.equal(normalizePattern("/users/:name"), "/users/:");
});
test("scenario default eksplisit; tidak mengambil scenario acak", () => {
  assert.equal(
    selectScenario([
      { name: "error", isDefault: false },
      { name: "ok", isDefault: true },
    ]).name,
    "ok",
  );
  assert.equal(selectScenario([{ name: "ok", isDefault: false }]), null);
});
test("scenario per request dipilih berdasarkan ID atau nama tanpa fallback default", () => {
  const scenarios = [{ id: "ok-id", name: "Berhasil", isDefault: true }, { id: "error-id", name: "Tidak ditemukan", isDefault: false }];
  assert.equal(selectScenario(scenarios, "error-id").name, "Tidak ditemukan");
  assert.equal(selectScenario(scenarios, "Tidak ditemukan").id, "error-id");
  assert.equal(selectScenario(scenarios, "tidak-ada"), null);
  assert.equal(selectScenario(scenarios).id, "ok-id");
  assert.equal(scenarios[1].isDefault, false);
});
const valid = {
  name: "Berhasil",
  status: 200,
  body: { ok: true },
  headers: {},
  delay: 0,
  isDefault: true,
};
test("validasi response, batas delay dan ukuran body", () => {
  assert.equal(scenarioSchema.safeParse(valid).success, true);
  for (const patch of [
    { status: 204 },
    { status: 205 },
    { status: 304 },
    { delay: 5001 },
    { delay: -1 },
    { status: 199 },
    { body: "x".repeat(262145) },
    { headers: { "Set-Cookie": "session=secret" } },
    { headers: { "x-request-id": "a\r\nb" } },
    { headers: { "Content-Type": "text/html" } },
    { headers: { "Access-Control-Allow-Origin": "*" } },
  ])
    assert.equal(
      scenarioSchema.safeParse({ ...valid, ...patch }).success,
      false,
      JSON.stringify(patch).slice(0, 100),
    );
  assert.equal(
    scenarioSchema.safeParse({ ...valid, status: 204, body: null }).success,
    true,
  );
  assert.equal(
    scenarioSchema.safeParse({
      ...valid,
      headers: { "x-request-id": "bad\u0000value" },
    }).success,
    false,
  );
});
test("CORS dan pola path divalidasi sebelum disimpan", () => {
  assert.equal(
    projectSchema.safeParse({
      name: "Demo",
      slug: "demo",
      corsOrigins: ["https://example.com"],
    }).success,
    true,
  );
  assert.equal(
    projectSchema.safeParse({
      name: "Demo",
      slug: "demo",
      corsOrigins: ["https://example.com/path"],
    }).success,
    false,
  );
  for (const path of [
    "/users/:id/:id",
    "/users/../x",
    "https://example.com",
    "/users?key=secret",
  ])
    assert.equal(
      endpointSchema.safeParse({ name: "Demo", method: "GET", path }).success,
      false,
    );
});
