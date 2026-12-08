import { MercadoPagoConfig, Preference } from "mercadopago";
import { testCheckoutConfigured } from "./checkout";
export function getTestPreference() {
  if (!testCheckoutConfigured()) throw new Error("Checkout de teste desabilitado.");
  return new Preference(new MercadoPagoConfig({ accessToken: process.env.MP_ACCESS_TOKEN!, options: { timeout: 8000 } }));
}
