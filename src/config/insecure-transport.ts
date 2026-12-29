const LOOPBACK_HOST = /^(localhost|127(\.\d+){3}|\[::1\])$/;

/** Says that the credentials would travel in clear, or null when they do not. */
export function insecureTransportWarning(baseUrl: string): string | null {
  if (!URL.canParse(baseUrl)) {
    return null;
  }
  const { protocol, hostname, origin } = new URL(baseUrl);
  if (protocol !== "http:" || LOOPBACK_HOST.test(hostname)) {
    return null;
  }
  return `Warning: KEYCLOAK_BASE_URL (${origin}) is not HTTPS: credentials and tokens travel in clear.`;
}
