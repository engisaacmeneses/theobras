import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowLeft, Pencil, MapPin, Calendar, DollarSign, FileText, User, Building2, Leaf, Paperclip, Sheet } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import DiarioTimeline from '../../components/diario/DiarioTimeline';
import MedicoesTab from '../../components/obras/MedicoesTab';
import AnexosSection from '../../components/obras/AnexosSection';
import PlanilhaTab from '../../components/obras/PlanilhaTab';

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const TIPO_LABELS: Record<string, string> = {
  MOBILIDADE: 'Mobilidade', INFRAESTRUTURA: 'Infraestrutura',
  EDIFICACAO: 'Edificação', PAVIMENTACAO: 'Pavimentação', SANEAMENTO: 'Saneamento',
};
const STATUS_LABELS: Record<string, string> = {
  PLANEJADA: 'Planejada', EM_LICITACAO: 'Em Licitação', EM_ANDAMENTO: 'Em Andamento',
  PARALISADA: 'Paralisada', CONCLUIDA: 'Concluída', CANCELADA: 'Cancelada',
};
const TIPO_LICITACAO_LABELS: Record<string, string> = {
  CONCORRENCIA: 'Concorrência', TOMADA_PRECOS: 'Tomada de Preços', CONVITE: 'Convite',
  PREGAO_ELETRONICO: 'Pregão Eletrônico', PREGAO_PRESENCIAL: 'Pregão Presencial',
  DISPENSA: 'Dispensa', INEXIGIBILIDADE: 'Inexigibilidade', RDC: 'RDC', CREDENCIAMENTO: 'Credenciamento',
};
const STATUS_CONTRATO_LABELS: Record<string, string> = {
  PROPOSTA: 'Proposta', ASSINADO: 'Assinado', EM_EXECUCAO: 'Em Execução',
  SUSPENSO: 'Suspenso', RESCINDIDO: 'Rescindido', CONCLUIDO: 'Concluído',
};

type TabKey = 'info' | 'licitacao' | 'contrato' | 'financeiro' | 'planilha' | 'medicoes' | 'diario';

