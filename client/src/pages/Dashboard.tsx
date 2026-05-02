import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend,
} from 'recharts';
import { Building2, DollarSign, TrendingUp, AlertTriangle, Filter, X } from 'lucide-react';
import api from '../services/api';

// ── Constantes ──────────────────────────────────────────────────────────────

const NAVY   = '#0F2B46';
const TEAL   = '#0D8A72';
const ORANGE = '#F28C28';
const GRAY   = '#6B7B8D';

const TIPO_LABELS: Record<string, string> = {
  MOBILIDADE: 'Mobilidade',
  INFRAESTRUTURA: 'Infraestrutura',
  EDIFICACAO: 'Edificação',
  PAVIMENTACAO: 'Pavimentação',
  SANEAMENTO: 'Saneamento',
};

const STATUS_LABELS: Record<string, string> = {
  PLANEJADA: 'Planejada',
  EM_LICITACAO: 'Em Licitação',
  EM_ANDAMENTO: 'Em Andamento',
  PARALISADA: 'Paralisada',
  CONCLUIDA: 'Concluída',
  CANCELADA: 'Cancelada',
};

const PRIORIDADE_LABELS: Record<string, string> = {
  BAIXA: 'Baixa',
  MEDIA: 'Média',
  ALTA: 'Alta',
  CRITICA: 'Crítica',
};

const PIE_COLORS = [TEAL, NAVY, ORANGE, GRAY, '#E05C5C', '#8B5CF6'];

// ── Tipos ────────────────────────────────────────────────────────────────────

interface DashboardData {
  totalObras: number;
  obrasAtivas: number;
  totalObrasPorTipo: Record<string, number>;
  totalObrasPorStatus: Record<string, number>;
  valorTotalInvestido: number;
  taxaExecucaoMedia: number;
  totalManutencoes: number;
  manutencoesPendentes: number;
  manutencoesUrgentes: number;
  manutencoesPorPrioridade: Record<string, number>;
  totalProjetos: number;
  projetosPorFase: Record<string, number>;
  evolucaoMensal: { mes: string; obras: number }[];
}

interface Filters {
  tipo: string;
  status: string;
  dataInicio: string;
  dataFim: string;
}

// ── Componentes auxiliares ───────────────────────────────────────────────────

function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
  delay,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  color: string;
  delay: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      className="bg-white rounded-xl shadow-sm p-6 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-widest" style={{ color: GRAY }}>
          {label}
        </span>
        <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: color + '18' }}>
          <Icon size={18} style={{ color }} />
        </div>
      </div>
      <p className="font-black leading-none" style={{ fontSize: 44, color }}>
        {value}
      </p>
      {sub && <p className="text-xs" style={{ color: GRAY }}>{sub}</p>}
    </motion.div>
  );
}

function ChartCard({ title, children, delay }: { title: string; children: React.ReactNode; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay }}
      className="bg-white rounded-xl shadow-sm p-6"
    >
      <h3 className="text-sm font-bold uppercase tracking-wider mb-4" style={{ color: NAVY }}>
        {title}
      </h3>
      {children}
    </motion.div>
  );
}

// ── Formatadores ─────────────────────────────────────────────────────────────

