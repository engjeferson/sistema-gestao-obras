"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { PAYMENT_METHOD_LABELS } from "@/lib/status-labels";
import type { SalaryModel } from "@/generated/prisma/models";

type SalaryFormDefaultValues = Partial<Omit<SalaryModel, "valor">> & { valor?: number };
type EmployeeOption = { id: string; nome: string; cargo: string | null };

export function SalaryForm({
  action,
  defaultValues,
  submitLabel,
  employees,
}: {
  action: (prevState: string | undefined, formData: FormData) => Promise<string | undefined>;
  defaultValues?: SalaryFormDefaultValues;
  submitLabel: string;
  employees: EmployeeOption[];
}) {
  const [errorMessage, formAction, isPending] = useActionState(action, undefined);
  const competenciaDefault = defaultValues?.competencia
    ? new Date(defaultValues.competencia).toISOString().slice(0, 7)
    : "";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="funcionarioId">Funcionário</Label>
        <NativeSelect id="funcionarioId" name="funcionarioId" defaultValue={defaultValues?.funcionarioId ?? ""} required>
          <option value="">Selecione</option>
          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.nome}
              {employee.cargo ? ` — ${employee.cargo}` : ""}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="valor">Valor</Label>
          <CurrencyInput id="valor" name="valor" defaultValue={defaultValues?.valor} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="competencia">Mês de referência</Label>
          <Input id="competencia" name="competencia" type="month" defaultValue={competenciaDefault} required />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="formaPagamento">Forma de pagamento (opcional)</Label>
        <NativeSelect id="formaPagamento" name="formaPagamento" defaultValue={defaultValues?.formaPagamento ?? ""}>
          <option value="">Selecione</option>
          {Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="observacao">Observação (opcional)</Label>
        <Textarea id="observacao" name="observacao" defaultValue={defaultValues?.observacao ?? ""} rows={3} />
      </div>

      {errorMessage ? <p className="text-sm text-destructive">{errorMessage}</p> : null}

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Salvando..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
