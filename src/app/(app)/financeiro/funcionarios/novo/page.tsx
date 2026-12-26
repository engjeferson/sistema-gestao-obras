import { auth } from "@/lib/auth";
import { createEmployee } from "@/server/actions/funcionarios";
import { EmployeeForm } from "@/components/financeiro/funcionarios/employee-form";

export default async function NovoFuncionarioPage() {
  const session = await auth();
  if (session?.user.role !== "ADMINISTRADOR") {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        Você não tem permissão para ver esta página.
      </p>
    );
  }

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Novo funcionário</h1>
      </div>
      <EmployeeForm action={createEmployee} submitLabel="Criar funcionário" />
    </div>
  );
}
