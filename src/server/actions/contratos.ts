"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { assertRole, assertWorkAccess, ForbiddenError } from "@/lib/permissions";
import { assertModuleWrite, getCurrentWorkAccess } from "@/server/actions/permissions";
import { contractFormSchema, measurementFormSchema, contractAddendumFormSchema } from "@/lib/validations/contratos";
import { getCompanySettings } from "@/server/actions/empresa";
import { findOrCreateSupplierId } from "@/server/services/suppliers";

function parseContractForm(formData: FormData) {
  return contractFormSchema.safeParse({
    workId: formData.get("workId"),
    nome: formData.get("nome"),
    tipo: formData.get("tipo"),
    direcao: formData.get("direcao"),
    contratanteClientId: formData.get("contratanteClientId") ?? "",
    contratadoNome: formData.get("contratadoNome") ?? "",
    valor: formData.get("valor") ?? "",
    data: formData.get("data"),
    observacoes: formData.get("observacoes") ?? undefined,
  });
}

// Resolve contratante/contratado de acordo com a direção do contrato: despesa (PAGAR) tem a
// empresa como contratante e um Fornecedor como contratado; receita (RECEBER) inverte — o
// Cliente é o contratante e a própria empresa é o contratado.
async function resolveContractParties(data: {
  direcao: "PAGAR" | "RECEBER";
  contratanteClientId?: string;
  contratadoNome?: string;
}) {
  const companySettings = await getCompanySettings();

  if (data.direcao === "RECEBER") {
    const client = await prisma.client.findUniqueOrThrow({ where: { id: data.contratanteClientId! } });
    return {
      contratante: client.nome,
      contratanteClientId: client.id,
      contratado: companySettings.nome,
      contratadoSupplierId: null as string | null,
    };
  }

  const contratadoSupplierId = await findOrCreateSupplierId(data.contratadoNome!, "SERVICOS");
  return {
    contratante: companySettings.nome,
    contratanteClientId: null as string | null,
    contratado: data.contratadoNome!.trim(),
    contratadoSupplierId,
  };
}

export async function listContracts(workId: string) {
  const contracts = await prisma.contract.findMany({
    where: { workId },
    orderBy: { ordem: "asc" },
    include: {
      measurements: { include: { financialTransaction: true, attachments: { orderBy: { createdAt: "asc" } } } },
      addendums: true,
      attachments: { orderBy: { createdAt: "asc" } },
    },
  });

  return contracts.map((contract) => {
    const valorPago = contract.measurements.reduce((sum, m) => {
      const paid = m.financialTransaction?.status === "PAGO" ? Number(m.financialTransaction.valor) : 0;
      return sum + paid;
    }, 0);
    const valorAditivos = contract.addendums.reduce((sum, a) => sum + Number(a.valor), 0);
    const valorTotal = contract.valor !== null ? Number(contract.valor) + valorAditivos : null;
    const saldo = valorTotal !== null ? valorTotal - valorPago : null;
    const percentual = valorTotal !== null && valorTotal > 0 ? (valorPago / valorTotal) * 100 : 0;

    return { ...contract, valor: valorTotal, valorPago, saldo, percentual };
  });
}

export async function getContract(contractId: string) {
  return prisma.contract.findUnique({
    where: { id: contractId },
    include: {
      work: { select: { nome: true, codigo: true } },
      measurements: {
        include: { financialTransaction: true, attachments: { orderBy: { createdAt: "asc" } } },
        orderBy: { numero: "desc" },
      },
      addendums: { orderBy: { data: "desc" } },
      attachments: { orderBy: { createdAt: "asc" } },
    },
  });
}

function parseAttachments(formData: FormData): { url: string; nome: string }[] {
  const raw = formData.get("attachmentsJson");
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((a): a is { url: string; nome: string } => typeof a?.url === "string" && typeof a?.nome === "string")
      .map((a) => ({ url: a.url, nome: a.nome }));
  } catch {
    return [];
  }
}

