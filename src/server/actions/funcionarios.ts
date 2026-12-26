"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { assertRole, ForbiddenError } from "@/lib/permissions";
import { employeeFormSchema } from "@/lib/validations/funcionarios";

function parseEmployeeForm(formData: FormData) {
  return employeeFormSchema.safeParse({
    nome: formData.get("nome"),
    cargo: formData.get("cargo") ?? undefined,
    documento: formData.get("documento") ?? undefined,
    telefone: formData.get("telefone") ?? undefined,
    email: formData.get("email") ?? undefined,
    observacoes: formData.get("observacoes") ?? undefined,
  });
}

export async function listEmployees(filters?: { ativo?: boolean }) {
  const session = await auth();
  assertRole(session, ["ADMINISTRADOR"]);

  return prisma.employee.findMany({
    where: { ativo: filters?.ativo },
    orderBy: { nome: "asc" },
  });
}

export async function getEmployee(id: string) {
  const session = await auth();
  assertRole(session, ["ADMINISTRADOR"]);

  return prisma.employee.findUnique({ where: { id } });
}

export async function createEmployee(_prevState: string | undefined, formData: FormData) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);

    const parsed = parseEmployeeForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;

    await prisma.employee.create({
      data: {
        nome: data.nome,
        cargo: data.cargo || null,
        documento: data.documento || null,
        telefone: data.telefone || null,
        email: data.email || null,
        observacoes: data.observacoes || null,
      },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }

  revalidatePath("/financeiro/funcionarios");
  revalidatePath("/financeiro/salarios");
  redirect("/financeiro/funcionarios");
}

export async function updateEmployee(id: string, _prevState: string | undefined, formData: FormData) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);

    const parsed = parseEmployeeForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;

    const existing = await prisma.employee.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return "Funcionário não encontrado.";
    }

    await prisma.employee.update({
      where: { id },
      data: {
        nome: data.nome,
        cargo: data.cargo || null,
        documento: data.documento || null,
        telefone: data.telefone || null,
        email: data.email || null,
        observacoes: data.observacoes || null,
      },
    });
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }

  revalidatePath("/financeiro/funcionarios");
  revalidatePath("/financeiro/salarios");
  redirect("/financeiro/funcionarios");
}

export async function toggleEmployeeActive(id: string, ativo: boolean): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);

    await prisma.employee.update({ where: { id }, data: { ativo } });
    revalidatePath("/financeiro/funcionarios");
    revalidatePath("/financeiro/salarios");
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}
