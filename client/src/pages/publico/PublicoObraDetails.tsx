import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowLeft, Building2, Calendar, MapPin, LogIn } from 'lucide-react';
import publicApi from '../../services/publicApi';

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

export default function PublicoObraDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: obra, isLoading } = useQuery({
    queryKey: ['publico-obra', id],
    queryFn: async () => (await publicApi.get(`/obras/${id}`)).data,
    enabled: Boolean(id),
  });

  const fmtData = (d: string | null) => d ? new Date(d).toLocaleDateString('pt-BR') : '—';

  return (
    <div className="min-h-screen" style={{ background: '#F0F4F7' }}>
      <header style={{ background: '#0F2B46' }} className="text-white">
        <div className="max-w-4xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-3">
          <Link to="/publico" className="flex items-center gap-3 hover:opacity-80">
            <Building2 size={28} style={{ color: '#F28C28' }} />
            <div>
              <div className="text-lg font-bold leading-tight">TheObras</div>
              <div className="text-xs text-white/70">SDU Sul — Prefeitura de Teresina</div>
            </div>
          </Link>
          <Link to="/login" className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm">
            <LogIn size={16} /> Área Restrita
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        <button onClick={() => navigate('/publico')}
          className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 mb-4">
          <ArrowLeft size={16} /> Voltar
        </button>

        {isLoading ? (
          <div className="text-center py-10 text-gray-400">Carregando...</div>
        ) : !obra ? (
          <div className="text-center py-10 text-gray-400">Obra não encontrada.</div>
        ) : (
          <>
            <div className="bg-white rounded-xl shadow-sm p-6 mb-4">
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="px-2 py-1 rounded text-xs font-medium bg-teal-50 text-teal-700">
                  {TIPO_LABELS[obra.tipo] ?? obra.tipo}
                </span>
                <span className="px-2 py-1 rounded text-xs font-medium bg-emerald-50 text-emerald-700">
                  {STATUS_LABELS[obra.status] ?? obra.status}
                </span>
              </div>
              <h1 className="text-2xl font-bold mb-3" style={{ color: '#0F2B46' }}>{obra.titulo}</h1>
              {obra.descricao && <p className="text-gray-700 mb-4">{obra.descricao}</p>}

              <div className="mb-2 text-sm text-gray-600">Progresso da obra</div>
              <div className="flex items-center gap-3 mb-5">
                <div className="flex-1 h-3 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${obra.percentualExecutado}%`, background: '#0D8A72' }} />
                </div>
                <span className="text-sm font-semibold text-gray-700">{Math.round(obra.percentualExecutado)}%</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm pt-4 border-t border-gray-100">
                <div className="flex items-start gap-3">
                  <MapPin size={18} className="text-gray-400 mt-0.5" />
                  <div>
                    <div className="text-gray-500 text-xs">Local</div>
                    <div className="font-medium text-gray-800">
                      {[obra.endereco, obra.bairro].filter(Boolean).join(' — ') || '—'}
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Calendar size={18} className="text-gray-400 mt-0.5" />
                  <div>
                    <div className="text-gray-500 text-xs">Início / Previsão</div>
                    <div className="font-medium text-gray-800">{fmtData(obra.dataInicio)} → {fmtData(obra.previsaoFim)}</div>
                  </div>
                </div>
              </div>
            </div>

            {obra.latitude && obra.longitude && (
              <div className="bg-white rounded-xl shadow-sm overflow-hidden" style={{ height: 360 }}>
                <MapContainer center={[obra.latitude, obra.longitude]} zoom={15} style={{ height: '100%', width: '100%' }}>
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <Marker position={[obra.latitude, obra.longitude]} />
                </MapContainer>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
