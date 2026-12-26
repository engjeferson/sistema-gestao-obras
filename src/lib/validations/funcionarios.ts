import { z } from "zod";

export const employeeFormSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome do funcionário."),
  cargo: z.string().trim().optional(),
  documento: z.string().trim().optional(),
  telefone: z.string().trim().optional(),
  email: z.string().trim().email("E-mail inválido.").optional().or(z.literal("")),
  observacoes: z.string().trim().optional(),
});

export type EmployeeFormValues = z.infer<typeof employeeFormSchema>;
