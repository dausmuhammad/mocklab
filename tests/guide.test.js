import test from "node:test";
import assert from "node:assert/strict";
import { loadGuide } from "../lib/guide.js";
test("panduan memuat topik pengguna tanpa rincian deployment internal", async () => {
  const sections = await loadGuide();
  assert.equal(sections.length, 15);
  assert.equal(new Set(sections.map(s => s.id)).size, 15);
  assert.ok(sections.some(s => s.title.includes("API key")));
  assert.ok(sections.some(s => s.title.includes("CORS")));
  assert.ok(sections.every(s => s.content.length > 0));
  assert.equal(sections.map(s => s.content).join("\n").includes("analyst-workspace-postgres-1"), false);
  assert.equal(sections.at(-1).content.includes("localhost:5432"), false);
  assert.ok(sections.at(-1).content.includes("Checklist"));
});