export async function createContract(_prevState: string | undefined, formData: FormData) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO"]);
    await assertModuleWrite("contratosSomenteLeitura");

    const parsed = parseContractForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;
    assertWorkAccess(await getCurrentWorkAccess(), data.workId);
    const attachments = parseAttachments(formData);
    const [parties, contratosCount] = await Promise.all([
      resolveContractParties(data),
      prisma.contract.count({ where: { workId: data.workId } }),
    ]);

    await prisma.contract.create({
      data: {
        workId: data.workId,
        nome: data.nome,
        tipo: data.tipo,
        direcao: data.direcao,
        ...parties,
        valor: data.valor ?? null,
        data: new Date(data.data),
        observacoes: data.observacoes || null,
        ordem: contratosCount,
        attachments: { create: attachments },
      },
    });

    revalidatePath(`/obras/${data.workId}/contratos`);
    redirect(`/obras/${data.workId}/contratos`);
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function reorderContracts(workId: string, orderedIds: string[]): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO"]);
    await assertModuleWrite("contratosSomenteLeitura");
    assertWorkAccess(await getCurrentWorkAccess(), workId);

    await prisma.$transaction(
      orderedIds.map((id, index) => prisma.contract.updateMany({ where: { id, workId }, data: { ordem: index } })),
    );

    revalidatePath(`/obras/${workId}/contratos`);
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function updateContract(contractId: string, _prevState: string | undefined, formData: FormData) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO"]);
    await assertModuleWrite("contratosSomenteLeitura");

    const existingContract = await prisma.contract.findUnique({ where: { id: contractId }, select: { workId: true } });
    if (!existingContract) {
      return "Contrato não encontrado.";
    }
    const workAccess = await getCurrentWorkAccess();
    assertWorkAccess(workAccess, existingContract.workId);

    const parsed = parseContractForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;
    assertWorkAccess(workAccess, data.workId);
    const attachments = parseAttachments(formData);
    const parties = await resolveContractParties(data);

    await prisma.contract.update({
      where: { id: contractId },
      data: {
        nome: data.nome,
        tipo: data.tipo,
        direcao: data.direcao,
        ...parties,
        valor: data.valor ?? null,
        data: new Date(data.data),
        observacoes: data.observacoes || null,
        attachments: { deleteMany: {}, create: attachments },
      },
    });

    revalidatePath(`/obras/${data.workId}/contratos`);
    revalidatePath(`/obras/${data.workId}/contratos/${contractId}`);
    redirect(`/obras/${data.workId}/contratos/${contractId}`);
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function deleteContract(contractId: string, workId: string): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);
    await assertModuleWrite("contratosSomenteLeitura");

    await prisma.contract.delete({ where: { id: contractId } });
    revalidatePath(`/obras/${workId}/contratos`);
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

function parseMeasurementForm(formData: FormData) {
  return measurementFormSchema.safeParse({
    contractId: formData.get("contractId"),
    workId: formData.get("workId"),
    data: formData.get("data"),
    dataVencimento: formData.get("dataVencimento"),
    valor: formData.get("valor"),
    categoriaId: formData.get("categoriaId"),
    bankAccountId: formData.get("bankAccountId") ?? undefined,
    stageId: formData.get("stageId") ?? undefined,
    taskId: formData.get("taskId") ?? undefined,
    descricao: formData.get("descricao") ?? undefined,
    observacoes: formData.get("observacoes") ?? undefined,
    confirmar: formData.get("confirmar") === "on",
    formaPagamento: formData.get("formaPagamento") ?? undefined,
  });
}

