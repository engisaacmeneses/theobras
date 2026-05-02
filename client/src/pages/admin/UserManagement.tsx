import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Pencil, UserCheck, UserX } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfirm } from '../../contexts/ConfirmContext';
import CreateUserModal from './CreateUserModal';
import EditUserModal from './EditUserModal';

type User = {
  id: string; name: string; email: string;
  role: 'ADMIN' | 'GESTOR' | 'FISCAL' | 'PUBLICO';
  active: boolean; createdAt: string;
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrador', GESTOR: 'Gestor', FISCAL: 'Fiscal', PUBLICO: 'Público',
};
const ROLE_COR: Record<string, string> = {
  ADMIN:   'bg-purple-100 text-purple-700',
  GESTOR:  'bg-blue-100 text-blue-700',
  FISCAL:  'bg-teal-100 text-teal-700',
  PUBLICO: 'bg-gray-100 text-gray-700',
};

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await api.get('/users')).data as User[],
  });

  const toggle = useMutation({
    mutationFn: (id: string) => api.patch(`/users/${id}/toggle`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); toast.success('Status do usuário atualizado.'); },
    onError: () => toast.error('Erro ao alterar status.'),
  });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return users.filter(u => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (!term) return true;
      return u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term);
    });
  }, [users, q, roleFilter]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold" style={{ color: '#0F2B46' }}>Usuários</h1>
        <button onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-white rounded-lg text-sm"
          style={{ background: '#0D8A72' }}>
          <Plus size={16} /> Novo Usuário
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 mb-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input type="text" placeholder="Buscar por nome ou email..." value={q}
            onChange={e => setQ(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm" />
        </div>
        <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm min-w-[160px]">
          <option value="">Todos os perfis</option>
          {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-left text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Perfil</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr><td colSpan={5} className="text-center py-10 text-gray-400">Carregando...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-10 text-gray-400">Nenhum usuário encontrado.</td></tr>
              ) : filtered.map(u => {
                const ehAtual = u.id === currentUser?.id;
                return (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {u.name}
                      {ehAtual && <span className="ml-2 text-xs text-gray-400">(você)</span>}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{u.email}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${ROLE_COR[u.role] ?? ''}`}>
                        {ROLE_LABELS[u.role] ?? u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {u.active ? (
                        <span className="px-2 py-1 rounded text-xs font-medium bg-emerald-100 text-emerald-700">Ativo</span>
                      ) : (
                        <span className="px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-700">Inativo</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => setEditing(u)}
                          className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded" title="Editar">
                          <Pencil size={16} />
                        </button>
                        {!ehAtual && (
                          <button
                            onClick={async () => {
                              const acao = u.active ? 'desativar' : 'reativar';
                              const ok = await confirm({
                                title: `${u.active ? 'Desativar' : 'Reativar'} usuário`,
                                message: `Tem certeza que deseja ${acao} "${u.name}"?`,
                                confirmLabel: u.active ? 'Desativar' : 'Reativar',
                                danger: u.active,
                              });
                              if (ok) toggle.mutate(u.id);
                            }}
                            className={`p-1.5 rounded ${u.active ? 'text-gray-500 hover:text-red-700 hover:bg-red-50' : 'text-gray-500 hover:text-emerald-700 hover:bg-emerald-50'}`}
                            title={u.active ? 'Desativar' : 'Reativar'}
                          >
                            {u.active ? <UserX size={16} /> : <UserCheck size={16} />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {createOpen && (
        <CreateUserModal
          onClose={() => setCreateOpen(false)}
          onSuccess={() => { setCreateOpen(false); qc.invalidateQueries({ queryKey: ['users'] }); toast.success('Usuário criado.'); }}
        />
      )}
      {editing && (
        <EditUserModal
          user={editing}
          onClose={() => setEditing(null)}
          onSuccess={() => { setEditing(null); qc.invalidateQueries({ queryKey: ['users'] }); toast.success('Usuário atualizado.'); }}
        />
      )}
    </div>
  );
}
