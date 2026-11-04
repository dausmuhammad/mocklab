export function authProvider(env = process.env) {
  const provider = env.AUTH_PROVIDER || "ldap";
  if (!["ldap", "local"].includes(provider))
    throw new Error("AUTH_PROVIDER harus ldap atau local.");
  return provider;
}

export function ldapConfig(env = process.env) {
  let url;
  try { url = new URL(env.LDAP_URL); } catch {
    throw new Error("Isi LDAP_URL dengan alamat server LDAP kantor.");
  }
  if (!["ldap:", "ldaps:"].includes(url.protocol) || !url.hostname ||
      url.username || url.password || (url.pathname && url.pathname !== "/") ||
      url.search || url.hash || /replace-with/i.test(url.hostname))
    throw new Error("LDAP_URL harus ldap://host:389 atau ldaps://host:636 tanpa credential/path.");
  const startTLS = env.LDAP_STARTTLS || "false";
  if (!["true", "false"].includes(startTLS) || (startTLS === "true" && url.protocol === "ldaps:"))
    throw new Error("LDAP_STARTTLS harus true/false; gunakan false untuk LDAPS.");
  const domain = env.LDAP_DOMAIN || "muf";
  const baseDN = env.LDAP_BASE_DN || "dc=muf,dc=co,dc=id";
  if (!/^[a-zA-Z0-9.-]+$/.test(domain) || !baseDN.trim())
    throw new Error("LDAP_DOMAIN atau LDAP_BASE_DN tidak valid.");
  return { url: url.toString(), startTLS: startTLS === "true", domain, baseDN };
}
