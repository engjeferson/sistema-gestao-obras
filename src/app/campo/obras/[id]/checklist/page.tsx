import { auth } from "@/lib/auth";
import { listChecklistItems } from "@/server/actions/checklist";
import { ChecklistPanel } from "@/components/obras/checklist/checklist-panel";

export default async function CampoChecklistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [session, { groups, stageOptions }] = await Promise.all([auth(), listChecklistItems(id)]);
  const canToggle =
    session?.user.role === "ADMINISTRADOR" || session?.user.role === "ENGENHEIRO" || session?.user.role === "OBRA";

  return (
    <ChecklistPanel workId={id} groups={groups} stageOptions={stageOptions} canEdit={false} canToggle={canToggle} />
  );
}
