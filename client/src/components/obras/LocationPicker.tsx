import { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Search, Loader2, MapPin, X } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

type Props = {
  latitude: string;
  longitude: string;
  onChange: (lat: string, lng: string) => void;
};

function ClickHandler({ onPick }: { onPick: (la: number, ln: number) => void }) {
  useMapEvents({ click(e) { onPick(e.latlng.lat, e.latlng.lng); } });
  return null;
}

function PanTo({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], 16); }, [lat, lng, map]);
  return null;
}

type SearchHit = { display_name: string; lat: string; lon: string };

export default function LocationPicker({ latitude, longitude, onChange }: Props) {
  const toast = useToast();
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState<SearchHit[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const lat = latitude ? Number(latitude) : -5.0892;
  const lng = longitude ? Number(longitude) : -42.8019;
  const temPin = Boolean(latitude && longitude);

  function update(la: number, ln: number) {
    onChange(la.toFixed(6), ln.toFixed(6));
  }

  // ── Busca via Nominatim (OpenStreetMap) com debounce ───────────────────────
  function onBuscaChange(v: string) {
    setBusca(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!v.trim()) { setResultados([]); return; }
    debounceRef.current = setTimeout(async () => {
      setBuscando(true);
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=${encodeURIComponent(v + ', Teresina, Piauí')}`;
        const res = await fetch(url, { headers: { 'Accept-Language': 'pt-BR' } });
        const data = (await res.json()) as SearchHit[];
        setResultados(data);
      } catch {
        toast.error('Erro ao buscar endereço.');
      } finally {
        setBuscando(false);
      }
    }, 500);
  }

  function escolher(hit: SearchHit) {
    update(Number(hit.lat), Number(hit.lon));
    setResultados([]);
    setBusca(hit.display_name);
  }

  // ── GPS do dispositivo ─────────────────────────────────────────────────────
  function pegarGps() {
    if (!navigator.geolocation) { toast.error('Geolocalização não suportada neste navegador.'); return; }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        update(pos.coords.latitude, pos.coords.longitude);
        toast.success('Localização atualizada via GPS.');
        setGpsLoading(false);
      },
      err => {
        toast.error(err.code === 1 ? 'Permissão de localização negada.' : 'Não foi possível obter o GPS.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="space-y-3">
      {/* Barra de busca + GPS */}
      <div className="flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" value={busca}
            onChange={e => onBuscaChange(e.target.value)}
            placeholder="Buscar endereço, ponto de referência..."
            className="w-full pl-9 pr-9 py-2 border border-gray-300 rounded-lg text-sm" />
          {busca && (
            <button type="button" onClick={() => { setBusca(''); setResultados([]); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700">
              <X size={14} />
            </button>
          )}
          {(buscando || resultados.length > 0) && (
            <div className="absolute z-[400] mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-auto">
              {buscando && <div className="px-3 py-2 text-sm text-gray-500 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Buscando...</div>}
              {!buscando && resultados.map((r, i) => (
                <button key={i} type="button" onClick={() => escolher(r)}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 flex items-start gap-2 border-b border-gray-100 last:border-0">
                  <MapPin size={14} className="text-teal-600 mt-0.5 shrink-0" />
                  <span className="text-gray-700">{r.display_name}</span>
                </button>
              ))}
              {!buscando && resultados.length === 0 && busca && (
                <div className="px-3 py-2 text-sm text-gray-400">Nenhum resultado.</div>
              )}
            </div>
          )}
        </div>
        <button type="button" onClick={pegarGps} disabled={gpsLoading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 text-sm disabled:opacity-60 whitespace-nowrap">
          {gpsLoading ? <Loader2 size={16} className="animate-spin" /> : <Crosshair size={16} />}
          Atualizar Localização GPS
        </button>
      </div>

      {/* Pin atual */}
      {temPin && (
        <div className="px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800 flex items-center gap-2">
          <MapPin size={14} className="text-pink-500" />
          Lat: {Number(latitude).toFixed(6)}, Lng: {Number(longitude).toFixed(6)}
        </div>
      )}

      {/* Mapa */}
      <div className="h-72 rounded-lg overflow-hidden border border-gray-200">
        <MapContainer center={[lat, lng]} zoom={temPin ? 16 : 13} style={{ height: '100%', width: '100%' }}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <ClickHandler onPick={update} />
          {temPin && <><Marker position={[lat, lng]} /><PanTo lat={lat} lng={lng} /></>}
        </MapContainer>
      </div>
      <p className="text-xs text-gray-500">Dica: clique no mapa para reposicionar o pino, ou use a busca/GPS acima.</p>

      {/* Inputs manuais */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Latitude</label>
          <input type="number" step="any" value={latitude}
            onChange={e => onChange(e.target.value, longitude)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Longitude</label>
          <input type="number" step="any" value={longitude}
            onChange={e => onChange(latitude, e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>
      </div>
    </div>
  );
}
