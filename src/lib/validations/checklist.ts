import { z } from "zod";

export const checklistItemFormSchema = z.object({
  workId: z.string().min(1, "Obra inválida."),
  stageId: z.string().min(1, "Selecione a etapa."),
  nome: z.string().trim().min(1, "Informe o item do checklist."),
});

export type ChecklistItemFormValues = z.infer<typeof checklistItemFormSchema>;
