import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, LayersControl } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Filter } from 'lucide-react';
import api from '../services/api';

// ── Fix Leaflet icon bug no Vite ────────────────────────────────────────────
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ── Constantes ───────────────────────────────────────────────────────────────

const TIPO_CORES: Record<string, string> = {
  MOBILIDADE:     '#0D8A72',
  INFRAESTRUTURA: '#0F2B46',
  EDIFICACAO:     '#F28C28',
  PAVIMENTACAO:   '#6B7B8D',
  SANEAMENTO:     '#8B5CF6',
};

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

// ── Ícone customizado por tipo ───────────────────────────────────────────────

function createIcon(tipo: string) {
  const cor = TIPO_CORES[tipo] ?? '#6B7B8D';
  return L.divIcon({
    className: '',
    html: `
      <div style="
        width:32px;height:32px;border-radius:50% 50% 50% 0;
        background:${cor};border:3px solid white;
        transform:rotate(-45deg);
        box-shadow:0 2px 8px rgba(0,0,0,0.35);
      "></div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -34],
  });
}

// ── Tipos ────────────────────────────────────────────────────────────────────

interface ObraMapa {
  id: string;
  titulo: string;
  tipo: string;
  status: string;
  latitude: number;
  longitude: number;
  valor: number | null;
  percentualExecutado: number;
  bairro: string | null;
  endereco: string | null;
}

// ── Formatador ───────────────────────────────────────────────────────────────

function fmtBRL(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

// ── Componente Principal ─────────────────────────────────────────────────────

export default function MapaObras() {
  const navigate = useNavigate();

  const [tiposFiltro, setTiposFiltro] = useState<string[]>([]);
  const [statusFiltro, setStatusFiltro] = useState<string>('');
  const [painelAberto, setPainelAberto] = useState(true);

  const { data: obras = [], isLoading } = useQuery<ObraMapa[]>({
    queryKey: ['obras-mapa'],
    queryFn: async () => {
      const { data } = await api.get('/obras/mapa');
      return data;
    },
  });

  // Aplica filtros localmente (sem re-fetch)
  const obrasFiltradas = obras.filter(o => {
    if (tiposFiltro.length > 0 && !tiposFiltro.includes(o.tipo)) return false;
    if (statusFiltro && o.status !== statusFiltro) return false;
    return true;
  });

  function toggleTipo(tipo: string) {
    setTiposFiltro(prev =>
      prev.includes(tipo) ? prev.filter(t => t !== tipo) : [...prev, tipo]
    );
  }

  // Corrige altura no mobile (100dvh)
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  return (
    <div className="relative" style={{ height: 'calc(100vh - 64px)', marginTop: '-24px', marginLeft: '-24px', marginRight: '-24px', marginBottom: '-24px' }}>

      {/* ── Mapa ── */}
      {!isLoading && (
        <MapContainer
          center={[-5.0892, -42.8019]}
          zoom={13}
          style={{ width: '100%', height: '100%' }}
          zoomControl={true}
        >
          <LayersControl position="topright">
            <LayersControl.BaseLayer checked name="Mapa de Ruas">
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
            </LayersControl.BaseLayer>

            <LayersControl.BaseLayer name="Satélite">
              <TileLayer
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                attribution='&copy; Esri'
              />
            </LayersControl.BaseLayer>

            <LayersControl.BaseLayer name="Topográfico">
              <TileLayer
                url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://opentopomap.org">OpenTopoMap</a>'
              />
            </LayersControl.BaseLayer>
          </LayersControl>

          <MarkerClusterGroup chunkedLoading>
            {obrasFiltradas.map(obra => (
              <Marker
                key={obra.id}
                position={[obra.latitude, obra.longitude]}
                icon={createIcon(obra.tipo)}
              >
                <Popup minWidth={260} maxWidth={300}>
                  <div style={{ fontFamily: 'inherit', padding: '4px 2px' }}>
                    {/* Tipo badge */}
                    <span style={{
                      display: 'inline-block',
                      backgroundColor: TIPO_CORES[obra.tipo] + '20',
                      color: TIPO_CORES[obra.tipo],
                      borderRadius: 4,
                      padding: '2px 8px',
                      fontSize: 11,
                      fontWeight: 700,
                      marginBottom: 6,
                    }}>
                      {TIPO_LABELS[obra.tipo] ?? obra.tipo}
                    </span>

                    {/* Título */}
                    <p style={{ fontWeight: 800, fontSize: 14, color: '#0F2B46', margin: '0 0 4px' }}>
                      {obra.titulo}
                    </p>

                    {/* Status */}
                    <p style={{ fontSize: 12, color: '#6B7B8D', margin: '0 0 8px' }}>
                      {STATUS_LABELS[obra.status] ?? obra.status}
                      {obra.bairro && ` · ${obra.bairro}`}
                    </p>

                    {/* Valor */}
                    {obra.valor && (
                      <p style={{ fontSize: 13, fontWeight: 700, color: '#0D8A72', margin: '0 0 8px' }}>
                        {fmtBRL(Number(obra.valor))}
                      </p>
                    )}

                    {/* Barra de progresso */}
                    <div style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#6B7B8D', marginBottom: 3 }}>
                        <span>Execução</span>
                        <span style={{ fontWeight: 700, color: '#0F2B46' }}>{obra.percentualExecutado}%</span>
                      </div>
                      <div style={{ background: '#E5E7EB', borderRadius: 4, height: 6 }}>
                        <div style={{
                          width: `${obra.percentualExecutado}%`,
                          background: '#0D8A72',
                          borderRadius: 4,
                          height: 6,
                          transition: 'width 0.4s ease',
                        }} />
                      </div>
                    </div>

                    {/* Link */}
                    <button
                      onClick={() => navigate(`/obras/${obra.id}`)}
                      style={{
                        width: '100%',
                        padding: '7px 0',
                        background: '#0F2B46',
                        color: 'white',
                        border: 'none',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Ver detalhes →
                    </button>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MarkerClusterGroup>
        </MapContainer>
      )}

      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
          <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: '#0F2B46', borderTopColor: 'transparent' }} />
        </div>
      )}

      {/* ── Painel de Filtros flutuante ── */}
      <div style={{
        position: 'absolute',
        top: 16,
        left: 16,
        zIndex: 1000,
        background: 'white',
        borderRadius: 12,
        boxShadow: '0 4px 20px rgba(0,0,0,0.18)',
        minWidth: 220,
        overflow: 'hidden',
      }}>
        {/* Header do painel */}
        <button
          onClick={() => setPainelAberto(v => !v)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 14px',
            background: '#0F2B46',
            color: 'white',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          <Filter size={14} />
          Filtros
          <span style={{ marginLeft: 'auto' }}>
            {painelAberto ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </span>
        </button>

        {painelAberto && (
          <div style={{ padding: '12px 14px' }}>
            {/* Filtro por tipo */}
            <p style={{ fontSize: 11, fontWeight: 700, color: '#6B7B8D', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
              Tipo de Obra
            </p>
            {Object.entries(TIPO_LABELS).map(([k, v]) => (
              <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={tiposFiltro.includes(k)}
                  onChange={() => toggleTipo(k)}
                  style={{ accentColor: TIPO_CORES[k] }}
                />
                <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: TIPO_CORES[k], display: 'inline-block' }} />
                  {v}
                </span>
              </label>
            ))}

            {/* Divider */}
            <div style={{ borderTop: '1px solid #F0F4F7', margin: '10px 0' }} />

            {/* Filtro por status */}
            <p style={{ fontSize: 11, fontWeight: 700, color: '#6B7B8D', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
              Status
            </p>
            <select
              value={statusFiltro}
              onChange={e => setStatusFiltro(e.target.value)}
              style={{ width: '100%', fontSize: 12, padding: '6px 8px', borderRadius: 6, border: '1px solid #E5E7EB', outline: 'none' }}
            >
              <option value="">Todos</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>

            {/* Limpar */}
            {(tiposFiltro.length > 0 || statusFiltro) && (
              <button
                onClick={() => { setTiposFiltro([]); setStatusFiltro(''); }}
                style={{
                  marginTop: 10,
                  width: '100%',
                  padding: '6px 0',
                  background: '#FEF2F2',
                  color: '#E05C5C',
                  border: '1px solid #FECACA',
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Limpar filtros
              </button>
            )}

            {/* Legenda de contagem */}
            <p style={{ fontSize: 11, color: '#6B7B8D', marginTop: 10, textAlign: 'center' }}>
              {obrasFiltradas.length} de {obras.length} obras
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
