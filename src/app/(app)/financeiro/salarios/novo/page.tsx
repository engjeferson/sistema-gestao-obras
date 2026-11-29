import { auth } from "@/lib/auth";
import { createSalary } from "@/server/actions/salarios";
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

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Novo salário</h1>
      </div>
      <SalaryForm action={createSalary} submitLabel="Criar lançamento" />
    </div>
  );
}
