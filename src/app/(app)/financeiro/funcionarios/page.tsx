import Link from "next/link";
import { Plus } from "lucide-react";
import { auth } from "@/lib/auth";
import { listEmployees } from "@/server/actions/funcionarios";
import { Button } from "@/components/ui/button";
import { EmployeesTable } from "@/components/financeiro/funcionarios/employees-table";

export default async function FuncionariosPage() {
  const session = await auth();

  if (session?.user.role !== "ADMINISTRADOR") {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Funcionários</h1>
          <p className="text-muted-foreground">Cadastro de funcionários diretos (CLT) da empresa.</p>
        </div>
        <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          Você não tem permissão para ver esta página.
        </p>
      </div>
    );
  }

  const employees = await listEmployees();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Funcionários</h1>
          <p className="text-muted-foreground">
            Cadastro de funcionários diretos (CLT) da empresa — visível só para o administrador.
          </p>
        </div>
        <Button render={<Link href="/financeiro/funcionarios/novo" />} nativeButton={false}>
          <Plus /> Novo funcionário
        </Button>
      </div>

      <EmployeesTable employees={employees} />
    </div>
  );
}
