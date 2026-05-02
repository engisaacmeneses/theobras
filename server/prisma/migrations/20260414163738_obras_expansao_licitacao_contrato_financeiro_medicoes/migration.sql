-- CreateEnum
CREATE TYPE "TipoLicitacao" AS ENUM ('CONCORRENCIA', 'TOMADA_PRECOS', 'CONVITE', 'PREGAO_ELETRONICO', 'PREGAO_PRESENCIAL', 'DISPENSA', 'INEXIGIBILIDADE', 'RDC', 'CREDENCIAMENTO');

-- CreateEnum
CREATE TYPE "CategoriaContrato" AS ENUM ('OBRA', 'SERVICO_ENGENHARIA', 'SERVICO_COMUM', 'FORNECIMENTO', 'LOCACAO', 'OUTROS');

-- CreateEnum
CREATE TYPE "StatusContrato" AS ENUM ('PROPOSTA', 'ASSINADO', 'EM_EXECUCAO', 'SUSPENSO', 'RESCINDIDO', 'CONCLUIDO');

-- CreateEnum
CREATE TYPE "TipoAditivo" AS ENUM ('ADITIVO_PRAZO', 'ADITIVO_VALOR', 'ADITIVO_MISTO', 'REAJUSTE', 'REEQUILIBRIO', 'APOSTILAMENTO');

-- CreateEnum
CREATE TYPE "CategoriaAnexo" AS ENUM ('LICITACAO', 'CONTRATO', 'ADITIVO', 'MEDICAO', 'GERAL');

-- AlterTable
ALTER TABLE "Obra" ADD COLUMN     "categoriaContrato" "CategoriaContrato",
ADD COLUMN     "dataAssinatura" TIMESTAMP(3),
ADD COLUMN     "dataBaseLicitacao" TIMESTAMP(3),
ADD COLUMN     "dataHomologacao" TIMESTAMP(3),
ADD COLUMN     "fiscalContrato" TEXT,
ADD COLUMN     "fonteContrapartida" TEXT,
ADD COLUMN     "fonteRecursosCodigo" TEXT,
ADD COLUMN     "fonteRecursosDescricao" TEXT,
ADD COLUMN     "gestorContrato" TEXT,
ADD COLUMN     "licencaAmbiental" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "modalidadeObservacoes" TEXT,
ADD COLUMN     "numeroContrato" TEXT,
ADD COLUMN     "numeroLicencaAmbiental" TEXT,
ADD COLUMN     "objetoContrato" TEXT,
ADD COLUMN     "orgaoLicenciadorAmb" TEXT,
ADD COLUMN     "primeiraColocada" TEXT,
ADD COLUMN     "processoSei" TEXT,
ADD COLUMN     "segundaColocada" TEXT,
ADD COLUMN     "statusContrato" "StatusContrato" DEFAULT 'PROPOSTA',
ADD COLUMN     "terceiraColocada" TEXT,
ADD COLUMN     "tipoLicitacao" "TipoLicitacao",
ADD COLUMN     "validadeLicencaAmb" TIMESTAMP(3),
ADD COLUMN     "valorAditivo" DECIMAL(15,2) DEFAULT 0,
ADD COLUMN     "valorContrapartida" DECIMAL(15,2) DEFAULT 0,
ADD COLUMN     "valorContratado" DECIMAL(15,2),
ADD COLUMN     "valorEmpenhado" DECIMAL(15,2) DEFAULT 0,
ADD COLUMN     "valorPrimeiraColocada" DECIMAL(15,2),
ADD COLUMN     "valorSegundaColocada" DECIMAL(15,2),
ADD COLUMN     "valorSupressao" DECIMAL(15,2) DEFAULT 0,
ADD COLUMN     "valorTerceiraColocada" DECIMAL(15,2),
ADD COLUMN     "vigenciaContrato" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Aditivo" (
    "id" TEXT NOT NULL,
    "obraId" TEXT NOT NULL,
    "tipo" "TipoAditivo" NOT NULL,
    "numero" TEXT,
    "data" TIMESTAMP(3) NOT NULL,
    "valor" DECIMAL(15,2),
    "prazoDias" INTEGER,
    "justificativa" TEXT,
    "processoSei" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Aditivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Medicao" (
    "id" TEXT NOT NULL,
    "obraId" TEXT NOT NULL,
    "mes" INTEGER NOT NULL,
    "ano" INTEGER NOT NULL,
    "valorProjetado" DECIMAL(15,2),
    "valorMedido" DECIMAL(15,2),
    "dataMedicao" TIMESTAMP(3),
    "numeroMedicao" TEXT,
    "observacoes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Medicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Anexo" (
    "id" TEXT NOT NULL,
    "obraId" TEXT,
    "aditivoId" TEXT,
    "medicaoId" TEXT,
    "categoria" "CategoriaAnexo" NOT NULL,
    "nomeOriginal" TEXT NOT NULL,
    "caminho" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "uploadedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Anexo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Medicao_obraId_mes_ano_key" ON "Medicao"("obraId", "mes", "ano");

-- AddForeignKey
ALTER TABLE "Aditivo" ADD CONSTRAINT "Aditivo_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medicao" ADD CONSTRAINT "Medicao_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anexo" ADD CONSTRAINT "Anexo_obraId_fkey" FOREIGN KEY ("obraId") REFERENCES "Obra"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anexo" ADD CONSTRAINT "Anexo_aditivoId_fkey" FOREIGN KEY ("aditivoId") REFERENCES "Aditivo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Anexo" ADD CONSTRAINT "Anexo_medicaoId_fkey" FOREIGN KEY ("medicaoId") REFERENCES "Medicao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
