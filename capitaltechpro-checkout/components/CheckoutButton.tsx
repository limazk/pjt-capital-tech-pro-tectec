"use client";
import { useRef, useState } from "react";
export default function CheckoutButton({ productId }: { productId: string }) {
  const busy = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function handleClick() {
    if (busy.current) return;
    busy.current = true; setLoading(true); setError("");
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, quantity: 1 }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao iniciar teste.");
      if (typeof data.init_point !== "string" || !data.init_point.startsWith("https://")) throw new Error("Link inválido.");
      window.location.assign(data.init_point);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
      busy.current = false; setLoading(false);
    }
  }
  return <div><button type="button" onClick={handleClick} disabled={loading} className="w-full rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-60">{loading ? "Redirecionando..." : "Simular checkout (teste)"}</button>{error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}</div>;
}
