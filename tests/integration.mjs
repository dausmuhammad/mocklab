import test from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { addressRequestValidation } from "../lib/request-validation.js";
import { playgroundHeaders } from "../lib/playground.js";

const base = process.env.TEST_BASE_URL || "http://localhost:3000";
const db = new PrismaClient();
const suffix = randomBytes(6).toString("hex");
class Client {
  cookies = new Map();
  async request(path, method = "GET", body, extra = {}) {
    const response = await fetch(base + path, {
      method,
      headers: {
        Origin: base,
        Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...extra,
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "manual",
    });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";")[0];
      const index = pair.indexOf("=");
      this.cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: response.status, data, headers: response.headers, text };
  }
  async login(email, password) {
    const csrf = await this.request("/api/auth/csrf");
    const response = await fetch(base + "/api/auth/callback/credentials", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Auth-Return-Redirect": "1",
        Origin: base,
        Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
      },
      body: new URLSearchParams({
        csrfToken: csrf.data.csrfToken,
        email,
        password,
        callbackUrl: base,
      }),
      redirect: "manual",
    });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";")[0];
      const index = pair.indexOf("=");
      this.cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
    assert.equal(
      (await this.request("/api/auth/session")).data.user.email,
      email,
    );
  }
}
test("alur MVP, otorisasi, integritas, mock publik/API key, dan log sungguhan", async (t) => {
  const userEmail = `integration-${suffix}@example.test`;
  const otherEmail = `other-${suffix}@example.test`;
  const password = randomBytes(24).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await db.user.create({
    data: { email: userEmail, name: "Integration", passwordHash },
  });
  const other = await db.user.create({
    data: { email: otherEmail, name: "Other", passwordHash },
  });
  const client = new Client();
  const stranger = new Client();
  try {
    await t.test("pengelolaan wajib login", async () => {
      assert.equal((await client.request("/api/manage/projects")).status, 401);
      const guide = await client.request("/panduan");
      if (guide.status === 307) {
        assert.equal(new URL(guide.headers.get("location"), base).pathname, "/login");
      } else {
        // App Router can stream the loading boundary before redirecting.
        assert.equal(guide.status, 200);
        assert.match(guide.text, /<meta[^>]*http-equiv="refresh"[^>]*content="[01];url=\/login"/);
      }
      assert.equal(guide.text.includes('"title":"Memahami cara kerja"'), false);
    });
    await client.login(userEmail, password);
    await stranger.login(otherEmail, password);
    const payload = {
      name: "Integration API",
      slug: `integration-${suffix}`,
      description: "Temporary test project",
      active: true,
      accessMode: "PUBLIC",
      corsOrigins: ["https://frontend.example.test"],
    };
    const created = await client.request(
      "/api/manage/projects",
      "POST",
      payload,
    );
    assert.equal(created.status, 201, created.text);
    const project = created.data;
    await t.test(
      "pengguna lain tidak dapat membaca, mengubah, menghapus, atau merotasi key",
      async () => {
        for (const [path, method, body] of [
          [`/api/manage/projects/${project.id}`, "GET"],
          [
            `/api/manage/projects/${project.id}`,
            "PUT",
            { ...payload, version: 1 },
          ],
          [`/api/manage/projects/${project.id}`, "DELETE", { version: 1 }],
          [
            `/api/manage/projects/${project.id}/rotate-key`,
            "POST",
            { version: 1 },
          ],
        ])
          assert.equal(
            (await stranger.request(path, method, body)).status,
            404,
          );
      },
    );
    const endpointBody = {
      projectId: project.id,
      name: "Users",
      method: "GET",
      path: "/users/:id",
      active: true,
    };
    const endpointResult = await client.request(
      "/api/manage/endpoints",
      "POST",
      endpointBody,
    );
    assert.equal(endpointResult.status, 201, endpointResult.text);
    const endpoint = endpointResult.data;
    await t.test(
      "validasi request body tersimpan, terlindungi, dan mengembalikan 400/415/422",
      async () => {
        const payload = {
          projectId: project.id,
          name: "Buat alamat",
          method: "POST",
          path: "/alamat",
          active: true,
          requestValidation: addressRequestValidation,
        };
        const created = await client.request(
          "/api/manage/endpoints",
          "POST",
          payload,
        );
        assert.equal(created.status, 201, created.text);
        const eid = created.data.id;
        const scenario = await client.request("/api/manage/scenarios", "POST", {
          endpointId: eid,
          name: "Berhasil",
          status: 201,
          headers: {},
          body: { success: true },
          delay: 0,
          isDefault: true,
        });
        assert.equal(scenario.status, 201, scenario.text);
        const path = `/mock/${project.slug}/alamat`;
        const valid = {
          label: "Rumah",
          alamat: "Jl. Contoh Melati No. 12",
          kota: "Bandung",
          provinsi: "Jawa Barat",
        };
        const send = (body, headers = { "Content-Type": "application/json" }) =>
          fetch(base + path, { method: "POST", headers, body });
        assert.equal((await send(JSON.stringify(valid))).status, 201);
        for (const input of ["{}", '{"Content-Type":"application/json"}', '{"content-type":"application/json; charset=utf-8"}']) {
          const response = await send(JSON.stringify(valid), playgroundHeaders(input, scenario.data.id));
          assert.equal(response.status, 201, await response.text());
        }
        const invalid = await send(
          JSON.stringify({ label: " ", kota: 123, secret: "do-not-echo" }),
        );
        assert.equal(invalid.status, 422);
        const error = await invalid.json();
        assert.ok(error.errors.alamat);
        assert.ok(error.errors.kota);
        assert.equal(JSON.stringify(error).includes("do-not-echo"), false);
        assert.equal((await send("{invalid")).status, 400);
        assert.equal(
          (await send(JSON.stringify(valid), { "Content-Type": "text/plain" }))
            .status,
          415,
        );
        assert.equal((await send("")).status, 422);
        assert.equal((await send("[]")).status, 422);
        assert.equal(
          (
            await stranger.request(`/api/manage/endpoints/${eid}`, "PUT", {
              ...payload,
              version: 1,
            })
          ).status,
          404,
        );
        assert.equal(
          (
            await client.request(`/api/manage/endpoints/${eid}`, "PUT", {
              ...payload,
              method: "GET",
              version: 1,
            })
          ).status,
          400,
        );
        const legacy = { ...payload, version: 1 };
        delete legacy.requestValidation;
        assert.equal(
          (await client.request(`/api/manage/endpoints/${eid}`, "PUT", legacy))
            .status,
          200,
        );
        assert.equal((await send("{}")).status, 422);
        assert.equal((await send("{}", { "Content-Type": "application/json", "X-Mock-Scenario": scenario.data.id })).status, 422);
        const copy = await client.request(
          `/api/manage/endpoints/${eid}/duplicate`,
          "POST",
          {},
        );
        assert.equal(copy.data.requestValidation.enabled, true);
        assert.equal(
          (
            await db.requestLog.findFirst({
              where: { endpointId: eid, status: 422 },
            })
          ).scenarioId,
          null,
        );
      },
    );
    await t.test("path duplikat dan ambigu ditolak", async () => {
      assert.equal(
        (
          await client.request("/api/manage/endpoints", "POST", {
            ...endpointBody,
            path: "/users/:userId",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await client.request("/api/manage/endpoints", "POST", {
            ...endpointBody,
            path: "/:kind/new",
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await client.request("/api/manage/endpoints", "POST", {
            ...endpointBody,
            path: "/users/me",
          })
        ).status,
        201,
      );
    });
    await t.test(
      "endpoint/scenario tidak dapat diubah pengguna lain",
      async () => {
        assert.equal(
          (await stranger.request(`/api/manage/endpoints/${endpoint.id}`))
            .status,
          404,
        );
        assert.equal(
          (
            await stranger.request("/api/manage/scenarios", "POST", {
              endpointId: endpoint.id,
              name: "Attack",
              status: 200,
              body: {},
              delay: 0,
            })
          ).status,
          404,
        );
      },
    );
    const scenarioBody = {
      endpointId: endpoint.id,
      name: "Success",
      status: 200,
      body: { data: { id: 123, name: "Fictional" } },
      headers: { "x-mock-scenario": "success" },
      delay: 60,
      isDefault: true,
    };
    const first = await client.request(
      "/api/manage/scenarios",
      "POST",
      scenarioBody,
    );
    assert.equal(first.status, 201, first.text);
    const mockPath = `/mock/${project.slug}/users/123`;
    await t.test(
      "response eksternal, delay, header, dan metadata log",
      async () => {
        const started = performance.now();
        const r = await fetch(base + mockPath + "?secret=must-not-be-logged");
        assert.equal(r.status, 200);
        assert.deepEqual(await r.json(), scenarioBody.body);
        assert.equal(r.headers.get("x-mock-scenario"), "success");
        assert.equal(r.headers.get("x-mock-resolved-scenario"), first.data.id);
        assert.ok(performance.now() - started >= 55);
        const logs = (
          await client.request(`/api/manage/logs?projectId=${project.id}`)
        ).data;
        assert.ok(
          logs.items.some(
            (l) =>
              l.scenarioId === first.data.id &&
              l.path === "/users/:id" &&
              l.status === 200,
          ),
        );
        assert.equal(
          JSON.stringify(logs).includes("must-not-be-logged"),
          false,
        );
      },
    );
    await t.test("scenario per request terisolasi, default tetap, dan log sesuai", async () => {
      const alternate = await client.request("/api/manage/scenarios", "POST", {
        ...scenarioBody, name: "Tidak ditemukan", status: 404, body: { error: "Data tidak ditemukan" }, isDefault: false, delay: 0,
      });
      assert.equal(alternate.status, 201);
      const responses = await Promise.all([
        fetch(base + mockPath),
        fetch(base + mockPath, { headers: { "X-Mock-Scenario": alternate.data.id } }),
        fetch(base + mockPath, { headers: { "X-Mock-Scenario": "Tidak ditemukan" } }),
      ]);
      assert.deepEqual(responses.map(r => r.status), [200, 404, 404]);
      assert.deepEqual(responses.map(r => r.headers.get("x-mock-resolved-scenario")), [first.data.id, alternate.data.id, alternate.data.id]);
      assert.deepEqual(await responses[1].json(), { error: "Data tidak ditemukan" });
      const missing = await fetch(base + mockPath, { headers: { "X-Mock-Scenario": "missing" } });
      assert.equal(missing.status, 404);
      assert.equal(missing.headers.has("x-mock-resolved-scenario"), false);
      assert.equal((await fetch(base + mockPath, { headers: { "X-Mock-Scenario": "" } })).status, 400);
      assert.equal((await fetch(base + `/mock/${project.slug}/users/me`, { headers: { "X-Mock-Scenario": alternate.data.id } })).status, 404);
      assert.equal((await db.responseScenario.findUnique({ where: { id: first.data.id } })).isDefault, true);
      assert.equal(await db.requestLog.count({ where: { scenarioId: alternate.data.id, status: 404 } }), 2);
    });
    await t.test(
      "validasi status/body, header berbahaya, ukuran, dan delay",
      async () => {
        for (const patch of [
          { status: 204 },
          { headers: { "Set-Cookie": "secret=abc" } },
          { headers: { "Access-Control-Allow-Origin": "*" } },
          { delay: 5001 },
          { body: "x".repeat(262145) },
        ])
          assert.equal(
            (
              await client.request("/api/manage/scenarios", "POST", {
                ...scenarioBody,
                ...patch,
                name: `Invalid-${randomBytes(3).toString("hex")}`,
              })
            ).status,
            400,
          );
        const r = await fetch(base + mockPath, {
          method: "POST",
          body: "x".repeat(65537),
        });
        assert.equal(r.status, 413);
      },
    );
    await t.test("hanya satu default dan response 204 tanpa body", async () => {
      const second = await client.request("/api/manage/scenarios", "POST", {
        ...scenarioBody,
        name: "No content",
        status: 204,
        body: null,
      });
      assert.equal(second.status, 201, second.text);
      const r = await fetch(base + mockPath);
      assert.equal(r.status, 204);
      assert.equal(await r.text(), "");
      assert.equal(
        await db.responseScenario.count({
          where: { endpointId: endpoint.id, isDefault: true },
        }),
        1,
      );
      assert.equal(
        (
          await client.request(
            `/api/manage/scenarios/${first.data.id}`,
            "PUT",
            { ...scenarioBody, version: first.data.version },
          )
        ).status,
        409,
      );
    });
    await t.test("optimistic concurrency menolak penimpaan", async () => {
      const results = await Promise.all(
        ["Edit A", "Edit B"].map((name) =>
          client.request(`/api/manage/endpoints/${endpoint.id}`, "PUT", {
            ...endpointBody,
            name,
            version: 1,
          }),
        ),
      );
      assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    });
    await t.test("proyek/endpoint nonaktif ditolak dan scenario eksplisit bekerja tanpa default", async () => {
      const p = await db.project.create({ data: { name: "Status fixture", slug: `status-${suffix}`, ownerId: user.id } });
      const e = await db.endpoint.create({ data: { projectId: p.id, name: "Status endpoint", method: "GET", path: "/check", pattern: "/check" } });
      const sc = await db.responseScenario.create({ data: { endpointId: e.id, name: "Error fixture", status: 500, body: { message: "Simulasi error" } } });
      const url = base + `/mock/${p.slug}/check`;
      assert.equal((await fetch(url)).status, 503);
      assert.equal((await fetch(url, { headers: playgroundHeaders("{}", sc.id) })).status, 500);
      await db.endpoint.update({ where: { id: e.id }, data: { active: false } });
      assert.equal((await fetch(url, { headers: playgroundHeaders("{}", sc.id) })).status, 404);
      await db.endpoint.update({ where: { id: e.id }, data: { active: true } });
      await db.project.update({ where: { id: p.id }, data: { active: false } });
      assert.equal((await fetch(url, { headers: playgroundHeaders("{}", sc.id) })).status, 404);
    });
    await t.test(
      "pencarian proyek, pagination log, dan filter hanya mengembalikan data pemilik",
      async () => {
        assert.equal(
          (
            await client.request("/api/manage/projects?q=Integration")
          ).data.some((p) => p.id === project.id),
          true,
        );
        assert.equal(
          (
            await stranger.request("/api/manage/projects?q=Integration")
          ).data.some((p) => p.id === project.id),
          false,
        );
        for (let i = 0; i < 16; i++)
          assert.equal((await fetch(base + mockPath)).status, 204);
        const firstPage = (
          await client.request(
            `/api/manage/logs?projectId=${project.id}&page=1&method=GET&status=200`,
          )
        ).data;
        const secondPage = (
          await client.request(
            `/api/manage/logs?projectId=${project.id}&page=2&method=GET&status=200`,
          )
        ).data;
        assert.equal(firstPage.items.length, 15);
        assert.equal(
          (await client.request("/api/manage/logs?page=1.5")).status,
          400,
        );
        assert.equal(
          (await client.request("/api/manage/logs?status=success")).status,
          200,
        );
        assert.ok(secondPage.items.length > 0);
        assert.equal(
          firstPage.items.some((a) =>
            secondPage.items.some((b) => a.id === b.id),
          ),
          false,
        );
        assert.equal(
          (await stranger.request(`/api/manage/logs?projectId=${project.id}`))
            .data.total,
          0,
        );
      },
    );
    await t.test(
      "duplikasi parameter menghasilkan path baru yang valid",
      async () => {
        const r = await client.request(
          `/api/manage/endpoints/${endpoint.id}/duplicate`,
          "POST",
          {},
        );
        assert.equal(r.status, 200, r.text);
        assert.match(r.data.path, /\/copy-/);
        assert.equal(r.data.active, false);
      },
    );
    await t.test(
      "API key wajib, hash disimpan, rotasi mencabut key lama",
      async () => {
        assert.equal(
          (
            await client.request(`/api/manage/projects/${project.id}`, "PUT", {
              ...payload,
              accessMode: "API_KEY",
              version: 1,
            })
          ).status,
          200,
        );
        assert.equal((await fetch(base + mockPath)).status, 401);
        assert.equal((await fetch(base + mockPath, { headers: { "X-Mock-Scenario": first.data.id } })).status, 401);
        const key1 = (
          await client.request(
            `/api/manage/projects/${project.id}/rotate-key`,
            "POST",
            { version: 2 },
          )
        ).data.key;
        assert.ok(key1);
        assert.equal((await fetch(base + mockPath, { headers: { "X-API-Key": key1, "X-Mock-Scenario": first.data.id } })).status, 200);
        assert.equal(
          (await fetch(base + mockPath, { headers: { "X-API-Key": key1 } }))
            .status,
          204,
        );
        const key2 = (
          await client.request(
            `/api/manage/projects/${project.id}/rotate-key`,
            "POST",
            { version: 3 },
          )
        ).data.key;
        assert.ok(key2);
        assert.equal(
          (await fetch(base + mockPath, { headers: { "X-API-Key": key1 } }))
            .status,
          401,
        );
        assert.equal(
          (await fetch(base + mockPath, { headers: { "X-API-Key": key2 } }))
            .status,
          204,
        );
        const dbKey = await db.apiKey.findFirst({
          where: { projectId: project.id },
        });
        assert.notEqual(dbKey.hash, key2);
        const details = (
          await client.request(`/api/manage/projects/${project.id}`)
        ).data;
        assert.equal(JSON.stringify(details).includes(dbKey.hash), false);
      },
    );
    await t.test(
      "CORS mengikuti konfigurasi, tidak berasal dari scenario",
      async () => {
        const r = await fetch(base + mockPath, {
          method: "OPTIONS",
          headers: {
            Origin: "https://frontend.example.test",
            "Access-Control-Request-Method": "GET",
          },
        });
        assert.equal(r.status, 204);
        assert.match(r.headers.get("access-control-allow-headers"), /X-Mock-Scenario/i);
        assert.equal(
          r.headers.get("access-control-allow-origin"),
          "https://frontend.example.test",
        );
        assert.equal(
          (
            await fetch(base + mockPath, {
              headers: { Origin: "https://untrusted.example.test" },
            })
          ).status,
          403,
        );
        assert.equal(
          (
            await client.request(
              `/api/manage/projects/${project.id}`,
              "PUT",
              { ...payload, version: 4 },
              { Origin: "https://evil.example.test" },
            )
          ).status,
          403,
        );
      },
    );
    await t.test(
      "hapus proyek oleh pemilik menghapus endpoint, scenario, dan key melalui foreign key",
      async () => {
        const r = await client.request(
          `/api/manage/projects/${project.id}`,
          "DELETE",
          { version: 4 },
        );
        assert.equal(r.status, 200, r.text);
        assert.equal(
          await db.endpoint.count({ where: { projectId: project.id } }),
          0,
        );
        assert.equal(
          await db.apiKey.count({ where: { projectId: project.id } }),
          0,
        );
        assert.equal(
          await db.requestLog.count({ where: { projectId: project.id } }),
          0,
        );
        assert.equal((await fetch(base + mockPath)).status, 404);
      },
    );
    await t.test("logout mencabut sesi browser", async () => {
      const csrf = (await client.request("/api/auth/csrf")).data.csrfToken;
      const response = await fetch(base + "/api/auth/signout", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Cookie: [...client.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        },
        body: new URLSearchParams({ csrfToken: csrf, callbackUrl: base }),
        redirect: "manual",
      });
      assert.ok(
        response.headers.getSetCookie().some((c) => c.includes("Max-Age=0")),
      );
      for (const cookie of response.headers.getSetCookie()) {
        const pair = cookie.split(";")[0];
        const index = pair.indexOf("=");
        client.cookies.set(pair.slice(0, index), pair.slice(index + 1));
      }
      assert.equal((await client.request("/api/manage/projects")).status, 401);
    });
  } finally {
    await db.user.deleteMany({ where: { id: { in: [user.id, other.id] } } });
    await db.$disconnect();
  }
});
