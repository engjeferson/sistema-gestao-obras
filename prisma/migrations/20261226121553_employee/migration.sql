-- CreateTable
CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cargo" TEXT,
    "documento" TEXT,
    "telefone" TEXT,
    "email" TEXT,
    "observacoes" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Salary" ADD COLUMN "funcionarioId" TEXT;

-- CreateIndex
CREATE INDEX "Salary_funcionarioId_idx" ON "Salary"("funcionarioId");

-- AddForeignKey
ALTER TABLE "Salary" ADD CONSTRAINT "Salary_funcionarioId_fkey" FOREIGN KEY ("funcionarioId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;
