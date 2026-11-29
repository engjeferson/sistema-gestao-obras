"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Pencil, Trash2, Undo2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deleteSalary, markSalaryAsPago, undoSalaryPayment } from "@/server/actions/salarios";
import {
  PAYMENT_METHOD_LABELS,
  TRANSACTION_STATUS_BADGE,
  TRANSACTION_STATUS_LABELS,
  formatCurrencyBRL,
} from "@/lib/status-labels";

type SalaryRow = {
  id: string;
  funcionario: string;
  valor: unknown;
  competencia: Date;
  status: string;
  formaPagamento: string | null;
};

const MONTH_LABELS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function formatCompetencia(date: Date) {
  return `${MONTH_LABELS[date.getUTCMonth()]}/${date.getUTCFullYear()}`;
}

function RowActions({ salary }: { salary: SalaryRow }) {
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  function handleMarkAsPago() {
    startTransition(async () => {
      try {
        const error = await markSalaryAsPago(salary.id);
        if (error) {
          toast.error(error);
          return;
        }
        toast.success("Salário marcado como pago.");
        router.refresh();
      } catch {
        toast.error("Não foi possível marcar como pago.");
      }
    });
  }

  function handleUndoPayment() {
    startTransition(async () => {
      try {
        const error = await undoSalaryPayment(salary.id);
        if (error) {
          toast.error(error);
          return;
        }
        toast.success("Pagamento desfeito.");
        router.refresh();
      } catch {
        toast.error("Não foi possível desfazer o pagamento.");
      }
    });
  }

  function handleDelete() {
    startTransition(async () => {
      try {
        const error = await deleteSalary(salary.id);
        if (error) {
          toast.error(error);
          return;
        }
        toast.success("Salário excluído.");
        router.refresh();
      } catch {
        toast.error("Não foi possível excluir.");
      } finally {
        setConfirming(false);
      }
    });
  }

  return (
    <div className="flex items-center justify-end gap-1">
      {salary.status !== "PAGO" ? (
        <Button variant="ghost" size="icon" title="Marcar como pago" disabled={isPending} onClick={handleMarkAsPago}>
          <CheckCircle2 className="size-4" />
        </Button>
      ) : (
        <Button variant="ghost" size="icon" title="Desfazer pagamento" disabled={isPending} onClick={handleUndoPayment}>
          <Undo2 className="size-4" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        title="Editar"
        render={<Link href={`/financeiro/salarios/${salary.id}/editar`} />}
        nativeButton={false}
      >
        <Pencil className="size-4" />
      </Button>
      <Button variant="ghost" size="icon" title="Excluir" disabled={isPending} onClick={() => setConfirming(true)}>
        <Trash2 className="size-4" />
      </Button>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Excluir salário"
        description="Tem certeza que deseja excluir este lançamento de salário? Essa ação não pode ser desfeita."
        confirmLabel="Excluir"
        onConfirm={handleDelete}
        isPending={isPending}
        destructive
      />
    </div>
  );
}

export function SalariesTable({ salaries }: { salaries: SalaryRow[] }) {
  if (salaries.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        Nenhum salário lançado ainda.
      </p>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Funcionário</TableHead>
            <TableHead>Competência</TableHead>
            <TableHead>Valor</TableHead>
            <TableHead>Forma</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {salaries.map((salary) => (
            <TableRow key={salary.id}>
              <TableCell className="font-medium">{salary.funcionario}</TableCell>
              <TableCell>{formatCompetencia(salary.competencia)}</TableCell>
              <TableCell>{formatCurrencyBRL(Number(salary.valor))}</TableCell>
              <TableCell>
                {salary.formaPagamento ? (
                  <Badge variant="outline">{PAYMENT_METHOD_LABELS[salary.formaPagamento] ?? salary.formaPagamento}</Badge>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </TableCell>
              <TableCell>
                <Badge variant={TRANSACTION_STATUS_BADGE[salary.status]}>{TRANSACTION_STATUS_LABELS[salary.status]}</Badge>
              </TableCell>
              <TableCell>
                <RowActions salary={salary} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
