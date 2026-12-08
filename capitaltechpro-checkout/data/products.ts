import type { Product } from "@/types/product";

// Dados históricos de demonstração; não representam disponibilidade atual.
export const products: Product[] = [
  { id: "carregador-le-407", title: "Carregador LE-407 — 45W", description: "Modelo anunciado com portas USB-A e USB-C. Potência, compatibilidade e homologação ainda precisam ser verificadas.", price: 39.99, image: "", category: "carregador", stock: 6, demoOnly: true },
];
export function getProductById(id: string): Product | undefined {
  return products.find(p => p.id === id);
}
export function formatPrice(price: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(price);
}
