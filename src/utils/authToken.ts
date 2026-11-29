export function extractAuthToken(authHeader?: string, cookieHeader?: string) {
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice('Bearer '.length);
  }

  const cookieToken = cookieHeader?.match(/(?:^|;\s*)clicksala_token=([^;]+)/)?.[1];
  return cookieToken === undefined ? undefined : decodeURIComponent(cookieToken);
}
