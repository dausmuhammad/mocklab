export function playgroundHeaders(input, scenarioId = "") {
  const parsed = JSON.parse(input);
  if (!parsed || Array.isArray(parsed) || typeof parsed !== "object" || Object.values(parsed).some(value => typeof value !== "string"))
    throw new Error("Headers harus objek JSON berisi string.");
  const keys = Object.keys(parsed).map(key => key.toLowerCase());
  if (new Set(keys).size !== keys.length)
    throw new Error("Nama header duplikat. Gunakan satu nama tanpa membedakan huruf besar/kecil.");
  const headers = new Headers(parsed);
  for (const key of headers.keys()) {
    if (!["content-type", "x-api-key", "accept", "x-request-id", "x-mock-scenario"].includes(key))
      throw new Error("Header diizinkan: Content-Type, X-API-Key, Accept, X-Request-ID, X-Mock-Scenario.");
  }
  if (scenarioId) headers.set("X-Mock-Scenario", scenarioId);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return headers;
}
