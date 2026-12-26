import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { getEmployee, updateEmployee } from "@/server/actions/funcionarios";
import { EmployeeForm } from "@/components/financeiro/funcionarios/employee-form";

export default async function EditarFuncionarioPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (session?.user.role !== "ADMINISTRADOR") {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        Você não tem permissão para ver esta página.
      </p>
    );
  }

  const { id } = await params;
  const employee = await getEmployee(id);
  if (!employee) {
    notFound();
  }

  const updateEmployeeWithId = updateEmployee.bind(null, employee.id);

  return (
    <div className="flex max-w-xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Editar funcionário</h1>
      </div>
      <EmployeeForm action={updateEmployeeWithId} defaultValues={employee} submitLabel="Salvar alterações" />
    </div>
  );
}
