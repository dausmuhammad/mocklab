import test from "node:test";
import assert from "node:assert/strict";
import { authenticateLdap, escapeLdapFilter, provisionLdapUser } from "../lib/ldap-auth.js";
import { authProvider, ldapConfig } from "../lib/ldap-config.js";
import { validateProductionConfig } from "../lib/production-config.js";
import { ldapFixture } from "./helpers/ldap-fixture.js";

const env = { LDAP_URL: "ldap://directory.example.test:389" };
const guid = Buffer.from("00112233445566778899aabbccddeeff", "hex");
const entry = { objectGUID: guid, sAMAccountName: "12345", displayName: "Pengguna Kantor", mail: "USER@example.test" };

test("client LDAP asli melakukan bind/search v3 lewat TCP tanpa memaksa TLS pada ldap://", async () => {
  const server = await ldapFixture();
  try {
    const settings = { env: { LDAP_URL: server.url } };
    assert.equal(await authenticateLdap("qa-ldap", "wrong", settings), null);
    const result = await authenticateLdap("qa-ldap", "fixture-password-only", settings);
    assert.equal(result.email, "qa-ldap-fixture@example.test");
    assert.equal(result.ldapId, "dc=muf,dc=co,dc=id:112233445566778899aabbccddeeff00");
    assert.equal(server.operations.filter((tag) => tag === 0x60).length, 2);
    assert.equal(server.operations.filter((tag) => tag === 0x63).length, 1);
  } finally { await server.close(); }
});
function fixture(entries = [entry], { bindError, searchError, tlsError } = {}) {
  const calls = [];
  const client = {
    async startTLS(options) { calls.push(["tls", options]); if (tlsError) throw tlsError; },
    async bind(dn, password) { calls.push(["bind", dn, password]); if (bindError) throw bindError; },
    async search(dn, options) {
      calls.push(["search", dn, options]);
      if (searchError) throw searchError;
      return { searchEntries: entries, searchReferences: ["ldap://untrusted.example.test"] };
    },
    async unbind() { calls.push(["unbind"]); },
  };
  return { calls, createClient(options) { calls.push(["create", options]); return client; } };
}

test("LDAP default, validasi konfigurasi dan startup produksi", () => {
  assert.equal(authProvider({}), "ldap");
  assert.equal(authProvider({ AUTH_PROVIDER: "local" }), "local");
  assert.throws(() => authProvider({ AUTH_PROVIDER: "unknown" }));
  assert.equal(ldapConfig(env).baseDN, "dc=muf,dc=co,dc=id");
  for (const LDAP_URL of [undefined, "https://host", "ldap://user:pass@host", "ldap://host/path", "ldap://replace-with-host:389"])
    assert.throws(() => ldapConfig({ LDAP_URL }));
  assert.throws(() => ldapConfig({ ...env, LDAP_STARTTLS: "yes" }));
  assert.throws(() => ldapConfig({ LDAP_URL: "ldaps://host:636", LDAP_STARTTLS: "true" }));
  const production = { DATABASE_URL: "postgresql://user:pass@host/db", AUTH_SECRET: "a".repeat(48), AUTH_URL: "https://app.example.test" };
  assert.throws(() => validateProductionConfig(production), /LDAP_URL/);
  assert.doesNotThrow(() => validateProductionConfig({ ...production, ...env }));
});

test("bind MUF, search subtree terbatas, identitas GUID dan cleanup tanpa referral", async () => {
  const f = fixture();
  const result = await authenticateLdap(" 12345 ", "password-kantor", { env, createClient: f.createClient });
  assert.deepEqual(result, { ldapId: `dc=muf,dc=co,dc=id:${guid.toString("hex")}`, name: "Pengguna Kantor", email: "user@example.test" });
  assert.deepEqual(f.calls.map(([operation]) => operation), ["create", "bind", "search", "unbind"]);
  assert.deepEqual(f.calls[1], ["bind", "muf\\12345", "password-kantor"]);
  assert.equal(f.calls[2][1], "dc=muf,dc=co,dc=id");
  assert.equal(f.calls[2][2].filter, "(sAMAccountName=12345)");
  assert.equal(f.calls[2][2].scope, "sub");
  assert.equal(f.calls[2][2].sizeLimit, 2);
  assert.equal(f.calls[0][1].tlsOptions, undefined);
  assert.equal(f.calls[0][1].connectTimeout, 5000);
});

