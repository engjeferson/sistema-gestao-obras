import Link from "next/link";
import { auth } from "@/lib/auth";
import { createSalary } from "@/server/actions/salarios";
import { listEmployees } from "@/server/actions/funcionarios";
import { SalaryForm } from "@/components/financeiro/salarios/salary-form";

export default async function NovoSalarioPage() {
  const session = await auth();
  if (session?.user.role !== "ADMINISTRADOR") {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        Você não tem permissão para ver esta página.
      </p>
    );
  }

  const employees = await listEmployees({ ativo: true });

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Novo salário</h1>
      </div>
      {employees.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Nenhum funcionário cadastrado ainda.{" "}
          <Link href="/financeiro/funcionarios/novo" className="font-medium text-foreground underline">
            Cadastre um funcionário
          </Link>{" "}
          antes de lançar um salário.
        </p>
      ) : (
        <SalaryForm action={createSalary} submitLabel="Criar lançamento" employees={employees} />
      )}
    </div>
  );
}