export default function ObraDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [tab, setTab] = useState<TabKey>('info');

  const podeEditar = user?.role === 'ADMIN' || user?.role === 'GESTOR' || user?.role === 'FISCAL';

  const { data: obra, isLoading } = useQuery({
    queryKey: ['obra', id],
    queryFn: async () => (await api.get(`/obras/${id}`)).data,
    enabled: Boolean(id),
  });

  if (isLoading) return <div className="text-center py-10 text-gray-400">Carregando...</div>;
  if (!obra) return <div className="text-center py-10 text-gray-400">Obra não encontrada.</div>;

  function fmtMoeda(v: number | string | null | undefined) {
    if (v == null) return '—';
    const n = typeof v === 'string' ? parseFloat(v) : v;
    if (isNaN(n)) return '—';
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function fmtData(d: string | null | undefined) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('pt-BR');
  }

  const totalMedido = Number(obra._calculados?.totalMedido ?? 0);
  const valorAtualizado = Number(obra.valorContratado ?? 0) + Number(obra.valorAditivo ?? 0) - Number(obra.valorSupressao ?? 0);
  const percExec = valorAtualizado > 0 ? (totalMedido / valorAtualizado) * 100 : Number(obra.percentualExecutado ?? 0);

  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'info', label: 'Informações', icon: <Building2 size={14} /> },
    { key: 'licitacao', label: 'Licitação', icon: <FileText size={14} /> },
    { key: 'contrato', label: 'Contrato', icon: <Building2 size={14} /> },
    { key: 'financeiro', label: 'Financeiro', icon: <DollarSign size={14} /> },
    { key: 'planilha', label: 'Planilha Vencedora', icon: <Sheet size={14} /> },
    { key: 'medicoes', label: 'Medições', icon: <DollarSign size={14} /> },
    { key: 'diario', label: 'Diário de Obras', icon: <FileText size={14} /> },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/obras')} className="p-2 hover:bg-gray-100 rounded-lg">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-2xl font-bold" style={{ color: '#0F2B46' }}>{obra.titulo}</h1>
        </div>
        {podeEditar && (
          <button onClick={() => navigate(`/obras/${obra.id}/editar`)}
            className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm"
            style={{ background: '#0D8A72' }}>
            <Pencil size={16} /> Editar
          </button>
        )}
      </div>

      <div className="flex gap-1 border-b border-gray-200 mb-4 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 whitespace-nowrap inline-flex items-center gap-1 ${tab === t.key ? 'border-teal-600 text-teal-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* ── Informações ────────────────────────────────────────────────── */}
      {tab === 'info' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-xl shadow-sm p-6">
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="px-2 py-1 rounded text-xs font-medium bg-teal-50 text-teal-700">
                  {TIPO_LABELS[obra.tipo] ?? obra.tipo}
                </span>
                <span className="px-2 py-1 rounded text-xs font-medium bg-emerald-50 text-emerald-700">
                  {STATUS_LABELS[obra.status] ?? obra.status}
                </span>
              </div>
              {obra.descricao && <p className="text-gray-700 mb-4">{obra.descricao}</p>}

              <div className="mb-2 text-sm text-gray-600">Progresso</div>
              <div className="flex items-center gap-3">
                <div className="flex-1 h-3 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, percExec)}%`, background: '#0D8A72' }} />
                </div>
                <span className="text-sm font-semibold text-gray-700">{percExec.toFixed(1)}%</span>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="flex items-start gap-3">
                <DollarSign size={18} className="text-gray-400 mt-0.5" />
                <div>
                  <div className="text-gray-500 text-xs">Valor Contratado</div>
                  <div className="font-medium text-gray-800">{fmtMoeda(obra.valorContratado ?? obra.valor)}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar size={18} className="text-gray-400 mt-0.5" />
                <div>
                  <div className="text-gray-500 text-xs">Início / Previsão</div>
                  <div className="font-medium text-gray-800">{fmtData(obra.dataInicio)} → {fmtData(obra.previsaoFim)}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin size={18} className="text-gray-400 mt-0.5" />
                <div>
                  <div className="text-gray-500 text-xs">Endereço</div>
                  <div className="font-medium text-gray-800">{obra.endereco ?? '—'}{obra.bairro ? ` — ${obra.bairro}` : ''}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <User size={18} className="text-gray-400 mt-0.5" />
                <div>
                  <div className="text-gray-500 text-xs">Responsável</div>
                  <div className="font-medium text-gray-800">{obra.responsavel?.name ?? '—'}</div>
                </div>
              </div>
            </div>

            {obra.observacoes && (
              <div className="bg-white rounded-xl shadow-sm p-6">
                <div className="text-gray-500 text-xs mb-1">Observações</div>
                <p className="text-gray-700 text-sm whitespace-pre-wrap">{obra.observacoes}</p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm overflow-hidden h-80 lg:h-auto">
            {obra.latitude && obra.longitude ? (
              <MapContainer center={[obra.latitude, obra.longitude]} zoom={15} style={{ height: '100%', width: '100%', minHeight: 320 }}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <Marker position={[obra.latitude, obra.longitude]} />
              </MapContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-400 text-sm p-6 text-center">
                Localização não cadastrada.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Licitação ──────────────────────────────────────────────────── */}
      {tab === 'licitacao' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl shadow-sm p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <Info label="Nº Processo SEI" value={obra.processoSei} />
            <Info label="Tipo de Licitação" value={TIPO_LICITACAO_LABELS[obra.tipoLicitacao] ?? obra.tipoLicitacao} />
            <Info label="Data Base" value={fmtData(obra.dataBaseLicitacao)} />
            <Info label="Homologação" value={fmtData(obra.dataHomologacao)} />
            <Info label="Observações" value={obra.modalidadeObservacoes} className="md:col-span-2" />
          </div>
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Três Primeiras Colocadas</h3>
            <div className="space-y-2 text-sm">
              {[['1ª', obra.primeiraColocada, obra.valorPrimeiraColocada],
                ['2ª', obra.segundaColocada, obra.valorSegundaColocada],
                ['3ª', obra.terceiraColocada, obra.valorTerceiraColocada]
              ].map(([lbl, nome, valor], i) => (
                <div key={i} className="flex items-center justify-between gap-3 px-3 py-2 bg-gray-50 rounded">
                  <span className="font-medium text-gray-700 w-8">{lbl}</span>
                  <span className="flex-1 text-gray-800">{nome ?? '—'}</span>
                  <span className="text-gray-700">{fmtMoeda(valor as number | null)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2"><Paperclip size={16} /> Anexos</h3>
            <AnexosSection obraId={obra.id} categoria="LICITACAO" />
          </div>
        </div>
      )}

      {/* ── Contrato ──────────────────────────────────────────────────── */}
      {tab === 'contrato' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl shadow-sm p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <Info label="Nº do Contrato" value={obra.numeroContrato} />
            <Info label="Categoria" value={obra.categoriaContrato?.replace(/_/g, ' ')} />
            <Info label="Status" value={STATUS_CONTRATO_LABELS[obra.statusContrato] ?? obra.statusContrato} />
            <Info label="Objeto" value={obra.objetoContrato} className="md:col-span-3" />
            <Info label="Assinatura" value={fmtData(obra.dataAssinatura)} />
            <Info label="Vigência" value={fmtData(obra.vigenciaContrato)} />
            <Info label="Fiscal" value={obra.fiscalContrato} />
            <Info label="Gestor" value={obra.gestorContrato} />
          </div>

          {obra.licencaAmbiental && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm">
              <div className="font-semibold text-amber-900 mb-2 flex items-center gap-2"><Leaf size={16} /> Licença Ambiental</div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Info label="Nº" value={obra.numeroLicencaAmbiental} />
                <Info label="Validade" value={fmtData(obra.validadeLicencaAmb)} />
                <Info label="Órgão" value={obra.orgaoLicenciadorAmb} />
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Aditivos / Reajustes / Reequilíbrios</h3>
            {(obra.aditivos ?? []).length === 0 ? (
              <p className="text-sm text-gray-400 italic">Nenhum registro.</p>
            ) : (
              <div className="space-y-2">
                {obra.aditivos.map((a: { id: string; tipo: string; numero: string | null; data: string; valor: number | string | null; prazoDias: number | null; justificativa: string | null }) => (
                  <div key={a.id} className="flex flex-wrap items-center gap-3 px-3 py-2 border border-gray-200 rounded text-sm">
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-indigo-50 text-indigo-700">{a.tipo.replace(/_/g, ' ')}</span>
                    {a.numero && <span className="font-medium text-gray-800">{a.numero}</span>}
                    <span className="text-gray-500">{fmtData(a.data)}</span>
                    {a.valor != null && <span className="text-gray-700">{fmtMoeda(a.valor)}</span>}
                    {a.prazoDias != null && <span className="text-gray-700">+{a.prazoDias} dias</span>}
                    {a.justificativa && <span className="text-gray-500 italic w-full">{a.justificativa}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2"><Paperclip size={16} /> Anexos do Contrato</h3>
            <AnexosSection obraId={obra.id} categoria="CONTRATO" />
          </div>
        </div>
      )}

      {/* ── Financeiro ────────────────────────────────────────────────── */}
      {tab === 'financeiro' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KPI label="Contratado" value={fmtMoeda(obra.valorContratado)} />
            <KPI label="Aditivo" value={fmtMoeda(obra.valorAditivo)} />
            <KPI label="Supressão" value={fmtMoeda(obra.valorSupressao)} />
            <KPI label="Atualizado" value={fmtMoeda(valorAtualizado)} highlight />
            <KPI label="Empenhado" value={fmtMoeda(obra.valorEmpenhado)} />
            <KPI label="Total Medido" value={fmtMoeda(totalMedido)} />
            <KPI label="Contrapartida" value={fmtMoeda(obra.valorContrapartida)} />
            <KPI label="% Execução" value={`${percExec.toFixed(2)}%`} highlight />
          </div>
          <div className="bg-white rounded-xl shadow-sm p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <Info label="Fonte de Recursos — Código" value={obra.fonteRecursosCodigo} />
            <Info label="Fonte de Recursos — Descrição" value={obra.fonteRecursosDescricao} />
            <Info label="Contrapartida — Fonte" value={obra.fonteContrapartida} />
          </div>
        </div>
      )}

      {/* ── Medições ──────────────────────────────────────────────────── */}
      {tab === 'planilha' && <PlanilhaTab obraId={obra.id} />}

      {tab === 'medicoes' && <MedicoesTab obraId={obra.id} />}

      {/* ── Diário ────────────────────────────────────────────────────── */}
      {tab === 'diario' && <DiarioTimeline obraId={obra.id} />}
    </div>
  );
}

function Info({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="font-medium text-gray-800">{value || '—'}</div>
    </div>
  );
}

function KPI({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl shadow-sm p-4 ${highlight ? 'bg-emerald-50 border border-emerald-200' : 'bg-white'}`}>
      <div className="text-xs text-gray-500">{label}</div>
      <div className={`text-lg font-bold mt-1 ${highlight ? 'text-emerald-700' : 'text-gray-800'}`}>{value}</div>
    </div>
  );
}
