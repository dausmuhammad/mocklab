import { authProvider, ldapConfig } from "./ldap-config.js";

export function validateProductionConfig(env = process.env) {
  const errors = [];
  try {
    if (authProvider(env) === "ldap") ldapConfig(env);
  } catch (error) { errors.push(error.message); }
  for (const key of ["DATABASE_URL", "AUTH_SECRET", "AUTH_URL"]) {
    if (!env[key] || /replace-with|change-me|your-secret/i.test(env[key]))
      errors.push(`${key} belum diisi.`);
  }
  if ((env.AUTH_SECRET || "").length < 32)
    errors.push("AUTH_SECRET minimal 32 karakter.");
  try {
    const db = new URL(env.DATABASE_URL);
    if (
      !["postgres:", "postgresql:"].includes(db.protocol) ||
      !db.hostname ||
      db.pathname === "/"
    )
      errors.push("DATABASE_URL harus menunjuk database PostgreSQL.");
  } catch {
    errors.push("DATABASE_URL tidak valid.");
  }
  try {
    const url = new URL(env.AUTH_URL);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      (url.protocol !== "https:" && !(loopback && url.protocol === "http:")) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    )
      errors.push(
        "AUTH_URL harus berupa origin HTTPS tanpa path (HTTP hanya untuk localhost).",
      );
  } catch {
    errors.push("AUTH_URL tidak valid.");
  }
  if (errors.length) throw new Error(errors.join("\n"));
}
