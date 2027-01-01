import { Document, Page, Text, View, Image, StyleSheet, Font } from "@react-pdf/renderer";
import { formatDateBR, formatCurrencyOrHidden, CONTRACT_TYPE_LABELS, TRANSACTION_STATUS_LABELS } from "@/lib/status-labels";
import type { getContract } from "@/server/actions/contratos";
import type { CompanySettingsModel } from "@/generated/prisma/models";

const NAVY = "#0e1a2a";
const TEAL = "#22776e";

const styles = StyleSheet.create({
  // paddingTop/paddingBottom vão direto no Page (não num View interno) — é a única forma do
  // react-pdf reservar essa margem em TODA página gerada pela paginação automática; um View só
  // aplica esse padding uma vez (início/fim do fluxo todo), então um contrato com muitas medições
  // acabava com conteúdo colado na borda de cima das páginas seguintes e invadindo o rodapé fixo.
  page: { fontSize: 10, fontFamily: "Montserrat", color: "#1a1a1a", paddingTop: 18, paddingBottom: 48 },
  headerBand: {
    backgroundColor: NAVY,
    paddingTop: 16,
    paddingBottom: 14,
    paddingHorizontal: 32,
    marginTop: -18,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  companyName: { fontSize: 11, fontWeight: 700, color: "#ffffff" },
  companyMeta: { fontSize: 7.5, color: "#b7c2cf", marginTop: 1 },
  logo: { width: 80, height: 34, objectFit: "contain" },
  title: { fontSize: 15, fontWeight: 700, color: "#ffffff", marginTop: 6 },
  subtitle: { fontSize: 8.5, color: "#b7c2cf", marginTop: 2 },

  body: { paddingHorizontal: 32 },

  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    backgroundColor: "#f5f6f8",
    borderRadius: 6,
    padding: 9,
    marginBottom: 9,
    gap: 9,
  },
  metaItem: { flexDirection: "column", minWidth: "40%" },
  metaLabel: { fontSize: 7, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 },
  metaValue: { fontSize: 10, fontWeight: 700, marginTop: 2 },

  kpiRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  kpiCard: { flex: 1, backgroundColor: "#f5f6f8", borderRadius: 6, padding: 8 },
  kpiLabel: { fontSize: 7, color: "#888", textTransform: "uppercase", letterSpacing: 0.5 },
  kpiValue: { fontSize: 12, fontWeight: 700, marginTop: 4, color: NAVY },

  sectionTitle: {
    fontSize: 9,
    fontWeight: 700,
    color: TEAL,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 6,
  },

  table: { borderRadius: 6, border: "1 solid #e4e4e6", overflow: "hidden" },
  tableHeaderRow: { flexDirection: "row", backgroundColor: "#f5f6f8" },
  tableRow: { flexDirection: "row", borderTop: "1 solid #e4e4e6" },
  th: { fontSize: 8, fontWeight: 700, color: "#555", padding: 6, textTransform: "uppercase" },
  td: { fontSize: 9, padding: 6 },
  colNumero: { flex: 0.6 },
  colData: { flex: 1 },
  colDescricao: { flex: 2.4 },
  colVencimento: { flex: 1 },
  colValor: { flex: 1, textAlign: "right" },
  colStatus: { flex: 1 },
  colAditivoData: { flex: 1 },
  colAditivoDescricao: { flex: 2 },
  colAditivoObservacoes: { flex: 2.4 },
  colAditivoValor: { flex: 1, textAlign: "right" },

  sectionSpacer: { marginTop: 12 },

  totalsBox: {
    marginTop: 6,
    backgroundColor: "#f5f6f8",
    borderRadius: 6,
    padding: 8,
    alignSelf: "flex-end",
    minWidth: "45%",
  },
  totalsRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  totalsRowFinal: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 6,
    marginTop: 4,
    borderTop: "1 solid #e4e4e6",
  },
  totalsLabel: { fontSize: 9, color: "#555" },
  totalsValue: { fontSize: 9, fontWeight: 700 },
  totalsLabelFinal: { fontSize: 10, fontWeight: 700, color: NAVY },
  totalsValueFinal: { fontSize: 10, fontWeight: 700, color: NAVY },

  footer: {
    position: "absolute",
    bottom: 20,
    left: 32,
    right: 32,
    fontSize: 7.5,
    color: "#999",
    textAlign: "center",
    borderTop: "1 solid #eee",
    paddingTop: 8,
  },
});

