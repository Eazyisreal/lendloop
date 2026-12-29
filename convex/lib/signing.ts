/**
 * Request signing shared by both directions between Convex and n8n.
 *
 * signature = hex(HMAC-SHA256(secret, `${timestamp}.${target}.${body}`))
 *
 * `target` ties a signature to one endpoint and `timestamp` limits how long it
 * can be replayed. Each direction has its own secret.
 */
export const SIGNATURE_HEADER = "x-lendloop-signature";
export const TIMESTAMP_HEADER = "x-lendloop-timestamp";
const MAX_AGE_SECONDS = 5 * 60;

type SignedParts = { timestamp: string; target: string; body: string };

async function hmacKey(secret: string, usage: "sign" | "verify") {
  const algorithm = { name: "HMAC", hash: "SHA-256" };
  return await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), algorithm, false, [
    usage,
  ]);
}

function encode({ timestamp, target, body }: SignedParts) {
  return new TextEncoder().encode(`${timestamp}.${target}.${body}`);
}

export async function sign(secret: string, parts: SignedParts): Promise<string> {
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret, "sign"), encode(parts));
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verify(
  secret: string,
  parts: SignedParts,
  signature: string,
  nowSeconds = Date.now() / 1000,
): Promise<boolean> {
  if (!/^\d+$/.test(parts.timestamp) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  if (Math.abs(nowSeconds - Number(parts.timestamp)) > MAX_AGE_SECONDS) return false;
  const bytes = Uint8Array.from(signature.match(/../g)!, (hex) => parseInt(hex, 16));
  // crypto.subtle.verify compares in constant time.
  return await crypto.subtle.verify("HMAC", await hmacKey(secret, "verify"), bytes, encode(parts));
}
