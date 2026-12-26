import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { getSalary, updateSalary } from "@/server/actions/salarios";
import { listEmployees } from "@/server/actions/funcionarios";
import { SalaryForm } from "@/components/financeiro/salarios/salary-form";

export default async function EditarSalarioPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (session?.user.role !== "ADMINISTRADOR") {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        Você não tem permissão para ver esta página.
      </p>
    );
  }

  const { id } = await params;
  const salary = await getSalary(id);
  if (!salary) {
    notFound();
  }

  const employees = await listEmployees({ ativo: true });
  const options =
    salary.funcionarioId && !employees.some((e) => e.id === salary.funcionarioId)
      ? [...employees, { id: salary.funcionarioId, nome: salary.funcionario, cargo: null, ativo: false }]
      : employees;

  const updateSalaryWithId = updateSalary.bind(null, salary.id);

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Editar salário</h1>
      </div>
      <SalaryForm
        action={updateSalaryWithId}
        defaultValues={{ ...salary, valor: Number(salary.valor) }}
        submitLabel="Salvar alterações"
        employees={options}
      />
    </div>
  );
}
