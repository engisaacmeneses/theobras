import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Building2, MapPin, Phone, ArrowRight, LogIn } from 'lucide-react';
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
const STATUS_COR: Record<string, string> = {
  PLANEJADA: 'bg-gray-100 text-gray-700',
  EM_LICITACAO: 'bg-blue-100 text-blue-700',
  EM_ANDAMENTO: 'bg-emerald-100 text-emerald-700',
  PARALISADA: 'bg-yellow-100 text-yellow-800',
  CONCLUIDA: 'bg-teal-100 text-teal-800',
  CANCELADA: 'bg-red-100 text-red-700',
};

type ObraPublica = {
  id: string; titulo: string; tipo: string; status: string;
  endereco: string | null; bairro: string | null;
  latitude: number | null; longitude: number | null;
  percentualExecutado: number;
};

export default function PublicoHome() {
  const { data: stats } = useQuery({
    queryKey: ['publico-stats'],
    queryFn: async () => (await publicApi.get('/stats')).data as {
      totalObras: number;
      obrasPorTipo: Record<string, number>;
      obrasPorStatus: Record<string, number>;
    },
  });

  const { data: obras = [], isLoading } = useQuery({
    queryKey: ['publico-obras'],
    queryFn: async () => (await publicApi.get('/obras')).data as ObraPublica[],
  });

  const obrasGeo = obras.filter(o => o.latitude && o.longitude);

  return (
    <div className="min-h-screen" style={{ background: '#F0F4F7' }}>
      {/* Header institucional */}
      <header style={{ background: '#0F2B46' }} className="text-white">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Building2 size={28} style={{ color: '#F28C28' }} />
            <div>
              <h1 className="text-xl font-bold leading-tight">TheObras — Acompanhamento de Obras</h1>
              <p className="text-xs text-white/70">SDU Sul — Prefeitura Municipal de Teresina</p>
            </div>
          </div>
          <Link to="/login"
            className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-lg text-sm">
            <LogIn size={16} /> Área Restrita
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* KPIs */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Total de Obras</div>
            <div className="text-4xl font-bold" style={{ color: '#0F2B46' }}>{stats?.totalObras ?? '—'}</div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Em Andamento</div>
            <div className="text-4xl font-bold" style={{ color: '#0D8A72' }}>{stats?.obrasPorStatus?.EM_ANDAMENTO ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Concluídas</div>
            <div className="text-4xl font-bold" style={{ color: '#0F2B46' }}>{stats?.obrasPorStatus?.CONCLUIDA ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Planejadas</div>
            <div className="text-4xl font-bold" style={{ color: '#F28C28' }}>{stats?.obrasPorStatus?.PLANEJADA ?? 0}</div>
          </div>
        </section>

        {/* Mapa */}
        <section className="bg-white rounded-xl shadow-sm overflow-hidden mb-8">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
            <MapPin size={18} style={{ color: '#0D8A72' }} />
            <h2 className="font-semibold text-gray-800">Localização das Obras</h2>
          </div>
          <div style={{ height: 380 }}>
            <MapContainer center={[-5.0892, -42.8019]} zoom={12} style={{ height: '100%', width: '100%' }}>
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {obrasGeo.map(o => (
                <Marker key={o.id} position={[o.latitude!, o.longitude!]}>
                  <Popup>
                    <div className="text-sm">
                      <div className="font-semibold mb-1">{o.titulo}</div>
                      <div className="text-gray-600 text-xs mb-1">{TIPO_LABELS[o.tipo] ?? o.tipo}</div>
                      <div className="text-xs mb-2">Progresso: {Math.round(o.percentualExecutado)}%</div>
                      <Link to={`/publico/obras/${o.id}`} className="text-teal-700 text-xs hover:underline">
                        Ver detalhes →
                      </Link>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </section>

        {/* Lista de obras */}
        <section>
          <h2 className="font-semibold text-gray-800 mb-4">Obras Cadastradas</h2>
          {isLoading ? (
            <div className="text-center py-10 text-gray-400">Carregando...</div>
          ) : obras.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm p-10 text-center text-gray-400">
              Nenhuma obra cadastrada.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {obras.map(o => (
                <div key={o.id} className="bg-white rounded-xl shadow-sm p-5 flex flex-col">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span className="px-2 py-1 rounded text-xs font-medium bg-teal-50 text-teal-700">
                      {TIPO_LABELS[o.tipo] ?? o.tipo}
                    </span>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_COR[o.status] ?? ''}`}>
                      {STATUS_LABELS[o.status] ?? o.status}
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-1">{o.titulo}</h3>
                  {(o.endereco || o.bairro) && (
                    <p className="text-xs text-gray-500 mb-3 flex items-start gap-1">
                      <MapPin size={12} className="mt-0.5 shrink-0" />
                      {[o.endereco, o.bairro].filter(Boolean).join(' — ')}
                    </p>
                  )}
                  <div className="mt-auto">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${o.percentualExecutado}%`, background: '#0D8A72' }} />
                      </div>
                      <span className="text-xs text-gray-600 w-10 text-right">{Math.round(o.percentualExecutado)}%</span>
                    </div>
                    <Link to={`/publico/obras/${o.id}`}
                      className="inline-flex items-center gap-1 text-sm font-medium"
                      style={{ color: '#0D8A72' }}>
                      Ver detalhes <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer style={{ background: '#0F2B46' }} className="text-white/80 text-sm mt-12">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="font-semibold text-white">Prefeitura Municipal de Teresina — SDU Sul</div>
          <div className="text-xs text-white/60 mt-1 flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1"><MapPin size={12} /> Teresina — Piauí</span>
            <span className="flex items-center gap-1"><Phone size={12} /> (86) 3215-7777</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