test("input kosong ditolak sebelum koneksi dan filter mencegah injeksi", async () => {
  for (const [username, password] of [["", "pass"], ["12345", ""], ["muf\\12345", "pass"], ["user@host", "pass"], ["user\0", "pass"], [null, "pass"], ["12345", null]]) {
    const f = fixture();
    assert.equal(await authenticateLdap(username, password, { env, createClient: f.createClient }), null);
    assert.equal(f.calls.length, 0);
  }
  assert.equal(escapeLdapFilter("a*)(x=\\\0)"), "a\\2a\\29\\28x=\\5c\\00\\29");
  const f = fixture([]);
  await authenticateLdap("a*)(objectClass=*)", "pass", { env, createClient: f.createClient });
  assert.equal(f.calls[2][2].filter, "(sAMAccountName=a\\2a\\29\\28objectClass=\\2a\\29)");
});

test("password salah, hasil ambigu, GUID hilang dan akun tidak sesuai ditolak", async () => {
  const badBind = fixture([], { bindError: { code: 49 } });
  assert.equal(await authenticateLdap("12345", "wrong", { env, createClient: badBind.createClient }), null);
  assert.deepEqual(badBind.calls.map(([op]) => op), ["create", "bind", "unbind"]);
  for (const entries of [[], [entry, entry], [{ ...entry, objectGUID: "not-binary" }], [{ ...entry, sAMAccountName: "other" }]]) {
    const f = fixture(entries);
    assert.equal(await authenticateLdap("12345", "pass", { env, createClient: f.createClient }), null);
    assert.equal(f.calls.at(-1)[0], "unbind");
  }
});

test("StartTLS sebelum password, validasi sertifikat dan tanpa fallback", async () => {
  const f = fixture();
  await authenticateLdap("12345", "pass", { env: { ...env, LDAP_STARTTLS: "true" }, createClient: f.createClient });
  assert.deepEqual(f.calls.map(([op]) => op), ["create", "tls", "bind", "search", "unbind"]);
  assert.equal(f.calls[1][1].rejectUnauthorized, true);
  assert.equal(f.calls[0][1].tlsOptions, undefined);
  const failed = fixture([], { tlsError: new Error("private directory details") });
  await assert.rejects(authenticateLdap("12345", "pass", { env: { ...env, LDAP_STARTTLS: "true" }, createClient: failed.createClient }), /^Error: Autentikasi LDAP tidak tersedia\.$/);
  assert.deepEqual(failed.calls.map(([op]) => op), ["create", "tls", "unbind"]);
  const ldaps = fixture();
  await authenticateLdap("12345", "pass", { env: { LDAP_URL: "ldaps://directory.example.test:636" }, createClient: ldaps.createClient });
  assert.equal(ldaps.calls[0][1].tlsOptions.rejectUnauthorized, true);
  const disconnected = fixture([], { searchError: new Error("connection failed") });
  await assert.rejects(authenticateLdap("12345", "pass", { env, createClient: disconnected.createClient }), /LDAP tidak tersedia/);
  assert.equal(disconnected.calls.at(-1)[0], "unbind");
});

test("akun tanpa mail mendapat alamat internal stabil, bukan email input pengguna", async () => {
  const f = fixture([{ ...entry, mail: undefined, displayName: undefined }]);
  const profile = await authenticateLdap("12345", "pass", { env, createClient: f.createClient });
  assert.equal(profile.email, `ldap-${guid.toString("hex")}@users.invalid`);
  assert.equal(profile.name, "12345");
});

test("provisioning memakai identitas AD, tidak menggabungkan akun lokal lewat email", async () => {
  let saved;
  const db = { user: { async upsert(options) { saved = options; return { id: "stable-id", ...options.create }; } } };
  const profile = { ldapId: "directory:guid", name: "User", email: "user@example.test" };
  assert.equal((await provisionLdapUser(db, profile)).id, "stable-id");
  assert.deepEqual(saved.where, { ldapId: profile.ldapId });
  assert.deepEqual(saved.update, { name: "User" });
  assert.deepEqual(saved.create, { ...profile, passwordHash: null });
  // A unique-email conflict must propagate; it must never trigger email-based linking.
  const conflict = new Error("unique email conflict");
  await assert.rejects(provisionLdapUser({ user: { upsert: async () => { throw conflict; } } }, profile), conflict);
});
