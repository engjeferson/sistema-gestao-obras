import { z } from "zod";
import { paymentMethodValues } from "@/lib/validations/financeiro";

export const salaryFormSchema = z.object({
  funcionario: z.string().trim().min(1, "Informe o nome do funcionário."),
  valor: z.coerce.number({ message: "Informe um valor válido." }).positive("Informe um valor maior que zero."),
  competencia: z.string().min(1, "Informe o mês de referência."),
  formaPagamento: z.enum(paymentMethodValues).optional().or(z.literal("").transform(() => undefined)),
  observacao: z.string().trim().optional(),
});

export type SalaryFormValues = z.infer<typeof salaryFormSchema>;
