"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { toggleEmployeeActive } from "@/server/actions/funcionarios";

export function EmployeeActiveToggle({ employeeId, ativo }: { employeeId: string; ativo: boolean }) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleChange(checked: boolean) {
    startTransition(async () => {
      try {
        const error = await toggleEmployeeActive(employeeId, checked);
        if (error) {
          toast.error(error);
          return;
        }
        toast.success(checked ? "Funcionário marcado como ativo." : "Funcionário marcado como inativo.");
        router.refresh();
      } catch {
        toast.error("Não foi possível atualizar.");
      }
    });
  }

  return (
    <Switch
      checked={ativo}
      onCheckedChange={handleChange}
      disabled={isPending}
      title={
        ativo
          ? "Funcionário ativo — clique para marcar como inativo"
          : "Funcionário inativo — clique para marcar como ativo"
      }
    />
  );
}
