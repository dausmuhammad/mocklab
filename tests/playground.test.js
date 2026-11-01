import test from "node:test";
import assert from "node:assert/strict";
import { playgroundHeaders } from "../lib/playground.js";

test("request Playground mengirim satu Content-Type dan mempertahankan scenario serta API key", () => {
  const headers = playgroundHeaders('{"X-API-Key":"test-only","Content-Type":"application/json"}', "scenario-test");
  const request = new Request("http://localhost/mock/test/alamat", { method: "POST", headers, body: '{}' });
  assert.equal(request.headers.get("content-type"), "application/json");
  assert.equal(request.headers.get("x-mock-scenario"), "scenario-test");
  assert.equal(request.headers.get("x-api-key"), "test-only");
  assert.equal(playgroundHeaders("{}").get("content-type"), "application/json");
  assert.throws(() => playgroundHeaders('{"Cookie":"secret"}'));
  assert.throws(() => playgroundHeaders('{"Content-Type":"application/json","content-type":"text/plain"}'), /duplikat/);
});
