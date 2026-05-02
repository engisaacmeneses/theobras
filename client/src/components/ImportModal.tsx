import { useRef, useState } from 'react';
import { Upload, X, FileSpreadsheet, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../contexts/ToastContext';

type PreviewRow = Record<string, unknown> & { _erros: string[]; _valido: boolean };

type Props = {
  recurso: 'obras' | 'manutencoes' | 'projetos';
  onClose: () => void;
  onSuccess: () => void;
};

export default function ImportModal({ recurso, onClose, onSuccess }: Props) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewRow[] | null>(null);
  const [totalValidos, setTotalValidos] = useState(0);
  const [totalLinhas, setTotalLinhas] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  async function uploadArquivo(f: File) {
    setError(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', f);
      const res = await api.post(`/${recurso}/import`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreview(res.data.preview);
      setTotalValidos(res.data.totalValidos);
      setTotalLinhas(res.data.totalLinhas);
    } catch {
      setError('Erro ao processar arquivo. Verifique o formato.');
    } finally {
      setLoading(false);
    }
  }

  function handleFile(f: File | null | undefined) {
    if (!f) return;
    setFile(f);
    uploadArquivo(f);
  }

  async function confirmar() {
    if (!preview) return;
    const validos = preview.filter(r => r._valido).map(({ _erros, _valido, ...rest }) => rest);
    if (validos.length === 0) { setError('Nenhum registro válido para importar.'); return; }
    setLoading(true);
    setError(null);
    try {
      const res = await api.post(`/${recurso}/import/confirm`, { [recurso]: validos });
      toast.success(res.data.message ?? 'Importação concluída.');
      onSuccess();
    } catch {
      setError('Erro ao importar.');
    } finally {
      setLoading(false);
    }
  }

  const colunas = preview && preview.length > 0
    ? Object.keys(preview[0]).filter(k => !k.startsWith('_'))
    : [];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold" style={{ color: '#0F2B46' }}>Importar Planilha</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded"><X size={20} /></button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {!preview && (
            <>
              <div
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => inputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition ${dragOver ? 'border-teal-500 bg-teal-50' : 'border-gray-300 hover:border-gray-400'}`}
              >
                <Upload size={40} className="mx-auto text-gray-400 mb-3" />
                <p className="text-gray-700 font-medium mb-1">Arraste um arquivo ou clique para selecionar</p>
                <p className="text-gray-500 text-sm">Formatos aceitos: .xlsx, .xls, .csv</p>
                <input
                  ref={inputRef} type="file" accept=".xlsx,.xls,.csv" className="hidden"
                  onChange={e => handleFile(e.target.files?.[0])}
                />
              </div>
              {loading && <p className="text-center mt-4 text-gray-500">Processando arquivo...</p>}
            </>
          )}

          {preview && (
            <>
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <FileSpreadsheet size={20} className="text-gray-500" />
                <span className="font-medium text-gray-800">{file?.name}</span>
                <span className="text-sm text-gray-500">•</span>
                <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
                  <CheckCircle2 size={16} /> {totalValidos} válidos
                </span>
                {totalValidos < totalLinhas && (
                  <span className="inline-flex items-center gap-1 text-sm text-red-700">
                    <AlertCircle size={16} /> {totalLinhas - totalValidos} com erros
                  </span>
                )}
                <span className="text-sm text-gray-500">de {totalLinhas} linhas</span>
              </div>

              <div className="overflow-x-auto border border-gray-200 rounded-lg max-h-96">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-2 py-2 text-left">#</th>
                      {colunas.map(c => <th key={c} className="px-2 py-2 text-left">{c}</th>)}
                      <th className="px-2 py-2 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row, i) => (
                      <tr key={i} className={row._valido ? '' : 'bg-red-50'}>
                        <td className="px-2 py-1 text-gray-500">{i + 1}</td>
                        {colunas.map(c => (
                          <td key={c} className="px-2 py-1 text-gray-700 whitespace-nowrap max-w-[160px] truncate">
                            {row[c] == null ? '' : String(row[c])}
                          </td>
                        ))}
                        <td className="px-2 py-1">
                          {row._valido
                            ? <span className="text-emerald-700">OK</span>
                            : <span className="text-red-700" title={row._erros.join('; ')}>{row._erros[0]}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-100">
          <button onClick={onClose} className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">
            Cancelar
          </button>
          {preview && (
            <button
              onClick={confirmar}
              disabled={loading || totalValidos === 0}
              className="px-4 py-2 text-white rounded-lg text-sm disabled:opacity-50"
              style={{ background: '#0D8A72' }}
            >
              {loading ? 'Importando...' : `Confirmar Importação (${totalValidos})`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
