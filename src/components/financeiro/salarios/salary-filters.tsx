"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { NativeSelect } from "@/components/ui/native-select";
import { Label } from "@/components/ui/label";

export function SalaryFilters({ employees }: { employees: { id: string; nome: string }[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function handleChange(value: string) {
    const next = new URLSearchParams(searchParams.toString());
    if (value) {
      next.set("funcionarioId", value);
    } else {
      next.delete("funcionarioId");
    }
    router.push(`/financeiro/salarios${next.toString() ? `?${next.toString()}` : ""}`);
  }

  return (
    <div className="flex max-w-xs flex-col gap-2">
      <Label htmlFor="funcionarioId-filter">Funcionário</Label>
      <NativeSelect
        id="funcionarioId-filter"
        value={searchParams.get("funcionarioId") ?? ""}
        onChange={(e) => handleChange(e.target.value)}
      >
        <option value="">Todos</option>
        {employees.map((employee) => (
          <option key={employee.id} value={employee.id}>
            {employee.nome}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
