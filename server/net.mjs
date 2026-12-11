// Client address for rate limits. Behind a hosting proxy (Render, etc.) every request
// arrives from the proxy, so set TRUST_PROXY=1 there to use the X-Forwarded-For client.
export function clientAddress(req) {
  if (process.env.TRUST_PROXY === '1') {
    const forwarded = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket?.remoteAddress || 'unknown';
}