type ContractWithRelations = NonNullable<Awaited<ReturnType<typeof getContract>>>;

type Props = {
  contract: ContractWithRelations;
  company: CompanySettingsModel | null;
  logoBase64: string | null;
  origin: string;
  canSeeValues: boolean;
};

export function ContractReportPdfDocument({ contract, company, logoBase64, origin, canSeeValues }: Props) {
  Font.register({
    family: "Montserrat",
    fonts: [
      { src: `${origin}/fonts/montserrat/Montserrat-Regular.ttf`, fontWeight: 400 },
      { src: `${origin}/fonts/montserrat/Montserrat-Bold.ttf`, fontWeight: 700 },
    ],
  });

  const valorPago = contract.measurements.reduce((sum, m) => {
    const paid = m.financialTransaction?.status === "PAGO" ? Number(m.financialTransaction.valor) : 0;
    return sum + paid;
  }, 0);
  const valorAditivos = contract.addendums.reduce((sum, a) => sum + Number(a.valor), 0);
  const valorBase = contract.valor !== null ? Number(contract.valor) : null;
  const valorTotal = valorBase !== null ? valorBase + valorAditivos : null;
  const saldo = valorTotal !== null ? valorTotal - valorPago : null;
  const percentual = valorTotal !== null && valorTotal > 0 ? (valorPago / valorTotal) * 100 : 0;
  const isDespesa = contract.direcao === "PAGAR";

  const measurements = [...contract.measurements].sort((a, b) => a.numero - b.numero);
  const addendums = [...contract.addendums].sort(
    (a, b) => new Date(a.data).getTime() - new Date(b.data).getTime(),
  );

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.headerBand}>
          <View>
            <Text style={styles.companyName}>{company?.nome ?? "Empresa de Construção"}</Text>
            {company?.endereco ? <Text style={styles.companyMeta}>{company.endereco}</Text> : null}
            {company?.telefone ? <Text style={styles.companyMeta}>{company.telefone}</Text> : null}
            <Text style={styles.title}>Relatório do contrato</Text>
            <Text style={styles.subtitle}>
              {contract.nome} — {formatDateBR(contract.data)}
            </Text>
          </View>
          {logoBase64 ? <Image style={styles.logo} src={`data:image/png;base64,${logoBase64}`} /> : null}
        </View>

        <View style={styles.body}>
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Obra</Text>
              <Text style={styles.metaValue}>{contract.work.nome}</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Tipo</Text>
              <Text style={styles.metaValue}>{CONTRACT_TYPE_LABELS[contract.tipo]}</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Direção</Text>
              <Text style={styles.metaValue}>{isDespesa ? "Despesa" : "Receita"}</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Contratante</Text>
              <Text style={styles.metaValue}>{contract.contratante}</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Contratado</Text>
              <Text style={styles.metaValue}>{contract.contratado}</Text>
            </View>
          </View>

          <View style={styles.kpiRow}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Valor total</Text>
              <Text style={styles.kpiValue}>
                {valorTotal !== null ? formatCurrencyOrHidden(valorTotal, canSeeValues) : "—"}
              </Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>{isDespesa ? "Pago" : "Recebido"}</Text>
              <Text style={styles.kpiValue}>{formatCurrencyOrHidden(valorPago, canSeeValues)}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Saldo {isDespesa ? "a pagar" : "a receber"}</Text>
              <Text style={styles.kpiValue}>{saldo !== null ? formatCurrencyOrHidden(saldo, canSeeValues) : "—"}</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Progresso</Text>
              <Text style={styles.kpiValue}>{percentual.toFixed(2)}%</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Medições</Text>
          <View style={styles.table}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.th, styles.colNumero]}>Nº</Text>
              <Text style={[styles.th, styles.colData]}>Data</Text>
              <Text style={[styles.th, styles.colDescricao]}>Descrição</Text>
              <Text style={[styles.th, styles.colVencimento]}>Vencimento</Text>
              <Text style={[styles.th, styles.colValor]}>Valor</Text>
              <Text style={[styles.th, styles.colStatus]}>Status</Text>
            </View>
            {measurements.map((m) => (
              <View key={m.id} style={styles.tableRow} wrap={false}>
                <Text style={[styles.td, styles.colNumero]}>#{m.numero}</Text>
                <Text style={[styles.td, styles.colData]}>{formatDateBR(m.data)}</Text>
                <Text style={[styles.td, styles.colDescricao]}>{m.descricao || "—"}</Text>
                <Text style={[styles.td, styles.colVencimento]}>
                  {m.financialTransaction?.dataVencimento ? formatDateBR(m.financialTransaction.dataVencimento) : "—"}
                </Text>
                <Text style={[styles.td, styles.colValor]}>{formatCurrencyOrHidden(Number(m.valor), canSeeValues)}</Text>
                <Text style={[styles.td, styles.colStatus]}>
                  {m.financialTransaction ? TRANSACTION_STATUS_LABELS[m.financialTransaction.status] ?? "—" : "—"}
                </Text>
              </View>
            ))}
          </View>

          {addendums.length > 0 ? (
            <>
              <Text style={[styles.sectionTitle, styles.sectionSpacer]}>Aditivos</Text>
              <View style={styles.table}>
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.th, styles.colAditivoData]}>Data</Text>
                  <Text style={[styles.th, styles.colAditivoDescricao]}>Descrição</Text>
                  <Text style={[styles.th, styles.colAditivoObservacoes]}>Observações</Text>
                  <Text style={[styles.th, styles.colAditivoValor]}>Valor</Text>
                </View>
                {addendums.map((a) => (
                  <View key={a.id} style={styles.tableRow} wrap={false}>
                    <Text style={[styles.td, styles.colAditivoData]}>{formatDateBR(a.data)}</Text>
                    <Text style={[styles.td, styles.colAditivoDescricao]}>{a.descricao || "—"}</Text>
                    <Text style={[styles.td, styles.colAditivoObservacoes]}>{a.observacoes || "—"}</Text>
                    <Text style={[styles.td, styles.colAditivoValor]}>
                      {formatCurrencyOrHidden(Number(a.valor), canSeeValues)}
                    </Text>
                  </View>
                ))}
                <View style={[styles.tableRow, { backgroundColor: "#f5f6f8" }]}>
                  <Text style={[styles.td, styles.colAditivoData, { fontWeight: 700 }]} />
                  <Text style={[styles.td, styles.colAditivoDescricao, { fontWeight: 700 }]}>Total dos aditivos</Text>
                  <Text style={[styles.td, styles.colAditivoObservacoes]} />
                  <Text style={[styles.td, styles.colAditivoValor, { fontWeight: 700 }]}>
                    {formatCurrencyOrHidden(valorAditivos, canSeeValues)}
                  </Text>
                </View>
              </View>

              <View style={styles.totalsBox}>
                <View style={styles.totalsRow}>
                  <Text style={styles.totalsLabel}>Valor original do contrato</Text>
                  <Text style={styles.totalsValue}>
                    {valorBase !== null ? formatCurrencyOrHidden(valorBase, canSeeValues) : "—"}
                  </Text>
                </View>
                <View style={styles.totalsRow}>
                  <Text style={styles.totalsLabel}>Total de aditivos</Text>
                  <Text style={styles.totalsValue}>{formatCurrencyOrHidden(valorAditivos, canSeeValues)}</Text>
                </View>
                <View style={styles.totalsRowFinal}>
                  <Text style={styles.totalsLabelFinal}>Valor total do contrato</Text>
                  <Text style={styles.totalsValueFinal}>
                    {valorTotal !== null ? formatCurrencyOrHidden(valorTotal, canSeeValues) : "—"}
                  </Text>
                </View>
              </View>
            </>
          ) : null}
        </View>

        <Text style={styles.footer} fixed>
          {company?.nome ?? "Empresa de Construção"} — Documento gerado em {formatDateBR(new Date())}
        </Text>
      </Page>
    </Document>
  );
}
