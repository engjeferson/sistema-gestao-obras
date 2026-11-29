import Link from "next/link";
import { Plus } from "lucide-react";
import { auth } from "@/lib/auth";
import { listSalaries, getSalariesSummary } from "@/server/actions/salarios";
import { Button } from "@/components/ui/button";
import { SalariesTable } from "@/components/financeiro/salarios/salaries-table";
import { formatCurrencyBRL } from "@/lib/status-labels";

export default async function SalariosPage() {
  const session = await auth();

  if (session?.user.role !== "ADMINISTRADOR") {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Salários</h1>
          <p className="text-muted-foreground">Lançamentos de salários da equipe.</p>
        </div>
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          Você não tem permissão para ver esta página.
        </p>
      </div>
    );
  }

  const [salaries, summary] = await Promise.all([listSalaries(), getSalariesSummary()]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Salários</h1>
          <p className="text-muted-foreground">
            Lançamentos de salários da equipe — visível só para o administrador.
          </p>
        </div>
        <Button render={<Link href="/financeiro/salarios/novo" />} nativeButton={false}>
          <Plus /> Novo salário
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Total pago</p>
          <p className="text-lg font-heading font-semibold text-success">{formatCurrencyBRL(summary.totalPago)}</p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-xs text-muted-foreground">Total pendente</p>
          <p className="text-lg font-heading font-semibold text-warning">{formatCurrencyBRL(summary.totalPendente)}</p>
        </div>
      </div>

      <SalariesTable salaries={salaries} />
    </div>
  );
}
