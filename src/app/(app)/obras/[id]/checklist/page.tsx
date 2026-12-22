import { auth } from "@/lib/auth";
import { listChecklistItems } from "@/server/actions/checklist";
import { ChecklistPanel } from "@/components/obras/checklist/checklist-panel";

export default async function ObraChecklistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [session, { groups, stageOptions }] = await Promise.all([auth(), listChecklistItems(id)]);
  const canEdit = session?.user.role === "ADMINISTRADOR" || session?.user.role === "ENGENHEIRO";

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Checklist</h1>
        <p className="text-sm text-muted-foreground">
          Itens de escopo por etapa — a equipe de campo marca como feito pelo app de RDO.
        </p>
      </div>
      <ChecklistPanel workId={id} groups={groups} stageOptions={stageOptions} canEdit={canEdit} />
    </div>
  );
}
