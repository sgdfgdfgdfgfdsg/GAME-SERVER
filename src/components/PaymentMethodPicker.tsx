import { useEffect, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_BASE_URL?.trim() || "https://rustylub-auth.onrender.com").replace(/\/$/, "");
const NAMES: Record<number, [string, string]> = {
  2: ["СБП", "SBP"], 3: ["ERIP", "ERIP"], 11: ["Карта", "Card"], 12: ["Карта (международная)", "International card"],
  13: ["Криптовалюта", "Crypto"], 14: ["SberPay", "SberPay"],
};

/** Загружает способы оплаты, разрешённые на бэкенде, и хранит выбранный. */
export function usePaymentMethod() {
  const [methods, setMethods] = useState<number[]>([]);
  const [method, setMethod] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(API_BASE + "/payments/methods", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data || !Array.isArray(data.methods)) return;
        const list = data.methods.filter((v: unknown) => typeof v === "number" && NAMES[v as number]) as number[];
        setMethods(list);
        setMethod(list.includes(data.default) ? data.default : list[0] ?? null);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return { methods, method, setMethod };
}

export default function PaymentMethodPicker({ methods, method, onChange, en }: {
  methods: number[]; method: number | null; onChange: (value: number) => void; en: boolean;
}) {
  if (methods.length < 2) return null;
  return <fieldset className="pay-method" aria-label={en ? "Payment method" : "Способ оплаты"}>
    <legend>{en ? "Payment method" : "Способ оплаты"}</legend>
    <div className="pay-method-row">
      {methods.map((id) => <button key={id} type="button" className={"pay-method-chip" + (method === id ? " is-active" : "")}
        aria-pressed={method === id} onClick={() => onChange(id)}>{NAMES[id][en ? 1 : 0]}</button>)}
    </div>
  </fieldset>;
}
