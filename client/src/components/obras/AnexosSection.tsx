import { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, FileText, Image as ImageIcon, FileSpreadsheet, File, Trash2, Download, Loader2 } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';

const UPLOADS_HOST = import.meta.env.VITE_UPLOADS_HOST ?? (import.meta.env.VITE_API_URL ? '' : 'http://localhost:3001');

type Anexo = {
  id: string;
  nomeOriginal: string;
  caminho: string;
  mimeType: string;
  tamanho: number;
  createdAt: string;
};

type Categoria = 'LICITACAO' | 'CONTRATO' | 'ADITIVO' | 'MEDICAO' | 'GERAL';

type Props = {
  obraId: string;
  categoria: Categoria;
  aditivoId?: string;
  medicaoId?: string;
  titulo?: string;
  compact?: boolean;
};

function iconePorMime(mime: string) {
  if (mime.startsWith('image/')) return <ImageIcon size={18} className="text-blue-500" />;
  if (mime === 'application/pdf') return <FileText size={18} className="text-red-500" />;
  if (mime.includes('sheet') || mime.includes('excel') || mime.includes('csv')) return <FileSpreadsheet size={18} className="text-emerald-600" />;
  return <File size={18} className="text-gray-500" />;
}

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AnexosSection({ obraId, categoria, aditivoId, medicaoId, titulo, compact }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);

  const queryKey = ['anexos', obraId, categoria, aditivoId ?? null, medicaoId ?? null];

  const { data: anexos = [] } = useQuery({
    queryKey,
    queryFn: async () => {
      const params: Record<string, string> = { obraId, categoria };
      if (aditivoId) params.aditivoId = aditivoId;
      if (medicaoId) params.medicaoId = medicaoId;
      return (await api.get('/anexos', { params })).data as Anexo[];
    },
  });

  async function uploadFiles(files: FileList | File[] | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) {
        const fd = new FormData();
        fd.append('arquivo', f);
        fd.append('obraId', obraId);
        fd.append('categoria', categoria);
        if (aditivoId) fd.append('aditivoId', aditivoId);
        if (medicaoId) fd.append('medicaoId', medicaoId);
        await api.post('/anexos', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      toast.success(`${files.length} arquivo(s) enviado(s).`);
      qc.invalidateQueries({ queryKey });
    } catch {
      toast.error('Erro ao enviar arquivo.');
    } finally {
      setUploading(false);
    }
  }

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/anexos/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey }); toast.success('Anexo excluído.'); },
    onError: () => toast.error('Erro ao excluir anexo.'),
  });

  return (
    <div className={compact ? '' : 'space-y-2'}>
      {titulo && !compact && (
        <h4 className="text-sm font-semibold text-gray-700">{titulo}</h4>
      )}

      <div
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); uploadFiles(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-lg ${compact ? 'p-3' : 'p-4'} text-center cursor-pointer transition ${dragOver ? 'border-teal-500 bg-teal-50' : 'border-gray-300 hover:border-gray-400'}`}
      >
        {uploading ? (
          <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
            <Loader2 size={16} className="animate-spin" /> Enviando...
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
            <Upload size={16} /> Arraste arquivos aqui ou <span className="font-medium text-teal-700">clique para selecionar</span>
          </div>
        )}
        <input ref={inputRef} type="file" multiple className="hidden"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.zip"
          onChange={e => { uploadFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {anexos.length > 0 && (
        <ul className="space-y-1">
          {anexos.map(a => (
            <li key={a.id} className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-lg text-sm">
              {iconePorMime(a.mimeType)}
              <a href={UPLOADS_HOST + a.caminho} target="_blank" rel="noreferrer"
                className="flex-1 text-gray-800 hover:text-teal-700 truncate" title={a.nomeOriginal}>
                {a.nomeOriginal}
              </a>
              <span className="text-xs text-gray-400 shrink-0">{formatBytes(a.tamanho)}</span>
              <a href={UPLOADS_HOST + a.caminho} target="_blank" rel="noreferrer" download
                className="p-1 text-gray-400 hover:text-teal-700" title="Baixar">
                <Download size={14} />
              </a>
              <button type="button" onClick={async () => {
                const ok = await confirm({ title: 'Excluir anexo', message: `Excluir "${a.nomeOriginal}"?`, confirmLabel: 'Excluir' });
                if (ok) del.mutate(a.id);
              }} className="p-1 text-gray-400 hover:text-red-600" title="Excluir">
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
