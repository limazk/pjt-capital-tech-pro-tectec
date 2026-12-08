import { createHmac, timingSafeEqual } from "node:crypto";

export function validCheckoutInput(value: unknown): value is { productId: string; quantity: number } {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.productId === "string" && /^[a-z0-9-]{1,80}$/.test(v.productId) &&
    typeof v.quantity === "number" && Number.isSafeInteger(v.quantity) && v.quantity >= 1 && v.quantity <= 20;
}
export function testCheckoutConfigured() {
  return process.env.MP_TEST_CHECKOUT_ENABLED === "true" && /^TEST-.+/.test(process.env.MP_ACCESS_TOKEN ?? "");
}
export function validWebhookSignature(id: string, requestId: string, signature: string, secret: string) {
  if (!/^\d+$/.test(id) || !/^[\w-]{1,200}$/.test(requestId) || !secret) return false;
  const parts = signature.split(",").map(x => x.trim().split("="));
  const timestamps = parts.filter(x => x[0] === "ts");
  const hashes = parts.filter(x => x[0] === "v1");
  if (timestamps.length !== 1 || hashes.length !== 1) return false;
  const ts = timestamps[0][1], v1 = hashes[0][1];
  if (!/^\d{1,16}$/.test(ts ?? "") || !/^[a-f0-9]{64}$/i.test(v1 ?? "")) return false;
  const expected = createHmac("sha256", secret).update(`id:${id};request-id:${requestId};ts:${ts};`).digest();
  return timingSafeEqual(expected, Buffer.from(v1, "hex"));
}
