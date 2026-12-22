"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { assertRole, assertWorkAccess, ForbiddenError } from "@/lib/permissions";
import { checklistItemFormSchema } from "@/lib/validations/checklist";
import { getCurrentWorkAccess } from "@/server/actions/permissions";
import { listStagesWithTasks, type StageTreeNode } from "@/server/actions/planejamento";

export type StageOption = { id: string; codigo: string | null; nome: string };

/** Achata a árvore de etapas (incluindo sub-etapas) numa lista plana pra seletor. */
function flattenStageOptions(stages: StageTreeNode[]): StageOption[] {
  const out: StageOption[] = [];
  function walk(nodes: StageTreeNode[]) {
    for (const node of nodes) {
      out.push({ id: node.id, codigo: node.codigo, nome: node.nome });
      walk(node.children);
    }
  }
  walk(stages);
  return out;
}

export async function listChecklistItems(workId: string) {
  const items = await prisma.checklistItem.findMany({
    where: { workId },
    include: { stage: { select: { id: true, nome: true } }, concluidoPor: { select: { name: true } } },
    orderBy: [{ stage: { ordem: "asc" } }, { ordem: "asc" }],
  });

  const stages = await listStagesWithTasks(workId);
  const stageOptions = flattenStageOptions(stages);

  const grouped = new Map<string, { stageId: string; stageNome: string; items: typeof items }>();
  for (const item of items) {
    const existing = grouped.get(item.stageId);
    if (existing) {
      existing.items.push(item);
    } else {
      grouped.set(item.stageId, { stageId: item.stageId, stageNome: item.stage.nome, items: [item] });
    }
  }

  return { groups: Array.from(grouped.values()), stageOptions };
}

export async function createChecklistItem(_prevState: string | undefined, formData: FormData) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO"]);

    const parsed = checklistItemFormSchema.safeParse({
      workId: formData.get("workId"),
      stageId: formData.get("stageId"),
      nome: formData.get("nome"),
    });
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;
    assertWorkAccess(await getCurrentWorkAccess(), data.workId);

    const ordem = await prisma.checklistItem.count({ where: { stageId: data.stageId } });
    await prisma.checklistItem.create({
      data: { workId: data.workId, stageId: data.stageId, nome: data.nome, ordem },
    });

    revalidatePath(`/obras/${data.workId}/checklist`);
    revalidatePath(`/campo/obras/${data.workId}/checklist`);
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function deleteChecklistItem(id: string, workId: string): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO"]);
    assertWorkAccess(await getCurrentWorkAccess(), workId);

    const existing = await prisma.checklistItem.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return "Item não encontrado.";
    }

    await prisma.checklistItem.delete({ where: { id } });
    revalidatePath(`/obras/${workId}/checklist`);
    revalidatePath(`/campo/obras/${workId}/checklist`);
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function toggleChecklistItem(
  id: string,
  workId: string,
  concluido: boolean,
): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO", "OBRA"]);
    assertWorkAccess(await getCurrentWorkAccess(), workId);

    const existing = await prisma.checklistItem.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return "Item não encontrado.";
    }

    await prisma.checklistItem.update({
      where: { id },
      data: {
        concluido,
        concluidoEm: concluido ? new Date() : null,
        concluidoPorId: concluido ? session.user.id : null,
      },
    });

    revalidatePath(`/obras/${workId}/checklist`);
    revalidatePath(`/campo/obras/${workId}/checklist`);
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}