export async function createMeasurement(_prevState: string | undefined, formData: FormData) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO"]);
    await assertModuleWrite("contratosSomenteLeitura");

    const parsed = parseMeasurementForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;
    assertWorkAccess(await getCurrentWorkAccess(), data.workId);
    const attachments = parseAttachments(formData);

    const contract = await prisma.contract.findUnique({ where: { id: data.contractId } });
    if (!contract) {
      return "Contrato não encontrado.";
    }
    if (contract.workId !== data.workId) {
      return "Contrato não pertence a esta obra.";
    }

    const favorecidoNome = contract.direcao === "PAGAR" ? contract.contratado : contract.contratante;

    await prisma.$transaction(async (tx) => {
      const lastMeasurement = await tx.contractMeasurement.findFirst({
        where: { contractId: data.contractId },
        orderBy: { numero: "desc" },
        select: { numero: true },
      });
      const numero = (lastMeasurement?.numero ?? 0) + 1;

      const measurement = await tx.contractMeasurement.create({
        data: {
          contractId: data.contractId,
          numero,
          data: new Date(data.data),
          descricao: data.descricao || null,
          valor: data.valor,
          observacoes: data.observacoes || null,
          attachments: { create: attachments },
        },
      });

      const confirmado = Boolean(data.confirmar);

      await tx.financialTransaction.create({
        data: {
          workId: data.workId,
          tipo: contract.direcao,
          descricao: `Medição #${numero} — ${contract.nome}`,
          categoriaId: data.categoriaId,
          favorecidoNome,
          bankAccountId: data.bankAccountId || null,
          stageId: data.stageId || null,
          taskId: data.taskId || null,
          valor: data.valor,
          dataEmissao: new Date(data.data),
          dataVencimento: new Date(data.dataVencimento),
          dataPagamento: confirmado ? new Date(data.data) : null,
          formaPagamento: data.formaPagamento,
          status: confirmado ? "PAGO" : "PENDENTE",
          contractMeasurementId: measurement.id,
          createdById: session.user.id,
        },
      });
    });

    revalidatePath(`/obras/${data.workId}/contratos`);
    revalidatePath(`/obras/${data.workId}/contratos/${data.contractId}`);
    revalidatePath(`/obras/${data.workId}/financeiro`);
    redirect(`/obras/${data.workId}/contratos/${data.contractId}`);
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function getMeasurement(measurementId: string) {
  return prisma.contractMeasurement.findUnique({
    where: { id: measurementId },
    include: { financialTransaction: true, contract: true, attachments: { orderBy: { createdAt: "asc" } } },
  });
}

export async function updateMeasurement(
  measurementId: string,
  _prevState: string | undefined,
  formData: FormData,
) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO"]);
    await assertModuleWrite("contratosSomenteLeitura");

    const measurement = await prisma.contractMeasurement.findUnique({
      where: { id: measurementId },
      include: { financialTransaction: true, contract: { select: { workId: true } } },
    });
    if (!measurement) {
      return "Medição não encontrada.";
    }
    const workAccess = await getCurrentWorkAccess();
    assertWorkAccess(workAccess, measurement.contract.workId);

    const parsed = parseMeasurementForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;
    assertWorkAccess(workAccess, data.workId);
    const attachments = parseAttachments(formData);

    await prisma.$transaction(async (tx) => {
      await tx.contractMeasurement.update({
        where: { id: measurementId },
        data: {
          data: new Date(data.data),
          descricao: data.descricao || null,
          valor: data.valor,
          observacoes: data.observacoes || null,
          attachments: { deleteMany: {}, create: attachments },
        },
      });

      if (measurement.financialTransaction) {
        await tx.financialTransaction.update({
          where: { id: measurement.financialTransaction.id },
          data: {
            categoriaId: data.categoriaId,
            bankAccountId: data.bankAccountId || null,
            stageId: data.stageId || null,
            taskId: data.taskId || null,
            valor: data.valor,
            dataEmissao: new Date(data.data),
            dataVencimento: new Date(data.dataVencimento),
          },
        });
      }
    });

    revalidatePath(`/obras/${data.workId}/contratos`);
    revalidatePath(`/obras/${data.workId}/contratos/${data.contractId}`);
    revalidatePath(`/obras/${data.workId}/financeiro`);
    redirect(`/obras/${data.workId}/contratos/${data.contractId}`);
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function deleteMeasurement(
  measurementId: string,
  workId: string,
  contractId: string,
): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);
    await assertModuleWrite("contratosSomenteLeitura");

    const measurement = await prisma.contractMeasurement.findUnique({
      where: { id: measurementId },
      include: { financialTransaction: true },
    });

    if (measurement?.financialTransaction?.status === "PAGO") {
      // Retorna a mensagem em vez de lançar erro: o Next.js esconde a mensagem de exceptions
      // lançadas em Server Action na build de produção (só mostra um código genérico tipo
      // "Minified React error #441"), então um `throw` aqui nunca chegaria legível até o toast.
      return "Esta medição está vinculada a um pagamento já efetuado. Trate a conta manualmente antes de excluir.";
    }

    await prisma.$transaction(async (tx) => {
      if (measurement?.financialTransaction) {
        await tx.financialTransaction.delete({ where: { id: measurement.financialTransaction.id } });
      }
      await tx.contractMeasurement.delete({ where: { id: measurementId } });
    });

    revalidatePath(`/obras/${workId}/contratos`);
    revalidatePath(`/obras/${workId}/contratos/${contractId}`);
    revalidatePath(`/obras/${workId}/financeiro`);
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

