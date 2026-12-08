export function validUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
export function sandboxUrl(value: unknown): string {
  if (typeof value !== "string") throw new Error("URL inválida");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port || !["sandbox.mercadopago.com.br","sandbox.mercadopago.com","www.mercadopago.com.br","www.mercadopago.com"].includes(url.hostname)) throw new Error("URL inválida");
  return url.href;
}
