-- CreateTable
CREATE TABLE "Salary" (
    "id" TEXT NOT NULL,
    "funcionario" TEXT NOT NULL,
    "valor" DECIMAL(14,2) NOT NULL,
    "competencia" DATE NOT NULL,
    "status" "TransactionStatus" NOT NULL DEFAULT 'PENDENTE',
    "formaPagamento" "PaymentMethod",
    "dataPagamento" DATE,
    "observacao" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Salary_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Salary_competencia_idx" ON "Salary"("competencia");

-- AddForeignKey
ALTER TABLE "Salary" ADD CONSTRAINT "Salary_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
