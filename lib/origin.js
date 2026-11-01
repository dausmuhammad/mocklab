export function appOrigin(requestUrl, env = process.env) {
  const configured = env.AUTH_URL;
  // Use the canonical public URL behind a reverse proxy, not forwarded headers.
  if (env.NODE_ENV === "production" && configured)
    return new URL(configured).origin;
  return new URL(requestUrl).origin;
}
