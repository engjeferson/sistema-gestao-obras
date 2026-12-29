"use client";

import Link from "next/link";
import { Fragment, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TransactionRowActions } from "@/components/financeiro/transaction-row-actions";
import { batchMarkAsPago } from "@/server/actions/financeiro";
import {
  TRANSACTION_STATUS_BADGE,
  TRANSACTION_STATUS_LABELS,
  TRANSACTION_TYPE_BADGE,
  TRANSACTION_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  UNIT_LABELS,
  formatCurrencyBRL,
  formatDateBR,
  formatDateTimeBR,
} from "@/lib/status-labels";
import type { PaymentMethod } from "@/generated/prisma/enums";

type InvoiceItemRow = {
  material: string;
  quantidade: number;
  unidade: string;
  valorUnitario: number;
  valorTotal: number;
};

type TransactionRow = {
  id: string;
  workId: string | null;
  tipo: string;
  descricao: string;
  favorecidoNome: string;
  valor: unknown;
  dataVencimento: Date;
  createdAt: Date;
  effectiveStatus: string;
  formaPagamento: string | null;
  observacao: string | null;
  categoria: { nome: string };
  work: { nome: string } | null;
  invoice: { items: InvoiceItemRow[] } | null;
};

export function TransactionsTable({
  transactions,
  showObraColumn = true,
  canEdit = true,
  selectable = false,
  pagination,
  footerTotals,
}: {
  transactions: TransactionRow[];
  showObraColumn?: boolean;
  canEdit?: boolean;
  selectable?: boolean;
  // Renderizado antes da barra fixa do rodapé — precisa vir de fora (em vez do próprio
  // TransactionsTable) senão a paginação ficaria por baixo da barra fixa (sticky não empilha
  // sozinho com o que vem depois dela no DOM).
  pagination?: React.ReactNode;
  footerTotals?: { totalAPagar: number; totalPagas: number; totalPendentes: number };
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [prevTransactions, setPrevTransactions] = useState(transactions);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [materiaisDe, setMateriaisDe] = useState<TransactionRow | null>(null);
  const [confirmBatchOpen, setConfirmBatchOpen] = useState(false);
  const [formaPagamento, setFormaPagamento] = useState("");
  const [dataPagamento, setDataPagamento] = useState(() => new Date().toISOString().slice(0, 10));
  const [observacaoPagamento, setObservacaoPagamento] = useState("");
  const [isPending, startTransition] = useTransition();

  const eligibleIds = useMemo(
    () => transactions.filter((t) => t.effectiveStatus !== "PAGO").map((t) => t.id),
    [transactions],
  );
  const showSelection = selectable && canEdit && eligibleIds.length > 0;
  const totalSelecionado = useMemo(
    () => transactions.filter((t) => selected.has(t.id)).reduce((sum, t) => sum + Number(t.valor), 0),
    [transactions, selected],
  );

  if (transactions !== prevTransactions) {
    setPrevTransactions(transactions);
    const currentIds = new Set(transactions.map((t) => t.id));
    setSelected((prev) => {
      const next = new Set(Array.from(prev).filter((id) => currentIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) =>
      eligibleIds.length > 0 && eligibleIds.every((id) => prev.has(id)) ? new Set() : new Set(eligibleIds),
    );
  }

  function executeBatchPayment() {
    const ids = Array.from(selected);
    startTransition(async () => {
      try {
        const error = await batchMarkAsPago(
          ids,
          (formaPagamento as PaymentMethod) || undefined,
          dataPagamento,
          observacaoPagamento || undefined,
        );
        if (error) {
          toast.error(error);
          return;
        }
        toast.success("Contas marcadas como pagas.");
        setSelected(new Set());
        setFormaPagamento("");
        setDataPagamento(new Date().toISOString().slice(0, 10));
        setObservacaoPagamento("");
        setConfirmBatchOpen(false);
        router.refresh();
      } catch {
        toast.error("Não foi possível confirmar o pagamento.");
      }
    });
  }

  const hasFooter = (showSelection && selected.size > 0) || !!footerTotals;
  const detailColSpan = 8 + (showSelection ? 1 : 0);

  return (
    <>
    <div className="flex flex-col gap-4">
      {transactions.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          Nenhum lançamento encontrado.
        </p>
      ) : (
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead className="w-8" />
              {showSelection ? (
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    checked={eligibleIds.length > 0 && eligibleIds.every((id) => selected.has(id))}
                    onChange={toggleAll}
                    disabled={eligibleIds.length === 0}
                  />
                </TableHead>
              ) : null}
              <TableHead>Descrição</TableHead>
              <TableHead>Lançado em</TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.map((t) => {
              const items = t.invoice?.items ?? [];
              const isExpanded = expanded.has(t.id);
              return (
              <Fragment key={t.id}>
              <TableRow>
                <TableCell>
                  {items.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setMateriaisDe(t)}
                      className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="Ver materiais"
                    >
                      <Layers className="size-4" />
                    </button>
                  ) : null}
                </TableCell>
                <TableCell>
                  <button
                    type="button"
                    onClick={() => toggleExpanded(t.id)}
                    className="flex size-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                    title={isExpanded ? "Ocultar detalhes" : "Ver detalhes"}
                  >
                    {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  </button>
                </TableCell>
                {showSelection ? (
                  <TableCell>
                    {t.effectiveStatus !== "PAGO" ? (
                      <input type="checkbox" checked={selected.has(t.id)} onChange={() => toggle(t.id)} />
                    ) : null}
                  </TableCell>
                ) : null}
                <TableCell>
                  {canEdit ? (
                    <Link
                      href={`/financeiro/${t.id}/editar`}
                      title={t.descricao}
                      className="block max-w-[220px] truncate font-medium hover:underline"
                    >
                      {t.descricao}
                    </Link>
                  ) : (
                    <span title={t.descricao} className="block max-w-[220px] truncate font-medium">
                      {t.descricao}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">{formatDateTimeBR(t.createdAt)}</TableCell>
                <TableCell>{formatDateBR(t.dataVencimento)}</TableCell>
                <TableCell>{formatCurrencyBRL(Number(t.valor))}</TableCell>
                <TableCell>
                  <Badge
                    variant={TRANSACTION_STATUS_BADGE[t.effectiveStatus]}
                    className={t.effectiveStatus === "VENCIDO" ? "animate-pulse-subtle" : undefined}
                  >
                    {TRANSACTION_STATUS_LABELS[t.effectiveStatus]}
                  </Badge>
                </TableCell>
                <TableCell>
                  {canEdit ? (
                    <TransactionRowActions
                      transactionId={t.id}
                      workId={t.workId}
                      status={t.effectiveStatus}
                      valor={Number(t.valor)}
                      dataVencimento={t.dataVencimento.toISOString().slice(0, 10)}
                    />
                  ) : null}
                </TableCell>
              </TableRow>
              {isExpanded ? (
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableCell colSpan={detailColSpan} className="py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {showObraColumn ? (
                        t.work ? (
                          <Link
                            href={`/financeiro?workId=${t.workId}`}
                            title={`Ver todos os lançamentos de ${t.work.nome}`}
                            className="hover:underline"
                          >
                            <Badge variant="outline">{t.work.nome}</Badge>
                          </Link>
                        ) : (
                          <Badge variant="outline">Despesa geral</Badge>
                        )
                      ) : null}
                      <Badge variant={TRANSACTION_TYPE_BADGE[t.tipo]}>{TRANSACTION_TYPE_LABELS[t.tipo]}</Badge>
                      <Badge variant="outline">{t.categoria.nome}</Badge>
                      <Link
                        href={`/financeiro?favorecido=${encodeURIComponent(t.favorecidoNome)}`}
                        title={`Ver todos os lançamentos com ${t.favorecidoNome}`}
                        className="hover:underline"
                      >
                        <Badge variant="outline">{t.favorecidoNome}</Badge>
                      </Link>
                      {t.formaPagamento ? (
                        <Badge variant="outline">{PAYMENT_METHOD_LABELS[t.formaPagamento] ?? t.formaPagamento}</Badge>
                      ) : null}
                    </div>
                    {t.observacao ? (
                      <p className="mt-1.5 text-sm whitespace-pre-line text-muted-foreground">{t.observacao}</p>
                    ) : null}
                  </TableCell>
                </TableRow>
              ) : null}
              </Fragment>
              );
            })}
          </TableBody>
        </Table>
      </div>
      )}

      {pagination}

      <Dialog open={materiaisDe !== null} onOpenChange={(open) => !open && setMateriaisDe(null)}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Materiais — {materiaisDe?.descricao}</DialogTitle>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody>
                {(materiaisDe?.invoice?.items ?? []).map((item, index) => (
                  <tr key={index} className="border-b border-border/50 last:border-0">
                    <td className="py-1.5 pr-4 whitespace-nowrap">{item.material}</td>
                    <td className="py-1.5 pr-4 whitespace-nowrap text-muted-foreground">
                      {item.quantidade} {UNIT_LABELS[item.unidade] ?? item.unidade}
                    </td>
                    <td className="py-1.5 pr-4 whitespace-nowrap text-muted-foreground">
                      {formatCurrencyBRL(item.valorUnitario)}/un
                    </td>
                    <td className="py-1.5 text-right font-medium whitespace-nowrap">
                      {formatCurrencyBRL(item.valorTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmBatchOpen}
        onOpenChange={setConfirmBatchOpen}
        title="Confirmar pagamento em lote"
        description={`Marcar ${selected.size} conta(s) como pagas em ${formatDateBR(dataPagamento)}, totalizando ${formatCurrencyBRL(totalSelecionado)}?`}
        confirmLabel="Confirmar pagamento"
        onConfirm={executeBatchPayment}
        isPending={isPending}
      />
    </div>

    {hasFooter ? (
      <div className="sticky bottom-0 z-10 -mx-4 -mb-4 border-t bg-background px-4 py-4 md:-mx-6 md:-mb-6 md:px-6 md:py-6">
        {showSelection && selected.size > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Selecionado ({selected.size})</p>
              <p className="text-lg font-heading font-semibold text-primary">{formatCurrencyBRL(totalSelecionado)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                className="w-auto"
                title="Data do pagamento"
                value={dataPagamento}
                onChange={(e) => setDataPagamento(e.target.value)}
              />
              <NativeSelect
                className="w-auto"
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value)}
              >
                <option value="">Forma de pagamento (opcional)</option>
                {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
              <Input
                className="w-48"
                placeholder="Observação (opcional)"
                value={observacaoPagamento}
                onChange={(e) => setObservacaoPagamento(e.target.value)}
              />
              <Button disabled={isPending} onClick={() => setConfirmBatchOpen(true)}>
                Confirmar pagamento
              </Button>
            </div>
          </div>
        ) : footerTotals ? (
          <div className="flex flex-wrap gap-6">
            <div>
              <p className="text-xs text-muted-foreground">Total a pagar</p>
              <p className="text-lg font-heading font-semibold">{formatCurrencyBRL(footerTotals.totalAPagar)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total pagas</p>
              <p className="text-lg font-heading font-semibold text-success">
                {formatCurrencyBRL(footerTotals.totalPagas)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total pendentes</p>
              <p className="text-lg font-heading font-semibold text-warning">
                {formatCurrencyBRL(footerTotals.totalPendentes)}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    ) : null}
    </>
  );
}
