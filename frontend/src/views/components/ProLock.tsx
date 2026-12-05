import { Crown } from "lucide-react";

/** Aviso de recurso Pro (Fase 5 — §5.3): o que é, o que libera, quanto custa. */
export function ProLock({ feature, compact = false }: { feature: string; compact?: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-100">
      <Crown className="mt-0.5 size-5 shrink-0 text-amber-600" />
      <p>
        <strong>{feature} é recurso do plano Pro.</strong>
        {!compact && " Faça upgrade na seção Plano (R$ 19/mês) para liberar — sem taxa sobre os seus apoios."}
      </p>
    </div>
  );
}