function parseContractAddendumForm(formData: FormData) {
  return contractAddendumFormSchema.safeParse({
    contractId: formData.get("contractId"),
    workId: formData.get("workId"),
    data: formData.get("data"),
    valor: formData.get("valor"),
    descricao: formData.get("descricao") ?? undefined,
    observacoes: formData.get("observacoes") ?? undefined,
    arquivoUrl: formData.get("arquivoUrl") ?? undefined,
  });
}

export async function createContractAddendum(_prevState: string | undefined, formData: FormData) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO"]);
    await assertModuleWrite("contratosSomenteLeitura");

    const parsed = parseContractAddendumForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;
    assertWorkAccess(await getCurrentWorkAccess(), data.workId);
    const contract = await prisma.contract.findUnique({ where: { id: data.contractId }, select: { workId: true } });
    if (!contract || contract.workId !== data.workId) {
      return "Contrato não encontrado.";
    }

    await prisma.contractAddendum.create({
      data: {
        contractId: data.contractId,
        data: new Date(data.data),
        descricao: data.descricao || null,
        valor: data.valor,
        observacoes: data.observacoes || null,
        arquivoUrl: data.arquivoUrl || null,
      },
    });

    revalidatePath(`/obras/${data.workId}/contratos`);
    revalidatePath(`/obras/${data.workId}/contratos/${data.contractId}`);
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function updateContractAddendum(
  addendumId: string,
  _prevState: string | undefined,
  formData: FormData,
) {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR", "ENGENHEIRO"]);
    await assertModuleWrite("contratosSomenteLeitura");

    const parsed = parseContractAddendumForm(formData);
    if (!parsed.success) {
      return parsed.error.issues[0]?.message ?? "Dados inválidos.";
    }
    const data = parsed.data;
    assertWorkAccess(await getCurrentWorkAccess(), data.workId);

    const existing = await prisma.contractAddendum.findUnique({
      where: { id: addendumId },
      select: { contractId: true },
    });
    if (!existing || existing.contractId !== data.contractId) {
      return "Aditivo não encontrado.";
    }
    const contract = await prisma.contract.findUnique({ where: { id: data.contractId }, select: { workId: true } });
    if (!contract || contract.workId !== data.workId) {
      return "Contrato não encontrado.";
    }

    await prisma.contractAddendum.update({
      where: { id: addendumId },
      data: {
        data: new Date(data.data),
        descricao: data.descricao || null,
        valor: data.valor,
        observacoes: data.observacoes || null,
        arquivoUrl: data.arquivoUrl || null,
      },
    });

    revalidatePath(`/obras/${data.workId}/contratos`);
    revalidatePath(`/obras/${data.workId}/contratos/${data.contractId}`);
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}

export async function deleteContractAddendum(
  addendumId: string,
  workId: string,
  contractId: string,
): Promise<string | undefined> {
  try {
    const session = await auth();
    assertRole(session, ["ADMINISTRADOR"]);
    await assertModuleWrite("contratosSomenteLeitura");

    await prisma.contractAddendum.delete({ where: { id: addendumId } });

    revalidatePath(`/obras/${workId}/contratos`);
    revalidatePath(`/obras/${workId}/contratos/${contractId}`);
    return undefined;
  } catch (err) {
    if (err instanceof ForbiddenError) return err.message;
    throw err;
  }
}
