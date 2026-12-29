// Shared security helpers for Supabase Edge Functions handling EasyPaisa payment verification.
// Never hardcode secrets, never accept or persist card numbers/CVV/PINs, and verify
// all EasyPaisa callbacks with constant-time HMAC-SHA256 comparison.

const FORBIDDEN_SENSITIVE_KEY_PATTERN =
  /^(card[_-]?number|cardnumber|pan|cc[_-]?num|cvv|cvc|security[_-]?code|expiry|exp[_-]?(month|year)|pin|mpin|password|secret)$/i;

export function buildCorsHeaders(req: Request, allowAnonymousWebhook = false): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const configured = (Deno.env.get('ALLOWED_ORIGINS') || Deno.env.get('APP_URL') || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  const normalizedOrigin = origin.replace(/\/$/, '');
  const isAllowedOrigin =
    normalizedOrigin !== '' && configured.length > 0 && configured.includes(normalizedOrigin);

  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-signature',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    Vary: 'Origin',
  };

  if (isAllowedOrigin) {
    headers['Access-Control-Allow-Origin'] = normalizedOrigin;
  } else if (allowAnonymousWebhook && !origin) {
    headers['Cache-Control'] = 'no-store';
  }

  return headers;
}

export function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

/** Reject payloads that attempt to submit raw card numbers, CVVs, PINs, or credentials. */
export function assertNoSensitiveCardFields(value: unknown, depth = 0): void {
  if (!value || typeof value !== 'object' || depth > 4) return;
  if (Array.isArray(value)) {
    for (const item of value) assertNoSensitiveCardFields(item, depth + 1);
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_SENSITIVE_KEY_PATTERN.test(key)) {
      throw new Error(
        `Sensitive payment field "${key}" is forbidden. Never send card numbers, CVV, PINs, or secrets.`
      );
    }
    if (nested && typeof nested === 'object') {
      assertNoSensitiveCardFields(nested, depth + 1);
    }
  }
}

export function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let hex = '';
  for (const b of bytes) hex += b.toString(16).padStart(2, '0');
  return hex;
}

export async function computeHmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return toHex(sig).toUpperCase();
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const left = a.trim().toUpperCase();
  const right = b.trim().toUpperCase();
  if (!left || !right || left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Computes EasyPaisa HMAC-SHA256 request/callback signature over sorted key=value pairs.
 */
export async function computeEasyPaisaHash(
  fields: Record<string, string>,
  hashKey: string
): Promise<string> {
  const canonical = Object.keys(fields)
    .filter((k) => k !== 'merchantHashedReq' && k !== 'hash' && String(fields[k] ?? '').length > 0)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join('&');
  return computeHmacSha256Hex(hashKey, canonical);
}

export function sanitizeReference(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^\w\-./:#]/g, '')
    .slice(0, 120);
}

export function getEasyPaisaConfigStatus(): boolean {
  return Boolean(
    Deno.env.get('EASYPAISA_STORE_ID')?.trim() &&
      Deno.env.get('EASYPAISA_HASH_KEY')?.trim()
  );
}
