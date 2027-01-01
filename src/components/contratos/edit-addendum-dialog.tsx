"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateContractAddendum } from "@/server/actions/contratos";
import { uploadFileToR2 } from "@/lib/upload-file";

type AddendumDefaultValues = {
  id: string;
  data: Date;
  valor: number;
  descricao: string | null;
  observacoes: string | null;
  arquivoUrl: string | null;
};

export function EditAddendumDialog({
  addendum,
  contractId,
  workId,
}: {
  addendum: AddendumDefaultValues;
  contractId: string;
  workId: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined);
  const [arquivoUrl, setArquivoUrl] = useState<string | null>(addendum.arquivoUrl);
  const [uploading, setUploading] = useState(false);
  const draftId = useId().replace(/[^a-zA-Z0-9]/g, "");

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const key = await uploadFileToR2(file, "aditivos", workId, draftId);
      setArquivoUrl(key);
      toast.success("Arquivo enviado.");
    } catch {
      toast.error("Não foi possível enviar o arquivo. Verifique a configuração de armazenamento.");
    } finally {
      setUploading(false);
    }
  }

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const error = await updateContractAddendum(addendum.id, undefined, formData);
      if (error) {
        setErrorMessage(error);
        return;
      }
      setErrorMessage(undefined);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button variant="ghost" size="icon" title="Editar" onClick={() => setOpen(true)}>
        <Pencil className="size-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar aditivo</DialogTitle>
          </DialogHeader>

          <form action={handleSubmit} className="flex flex-col gap-4">
            <input type="hidden" name="contractId" value={contractId} />
            <input type="hidden" name="workId" value={workId} />
            <input type="hidden" name="arquivoUrl" value={arquivoUrl ?? ""} readOnly />

            <div className="flex flex-col gap-2">
              <Label htmlFor="valor">Valor do aditivo</Label>
              <CurrencyInput id="valor" name="valor" defaultValue={addendum.valor} required />
              <p className="text-xs text-muted-foreground">Esse valor soma ao valor total do contrato.</p>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="data">Data</Label>
              <Input
                id="data"
                name="data"
                type="date"
                defaultValue={new Date(addendum.data).toISOString().slice(0, 10)}
                required
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="descricao">Descrição (opcional)</Label>
              <Input
                id="descricao"
                name="descricao"
                placeholder="Ex: Serviço adicional de acabamento"
                defaultValue={addendum.descricao ?? ""}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="observacoes">Observações (opcional)</Label>
              <Textarea id="observacoes" name="observacoes" defaultValue={addendum.observacoes ?? ""} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="arquivo">Anexo (opcional)</Label>
              <Input
                id="arquivo"
                type="file"
                disabled={uploading}
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />
              {uploading ? <p className="text-xs text-muted-foreground">Enviando...</p> : null}
              {arquivoUrl ? <p className="text-xs text-success">Arquivo anexado.</p> : null}
            </div>

            {errorMessage ? <p className="text-sm text-destructive">{errorMessage}</p> : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending || uploading}>
                {isPending ? "Salvando..." : "Salvar alterações"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
