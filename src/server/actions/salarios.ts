"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { assertRole, ForbiddenError } from "@/lib/permissions";
import { salaryFormSchema } from "@/lib/validations/salarios";
import type { PaymentMethod } from "@/generated/prisma/enums";

function parseSalaryForm(formData: FormData) {
  return salaryFormSchema.safeParse({
    funcionarioId: formData.get("funcionarioId"),
    valor: formData.get("valor"),
    competencia: formData.get("competencia"),
    formaPagamento: formData.get("formaPagamento") ?? undefined,
    observacao: formData.get("observacao") ?? undefined,
  });
}

// "YYYY-MM" (input type="month") -> dia 1 do mês, meia-noite UTC — mesma convenção dos outros
// campos @db.Date do sistema.
function competenciaToDate(competencia: string): Date {
  return new Date(`${competencia}-01T00:00:00.000Z`);
}

export type SalaryFilters = {
  competencia?: string;
  status?: "PENDENTE" | "PAGO";
  funcionarioId?: string;
};

export async function listSalaries(filters?: SalaryFilters) {
  const session = await auth();
  assertRole(session, ["ADMINISTRADOR"]);

  return prisma.salary.findMany({
    where: {
      competencia: filters?.competencia ? competenciaToDate(filters.competencia) : undefined,
      status: filters?.status,
      funcionarioId: filters?.funcionarioId,
    },
    orderBy: [{ competencia: "desc" }, { funcionario: "asc" }],
  });
}

export async function getSalariesSummary(filters?: SalaryFilters) {
  const session = await auth();
  assertRole(session, ["ADMINISTRADOR"]);

  const where = {
    competencia: filters?.competencia ? competenciaToDate(filters.competencia) : undefined,
  };

  const [pago, pendente] = await Promise.all([
    prisma.salary.aggregate({ where: { ...where, status: "PAGO" }, _sum: { valor: true } }),
    prisma.salary.aggregate({ where: { ...where, status: "PENDENTE" }, _sum: { valor: true } }),
  ]);

  return {
    totalPago: Number(pago._sum.valor ?? 0),
    totalPendente: Number(pendente._sum.valor ?? 0),
  };
}

export async function getSalary(id: string) {
  const session = await auth();
  assertRole(session, ["ADMINISTRADOR"]);

  return prisma.salary.findUnique({ where: { id } });
}

export async function createSalary(_prevState: string | undefined, formData: FormData) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);

    const parsed = parseSalaryForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;

    const employee = await prisma.employee.findUnique({ where: { id: data.funcionarioId }, select: { nome: true } });
    if (!employee) {
      return "Funcionário não encontrado.";
    }

    await prisma.salary.create({
      data: {
        funcionario: employee.nome,
        funcionarioId: data.funcionarioId,
        valor: data.valor,
        competencia: competenciaToDate(data.competencia),
        formaPagamento: data.formaPagamento as PaymentMethod | undefined,
        observacao: data.observacao || null,
        createdById: session.user.id,
      },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }

  revalidatePath("/financeiro/salarios");
  redirect("/financeiro/salarios");
}

export async function updateSalary(id: string, _prevState: string | undefined, formData: FormData) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);

    const parsed = parseSalaryForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;

    const existing = await prisma.salary.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return "Salário não encontrado.";
    }

    const employee = await prisma.employee.findUnique({ where: { id: data.funcionarioId }, select: { nome: true } });
    if (!employee) {
      return "Funcionário não encontrado.";
    }

    await prisma.salary.update({
      where: { id },
      data: {
        funcionario: employee.nome,
        funcionarioId: data.funcionarioId,
        valor: data.valor,
        competencia: competenciaToDate(data.competencia),
        formaPagamento: data.formaPagamento as PaymentMethod | undefined,
        observacao: data.observacao || null,
      },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }

  revalidatePath("/financeiro/salarios");
  redirect("/financeiro/salarios");
}

export async function deleteSalary(id: string): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);

    const existing = await prisma.salary.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return "Salário não encontrado.";
    }

    await prisma.salary.delete({ where: { id } });
    revalidatePath("/financeiro/salarios");
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function markSalaryAsPago(id: string, formaPagamento?: PaymentMethod): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);

    const existing = await prisma.salary.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return "Salário não encontrado.";
    }

    await prisma.salary.update({
      where: { id },
      data: { status: "PAGO", dataPagamento: new Date(), formaPagamento },
    });
    revalidatePath("/financeiro/salarios");
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function undoSalaryPayment(id: string): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);

    const existing = await prisma.salary.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return "Salário não encontrado.";
    }

    await prisma.salary.update({
      where: { id },
      data: { status: "PENDENTE", dataPagamento: null, formaPagamento: null },
    });
    revalidatePath("/financeiro/salarios");
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}
