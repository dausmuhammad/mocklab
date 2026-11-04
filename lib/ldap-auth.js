import { Client } from "ldapts";
import { ldapConfig } from "./ldap-config.js";

export function escapeLdapFilter(value) {
  return value.replace(/[\\*()\0]/g, (character) =>
    `\\${character.charCodeAt(0).toString(16).padStart(2, "0")}`);
}

function attribute(entry, name) {
  const key = Object.keys(entry).find((key) => key.toLowerCase() === name.toLowerCase());
  const value = entry[key];
  return Array.isArray(value) ? value[0] : value;
}

// A fresh client per login: never reuse a connection bound as another user.
export async function authenticateLdap(username, password, {
  env = process.env,
  createClient = (options) => new Client(options),
} = {}) {
  if (typeof username !== "string" || typeof password !== "string" ||
      !password || password.length > 1024) return null;
  username = username.trim();
  // Accept a bare NIK/sAMAccountName, not a caller-supplied domain or UPN.
  if (!username || username.length > 128 || /[\\@\x00-\x1f\x7f]/.test(username)) return null;
  const config = ldapConfig(env);
  const tlsOptions = { minVersion: "TLSv1.2", rejectUnauthorized: true };
  const client = createClient({
    url: config.url,
    connectTimeout: 5000,
    timeout: 10000,
    // ldapts treats any constructor tlsOptions as implicit TLS, even with ldap://.
    // StartTLS must open a plain connection first, then upgrade before bind.
    ...(config.url.startsWith("ldaps:") ? { tlsOptions } : {}),
  });
  try {
    if (config.startTLS) await client.startTLS(tlsOptions);
    await client.bind(`${config.domain}\\${username}`, password);
    const { searchEntries } = await client.search(config.baseDN, {
      scope: "sub",
      filter: `(sAMAccountName=${escapeLdapFilter(username)})`,
      attributes: ["objectGUID", "sAMAccountName", "displayName", "mail"],
      explicitBufferAttributes: ["objectGUID"],
      sizeLimit: 2,
      timeLimit: 5,
    });
    // Search references are never followed, matching LDAP_OPT_REFERRALS=0.
    if (searchEntries.length !== 1) return null;
    const entry = searchEntries[0];
    const guid = attribute(entry, "objectGUID");
    const account = attribute(entry, "sAMAccountName");
    if (!Buffer.isBuffer(guid) || guid.length !== 16 || typeof account !== "string" ||
        account.toLowerCase() !== username.toLowerCase()) return null;
    const id = guid.toString("hex");
    const mail = attribute(entry, "mail");
    const displayName = attribute(entry, "displayName");
    return {
      ldapId: `${config.baseDN.toLowerCase()}:${id}`,
      name: typeof displayName === "string" && displayName.trim() ? displayName.trim() : account,
      email: typeof mail === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.trim())
        ? mail.trim().toLowerCase() : `ldap-${id}@users.invalid`,
    };
  } catch (error) {
    if (error?.code === 49) return null; // Invalid credentials; no directory detail reaches the browser.
    throw new Error("Autentikasi LDAP tidak tersedia.");
  } finally {
    await client.unbind().catch(() => {});
  }
}

export async function provisionLdapUser(db, profile) {
  // Never link an existing local account by email. Directory objectGUID owns identity.
  return db.user.upsert({
    where: { ldapId: profile.ldapId },
    update: { name: profile.name },
    create: { ...profile, passwordHash: null },
  });
}
