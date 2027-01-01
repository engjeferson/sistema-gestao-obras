"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Trash2, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deleteContractAddendum } from "@/server/actions/contratos";
import { EditAddendumDialog } from "@/components/contratos/edit-addendum-dialog";
import { formatCurrencyBRL, formatDateBR } from "@/lib/status-labels";

type AddendumRow = {
  id: string;
  data: Date;
  descricao: string | null;
  valor: number;
  observacoes: string | null;
  arquivoUrl: string | null;
};

function DeleteButton({ addendumId, workId, contractId }: { addendumId: string; workId: string; contractId: string }) {
  const [isPending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  function handleConfirm() {
    startTransition(async () => {
      try {
        const error = await deleteContractAddendum(addendumId, workId, contractId);
        if (error) {
          toast.error(error);
          return;
        }
        toast.success("Aditivo excluído.");
        router.refresh();
      } catch {
        toast.error("Não foi possível excluir.");
      } finally {
        setConfirming(false);
      }
    });
  }

  return (
    <>
      <Button variant="ghost" size="icon" disabled={isPending} onClick={() => setConfirming(true)} title="Excluir">
        <Trash2 className="size-4" />
      </Button>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Excluir aditivo"
        description="Tem certeza que deseja excluir este aditivo? Essa ação não pode ser desfeita."
        confirmLabel="Excluir"
        onConfirm={handleConfirm}
        isPending={isPending}
        destructive
      />
    </>
  );
}

export function ContractAddendumsTable({
  addendums,
  workId,
  contractId,
  canEdit = true,
}: {
  addendums: AddendumRow[];
  workId: string;
  contractId: string;
  canEdit?: boolean;
}) {
  if (addendums.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        Nenhum aditivo lançado ainda.
      </p>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Data</TableHead>
            <TableHead>Descrição</TableHead>
            <TableHead>Observações</TableHead>
            <TableHead>Valor</TableHead>
            <TableHead>Anexo</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {addendums.map((addendum) => (
            <TableRow key={addendum.id}>
              <TableCell>{formatDateBR(addendum.data)}</TableCell>
              <TableCell>{addendum.descricao ?? "—"}</TableCell>
              <TableCell className="max-w-[280px] truncate">{addendum.observacoes ?? "—"}</TableCell>
              <TableCell className="font-medium text-success">+{formatCurrencyBRL(addendum.valor)}</TableCell>
              <TableCell>
                {addendum.arquivoUrl ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Ver anexo"
                    render={
                      <a
                        href={`/api/files?key=${encodeURIComponent(addendum.arquivoUrl)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      />
                    }
                    nativeButton={false}
                  >
                    <Paperclip className="size-4" />
                  </Button>
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell className="text-right">
                {canEdit ? (
                  <div className="flex items-center justify-end">
                    <EditAddendumDialog addendum={addendum} contractId={contractId} workId={workId} />
                    <DeleteButton addendumId={addendum.id} workId={workId} contractId={contractId} />
                  </div>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