function fmtBRL(v: number) {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(0)}K`;
  return `R$ ${v.toFixed(0)}`;
}

// ── Dashboard ────────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [filters, setFilters] = useState<Filters>({ tipo: '', status: '', dataInicio: '', dataFim: '' });
  const [showFilters, setShowFilters] = useState(false);

  const queryKey = ['stats', filters];
  const { data, isLoading, isError } = useQuery<DashboardData>({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.tipo) params.set('tipo', filters.tipo);
      if (filters.status) params.set('status', filters.status);
      if (filters.dataInicio) params.set('dataInicio', filters.dataInicio);
      if (filters.dataFim) params.set('dataFim', filters.dataFim);
      const { data } = await api.get(`/stats/dashboard?${params.toString()}`);
      return data;
    },
  });

  function clearFilters() {
    setFilters({ tipo: '', status: '', dataInicio: '', dataFim: '' });
  }

  const hasFilters = Object.values(filters).some(Boolean);

  if (isError) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-red-500 text-sm">Erro ao carregar dados. Verifique se o servidor está rodando.</p>
      </div>
    );
  }

  // Prepara dados para os gráficos
  const barTipo = data
    ? Object.entries(data.totalObrasPorTipo).map(([k, v]) => ({ name: TIPO_LABELS[k] ?? k, obras: v }))
    : [];

  const pieStatus = data
    ? Object.entries(data.totalObrasPorStatus).map(([k, v]) => ({ name: STATUS_LABELS[k] ?? k, value: v }))
    : [];

  const barPrioridade = data
    ? Object.entries(data.manutencoesPorPrioridade).map(([k, v]) => ({ name: PRIORIDADE_LABELS[k] ?? k, qtd: v }))
    : [];

  return (
    <div style={{ backgroundColor: '#F0F4F7', minHeight: '100%' }} className="-m-6 p-6">

      {/* ── Cabeçalho ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-black" style={{ color: NAVY }}>Dashboard</h1>
          <p className="text-sm mt-0.5" style={{ color: GRAY }}>Visão consolidada das obras, manutenções e projetos de Teresina.</p>
        </div>
        <button
          onClick={() => setShowFilters(v => !v)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors"
          style={{
            backgroundColor: showFilters ? NAVY : 'white',
            color: showFilters ? 'white' : NAVY,
            border: `1.5px solid ${NAVY}`,
          }}
        >
          <Filter size={15} />
          Filtros
          {hasFilters && (
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ORANGE }} />
          )}
        </button>
      </div>

      {/* ── Barra de Filtros ── */}
      {showFilters && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-xl shadow-sm p-4 mb-6 flex flex-wrap gap-3 items-end"
        >
          <div className="flex flex-col gap-1 min-w-[160px]">
            <label className="text-xs font-semibold" style={{ color: GRAY }}>Tipo de Obra</label>
            <select
              value={filters.tipo}
              onChange={e => setFilters(f => ({ ...f, tipo: e.target.value }))}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none"
            >
              <option value="">Todos</option>
              {Object.entries(TIPO_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>

          <div className="flex flex-col gap-1 min-w-[160px]">
            <label className="text-xs font-semibold" style={{ color: GRAY }}>Status</label>
            <select
              value={filters.status}
              onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none"
            >
              <option value="">Todos</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>

          <div className="flex flex-col gap-1 min-w-[140px]">
            <label className="text-xs font-semibold" style={{ color: GRAY }}>Data Início</label>
            <input
              type="date"
              value={filters.dataInicio}
              onChange={e => setFilters(f => ({ ...f, dataInicio: e.target.value }))}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-[140px]">
            <label className="text-xs font-semibold" style={{ color: GRAY }}>Data Fim</label>
            <input
              type="date"
              value={filters.dataFim}
              onChange={e => setFilters(f => ({ ...f, dataFim: e.target.value }))}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none"
            />
          </div>

          {hasFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-red-50"
              style={{ color: '#E05C5C', border: '1.5px solid #E05C5C' }}
            >
              <X size={14} />
              Limpar
            </button>
          )}
        </motion.div>
      )}

      {/* ── KPI Cards ── */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-xl shadow-sm p-6 h-32 animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <KpiCard
            icon={Building2}
            label="Obras Ativas"
            value={String(data.obrasAtivas)}
            sub={`${data.totalObras} obras no total`}
            color={NAVY}
            delay={0}
          />
          <KpiCard
            icon={DollarSign}
            label="Valor Total Investido"
            value={fmtBRL(data.valorTotalInvestido)}
            sub="Soma de todas as obras"
            color={TEAL}
            delay={0.08}
          />
          <KpiCard
            icon={TrendingUp}
            label="Execução Média"
            value={`${data.taxaExecucaoMedia}%`}
            sub="Percentual médio de conclusão"
            color={ORANGE}
            delay={0.16}
          />
          <KpiCard
            icon={AlertTriangle}
            label="Manutenções Urgentes"
            value={String(data.manutencoesUrgentes)}
            sub={`${data.manutencoesPendentes} pendentes no total`}
            color={data.manutencoesUrgentes > 0 ? '#E05C5C' : TEAL}
            delay={0.24}
          />
        </div>
      ) : null}

      {/* ── Gráficos ── */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Barras — Obras por Tipo */}
          <ChartCard title="Obras por Tipo" delay={0.3}>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barTipo} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0F4F7" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: GRAY }} />
                <YAxis tick={{ fontSize: 11, fill: GRAY }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.12)' }}
                  labelStyle={{ fontWeight: 700, color: NAVY }}
                />
                <Bar dataKey="obras" fill={TEAL} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Pizza — Obras por Status */}
          <ChartCard title="Obras por Status" delay={0.36}>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={pieStatus}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {pieStatus.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.12)' }}
                />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  formatter={(value) => <span style={{ fontSize: 11, color: GRAY }}>{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Linha — Evolução Mensal */}
          <ChartCard title="Obras Iniciadas — Últimos 12 meses" delay={0.42}>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={data.evolucaoMensal} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F0F4F7" />
                <XAxis dataKey="mes" tick={{ fontSize: 10, fill: GRAY }} />
                <YAxis tick={{ fontSize: 11, fill: GRAY }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.12)' }}
                  labelStyle={{ fontWeight: 700, color: NAVY }}
                />
                <Line
                  type="monotone"
                  dataKey="obras"
                  stroke={ORANGE}
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: ORANGE, strokeWidth: 0 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* Barras Horizontais — Manutenções por Prioridade */}
          <ChartCard title="Manutenções por Prioridade" delay={0.48}>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={barPrioridade}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F0F4F7" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: GRAY }} allowDecimals={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: GRAY }} width={60} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.12)' }}
                  labelStyle={{ fontWeight: 700, color: NAVY }}
                />
                <Bar dataKey="qtd" radius={[0, 6, 6, 0]}>
                  {barPrioridade.map((entry, index) => {
                    const colors: Record<string, string> = { Baixa: TEAL, Média: ORANGE, Alta: '#E05C5C', Crítica: '#B91C1C' };
                    return <Cell key={index} fill={colors[entry.name] ?? GRAY} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

        </div>
      )}
    </div>
  );
}
