"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  createChecklistItem,
  deleteChecklistItem,
  toggleChecklistItem,
  type StageOption,
} from "@/server/actions/checklist";
import { formatDateBR } from "@/lib/status-labels";

type ChecklistItemRow = {
  id: string;
  nome: string;
  concluido: boolean;
  concluidoEm: Date | null;
  concluidoPor: { name: string | null } | null;
};

type ChecklistGroup = { stageId: string; stageNome: string; items: ChecklistItemRow[] };

function ChecklistItemRowView({
  workId,
  item,
  canToggle,
  canEdit,
}: {
  workId: string;
  item: ChecklistItemRow;
  canToggle: boolean;
  canEdit: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleToggle() {
    startTransition(async () => {
      try {
        const error = await toggleChecklistItem(item.id, workId, !item.concluido);
        if (error) {
          toast.error(error);
          return;
        }
        router.refresh();
      } catch {
        toast.error("Não foi possível atualizar o item.");
      }
    });
  }

  function handleDelete() {
    if (!confirm(`Excluir o item "${item.nome}"?`)) return;
    startTransition(async () => {
      try {
        const error = await deleteChecklistItem(item.id, workId);
        if (error) {
          toast.error(error);
          return;
        }
        router.refresh();
      } catch {
        toast.error("Não foi possível excluir o item.");
      }
    });
  }

  return (
    <div className="flex items-center gap-3 py-2">
      <Checkbox
        checked={item.concluido}
        disabled={!canToggle || isPending}
        onCheckedChange={handleToggle}
        className="size-5"
      />
      <div className="min-w-0 flex-1">
        <p className={item.concluido ? "truncate text-sm text-muted-foreground line-through" : "truncate text-sm"}>
          {item.nome}
        </p>
        {item.concluido && item.concluidoEm ? (
          <p className="text-xs text-muted-foreground">
            Feito em {formatDateBR(item.concluidoEm)}
            {item.concluidoPor?.name ? ` por ${item.concluidoPor.name}` : ""}
          </p>
        ) : null}
      </div>
      {canEdit ? (
        <Button variant="ghost" size="icon" disabled={isPending} onClick={handleDelete} title="Excluir">
          <Trash2 className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}

function AddChecklistItemForm({ workId, stageOptions }: { workId: string; stageOptions: StageOption[] }) {
  const [stageId, setStageId] = useState(stageOptions[0]?.id ?? "");
  const [nome, setNome] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!stageId || !nome.trim()) return;
    const formData = new FormData();
    formData.set("workId", workId);
    formData.set("stageId", stageId);
    formData.set("nome", nome.trim());
    startTransition(async () => {
      try {
        const error = await createChecklistItem(undefined, formData);
        if (error) {
          toast.error(error);
          return;
        }
        setNome("");
        router.refresh();
      } catch {
        toast.error("Não foi possível adicionar o item.");
      }
    });
  }

  if (stageOptions.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        Cadastre pelo menos uma etapa no Planejamento antes de criar itens de checklist.
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2 rounded-lg border p-3">
      <div className="flex min-w-[10rem] flex-col gap-1">
        <label className="text-xs text-muted-foreground">Etapa</label>
        <NativeSelect value={stageId} onChange={(e) => setStageId(e.target.value)}>
          {stageOptions.map((stage) => (
            <option key={stage.id} value={stage.id}>
              {stage.codigo ? `${stage.codigo} — ` : ""}
              {stage.nome}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex min-w-[14rem] flex-1 flex-col gap-1">
        <label className="text-xs text-muted-foreground">Item</label>
        <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Assentamento de porcelanato 90×90" />
      </div>
      <Button type="submit" disabled={isPending}>
        <Plus /> Adicionar
      </Button>
    </form>
  );
}

export function ChecklistPanel({
  workId,
  groups,
  stageOptions,
  canEdit,
  canToggle = canEdit,
}: {
  workId: string;
  groups: ChecklistGroup[];
  stageOptions: StageOption[];
  canEdit: boolean;
  canToggle?: boolean;
}) {
  const stageOrder = new Map(stageOptions.map((s, index) => [s.id, index]));
  const orderedGroups = [...groups].sort((a, b) => (stageOrder.get(a.stageId) ?? 0) - (stageOrder.get(b.stageId) ?? 0));

  return (
    <div className="flex flex-col gap-4">
      {canEdit ? <AddChecklistItemForm workId={workId} stageOptions={stageOptions} /> : null}

      {orderedGroups.length === 0 ? (
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          Nenhum item de checklist lançado ainda.
        </p>
      ) : (
        orderedGroups.map((group) => (
          <div key={group.stageId} className="rounded-lg border p-3">
            <p className="mb-1 text-sm font-semibold">{group.stageNome}</p>
            <div className="divide-y">
              {group.items.map((item) => (
                <ChecklistItemRowView key={item.id} workId={workId} item={item} canToggle={canToggle} canEdit={canEdit} />
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
