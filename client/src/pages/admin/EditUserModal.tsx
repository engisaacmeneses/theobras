import { useState } from 'react';
import { X, Save } from 'lucide-react';
import api from '../../services/api';

type Props = {
  user: { id: string; name: string; email: string; role: string };
  onClose: () => void;
  onSuccess: () => void;
};

const ROLES = ['ADMIN', 'GESTOR', 'FISCAL', 'PUBLICO'];

export default function EditUserModal({ user, onClose, onSuccess }: Props) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState(user.role);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !email.trim()) { setError('Nome e email são obrigatórios.'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setError('Email inválido.'); return; }
    if (password && password.length < 6) { setError('Nova senha deve ter ao menos 6 caracteres.'); return; }

    setLoading(true);
    try {
      await api.put(`/users/${user.id}`, { name: name.trim(), email: email.trim(), role });
      if (password) {
        await api.put(`/users/${user.id}/reset-password`, { password });
      }
      onSuccess();
    } catch (err: unknown) {
      const r = (err as { response?: { data?: { message?: string } } }).response;
      setError(r?.data?.message ?? 'Erro ao salvar alterações.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold" style={{ color: '#0F2B46' }}>Editar Usuário</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded"><X size={20} /></button>
        </div>

        <form onSubmit={submit} className="p-6 space-y-4">
          {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">{error}</div>}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nome completo *</label>
            <input type="text" required value={name} onChange={e => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Perfil *</label>
            <select value={role} onChange={e => setRole(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nova senha <span className="text-gray-400 font-normal">(opcional — só preencha para resetar)</span>
            </label>
            <input type="password" minLength={6} value={password} onChange={e => setPassword(e.target.value)}
              placeholder="Deixe em branco para manter a atual"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm disabled:opacity-60"
              style={{ background: '#0D8A72' }}>
              <Save size={16} /> {loading ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
