import React, { useState, useEffect } from 'react';
import { usersAPI, areasAPI } from '../../services/api';
import { Plus, Edit, Trash2, X, Key } from 'lucide-react';
import toast from 'react-hot-toast';

const roleLabels = { admin: 'Administrador', almacen: 'Almacén', area: 'Área' };
const roleBadge = { admin: 'badge-red', almacen: 'badge-amber', area: 'badge-blue' };

const UserModal = ({ user, areas, onClose, onSaved }) => {
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', password: '', role: user?.role || 'area', area_id: user?.area_id || '', phone: user?.phone || '', active: user?.active !== undefined ? user.active : 1 });
  const [saving, setSaving] = useState(false);
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const data = { ...form };
      if (!data.password && !user) return toast.error('Contraseña requerida para nuevo usuario');
      if (!data.password) delete data.password;
      if (user) await usersAPI.update(user.id, data);
      else await usersAPI.create(data);
      toast.success(user ? 'Usuario actualizado' : 'Usuario creado');
      onSaved();
    } catch (e) { toast.error(e.response?.data?.error || 'Error'); }
    finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">{user ? 'Editar Usuario' : 'Nuevo Usuario'}</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Nombre completo</label>
                <input className="form-control" value={form.name} onChange={e => f('name', e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label required">Correo electrónico</label>
                <input className="form-control" type="email" value={form.email} onChange={e => f('email', e.target.value)} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className={`form-label ${!user ? 'required' : ''}`}>{user ? 'Nueva contraseña (opcional)' : 'Contraseña'}</label>
                <input className="form-control" type="password" value={form.password} onChange={e => f('password', e.target.value)} placeholder={user ? 'Dejar vacío para no cambiar' : 'Mínimo 6 caracteres'} />
              </div>
              <div className="form-group">
                <label className="form-label">Teléfono</label>
                <input className="form-control" value={form.phone} onChange={e => f('phone', e.target.value)} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Rol</label>
                <select className="form-control form-select" value={form.role} onChange={e => f('role', e.target.value)}>
                  <option value="area">Área</option>
                  <option value="almacen">Almacén</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Área asignada</label>
                <select className="form-control form-select" value={form.area_id} onChange={e => f('area_id', e.target.value)}>
                  <option value="">Sin área específica</option>
                  {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            </div>
            {user && (
              <div className="form-group">
                <label className="form-label">Estado</label>
                <select className="form-control form-select" value={form.active} onChange={e => f('active', parseInt(e.target.value))}>
                  <option value={1}>Activo</option>
                  <option value={0}>Inactivo</option>
                </select>
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Guardando...' : user ? 'Actualizar' : 'Crear Usuario'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ResetPassModal = ({ user, onClose, onSaved }) => {
  const [pass, setPass] = useState('');
  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await usersAPI.resetPassword(user.id, { new_password: pass }); toast.success('Contraseña restablecida'); onSaved(); }
    catch (e) { toast.error(e.response?.data?.error || 'Error'); }
    finally { setSaving(false); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <span className="modal-title">Restablecer contraseña — {user.name}</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label required">Nueva contraseña</label>
              <input className="form-control" type="password" value={pass} onChange={e => setPass(e.target.value)} minLength={6} required placeholder="Mínimo 6 caracteres" />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-warning" disabled={saving}>{saving ? 'Guardando...' : 'Restablecer'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const UsersPage = () => {
  const [users, setUsers] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [resetModal, setResetModal] = useState(null);

  const load = () => {
    setLoading(true);
    Promise.all([usersAPI.getAll(), areasAPI.getAll()]).then(([uRes, aRes]) => { setUsers(uRes.data); setAreas(aRes.data); })
      .catch(() => toast.error('Error cargando usuarios')).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id, name) => {
    if (!window.confirm(`¿Desactivar al usuario "${name}"?`)) return;
    try { await usersAPI.delete(id); toast.success('Usuario desactivado'); load(); }
    catch { toast.error('Error al desactivar'); }
  };

  return (
    <>
      <div className="page-header">
        <div><h2>Usuarios</h2><p>Gestión de cuentas y roles del sistema</p></div>
        <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={16} /> Nuevo Usuario</button>
      </div>

      <div className="page-body">
        <div className="card">
          {loading ? <div className="loading"><div className="spinner" /></div> : (
            <div className="table-container">
              <table>
                <thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>Área</th><th>Teléfono</th><th>Estado</th><th>Acciones</th></tr></thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id}>
                      <td style={{ fontWeight: 600 }}>{u.name}</td>
                      <td style={{ color: 'var(--gray-600)' }}>{u.email}</td>
                      <td><span className={`badge ${roleBadge[u.role]}`}>{roleLabels[u.role]}</span></td>
                      <td style={{ color: 'var(--gray-600)', fontSize: 12.5 }}>{u.area_name || '—'}</td>
                      <td style={{ color: 'var(--gray-500)', fontSize: 12.5 }}>{u.phone || '—'}</td>
                      <td><span className={`badge ${u.active ? 'badge-green' : 'badge-gray'}`}>{u.active ? 'Activo' : 'Inactivo'}</span></td>
                      <td>
                        <div className="table-actions">
                          <button className="btn btn-ghost btn-icon btn-sm" title="Editar" onClick={() => setModal(u)}><Edit size={14} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" title="Restablecer contraseña" onClick={() => setResetModal(u)}><Key size={14} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" title="Desactivar" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(u.id, u.name)}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {modal && <UserModal user={modal.id ? modal : null} areas={areas} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
      {resetModal && <ResetPassModal user={resetModal} onClose={() => setResetModal(null)} onSaved={() => { setResetModal(null); }} />}
    </>
  );
};

export default UsersPage;
