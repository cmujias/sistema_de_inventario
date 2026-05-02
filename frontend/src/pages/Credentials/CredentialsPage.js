import React, { useState, useEffect } from 'react';
import { credentialsAPI, usersAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Shield, Plus, Key, Link as LinkIcon, Edit, Trash2, Users, Copy, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';

const CredentialsPage = () => {
  const { user, isAdmin } = useAuth();
  const [credentials, setCredentials] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  
  const [formData, setFormData] = useState({
    platform: '',
    url: '',
    username: '',
    password: '',
    notes: '',
    assigned_users: []
  });

  const [revealedPasswords, setRevealedPasswords] = useState({});

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await credentialsAPI.getAll();
      setCredentials(res.data);
      if (isAdmin()) {
        const usersRes = await usersAPI.getAll();
        setUsers(usersRes.data);
      }
    } catch (err) {
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line
  }, []);

  const handleOpenModal = (cred = null) => {
    if (cred) {
      setEditingId(cred.id);
      setFormData({
        platform: cred.platform,
        url: cred.url || '',
        username: cred.username,
        password: '', // Empty password when editing means no change
        notes: cred.notes || '',
        assigned_users: cred.assigned_users ? cred.assigned_users.map(u => u.user_id) : []
      });
    } else {
      setEditingId(null);
      setFormData({
        platform: '', url: '', username: '', password: '', notes: '', assigned_users: []
      });
    }
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await credentialsAPI.update(editingId, formData);
        toast.success('Credencial actualizada');
      } else {
        await credentialsAPI.create(formData);
        toast.success('Credencial creada');
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar esta credencial?')) return;
    try {
      await credentialsAPI.delete(id);
      toast.success('Credencial eliminada');
      fetchData();
    } catch (err) {
      toast.error('Error al eliminar');
    }
  };

  const togglePassword = async (id) => {
    if (revealedPasswords[id]) {
      setRevealedPasswords(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } else {
      try {
        const res = await credentialsAPI.getPassword(id);
        setRevealedPasswords(prev => ({ ...prev, [id]: res.data.password }));
      } catch (err) {
        toast.error('No se pudo obtener la contraseña');
      }
    }
  };

  const copyToClipboard = (text, message) => {
    navigator.clipboard.writeText(text);
    toast.success(message);
  };

  const handleUserToggle = (userId) => {
    setFormData(prev => {
      const assigned = prev.assigned_users.includes(userId)
        ? prev.assigned_users.filter(id => id !== userId)
        : [...prev.assigned_users, userId];
      return { ...prev, assigned_users: assigned };
    });
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Bóveda de Credenciales</h2>
          <p>Gestiona y comparte credenciales de plataformas</p>
        </div>
        <button className="btn btn-primary" onClick={() => handleOpenModal()}>
          <Plus size={15}/> Nueva Credencial
        </button>
      </div>

      <div className="page-body">
        {loading ? <div className="loading"><div className="spinner"/></div> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
            {credentials.map(cred => (
              <div key={cred.id} className="card" style={{ padding: 20, position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: 'var(--primary-light)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Shield size={24} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 style={{ margin: 0, fontSize: 16, color: 'var(--gray-800)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {cred.platform}
                    </h3>
                    {cred.url && (
                      <a href={cred.url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <LinkIcon size={12}/> Ir a plataforma
                      </a>
                    )}
                  </div>
                  {(isAdmin() || cred.created_by === user.id) && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-secondary btn-sm" style={{ padding: 6 }} onClick={() => handleOpenModal(cred)}><Edit size={14}/></button>
                      <button className="btn btn-secondary btn-sm" style={{ padding: 6, color: 'var(--danger)' }} onClick={() => handleDelete(cred.id)}><Trash2 size={14}/></button>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ background: 'var(--gray-50)', padding: 12, borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--gray-500)', textTransform: 'uppercase', fontWeight: 600 }}>Usuario</div>
                      <div style={{ fontSize: 14, color: 'var(--gray-800)', fontWeight: 500 }}>{cred.username}</div>
                    </div>
                    <button className="btn btn-secondary btn-sm" style={{ padding: 6 }} onClick={() => copyToClipboard(cred.username, 'Usuario copiado')}>
                      <Copy size={14}/>
                    </button>
                  </div>

                  <div style={{ background: 'var(--gray-50)', padding: 12, borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ flex: 1, minWidth: 0, paddingRight: 10 }}>
                      <div style={{ fontSize: 11, color: 'var(--gray-500)', textTransform: 'uppercase', fontWeight: 600 }}>Contraseña</div>
                      <div style={{ fontSize: 14, color: 'var(--gray-800)', fontWeight: 500, fontFamily: revealedPasswords[cred.id] ? 'monospace' : 'inherit' }}>
                        {revealedPasswords[cred.id] ? revealedPasswords[cred.id] : '••••••••••••'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-secondary btn-sm" style={{ padding: 6 }} onClick={() => togglePassword(cred.id)}>
                        {revealedPasswords[cred.id] ? <EyeOff size={14}/> : <Eye size={14}/>}
                      </button>
                      {revealedPasswords[cred.id] && (
                        <button className="btn btn-secondary btn-sm" style={{ padding: 6 }} onClick={() => copyToClipboard(revealedPasswords[cred.id], 'Contraseña copiada')}>
                          <Copy size={14}/>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {cred.notes && (
                  <div style={{ marginTop: 16, fontSize: 13, color: 'var(--gray-500)', background: '#fffbeb', padding: 10, borderRadius: 8 }}>
                    <strong>Notas:</strong> {cred.notes}
                  </div>
                )}

                <div style={{ marginTop: 16, borderTop: '1px solid var(--gray-200)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: 11, color: 'var(--gray-400)' }}>
                    Creado por: {cred.created_by_name}
                  </div>
                  {isAdmin() && cred.assigned_users?.length > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--primary)' }} title={cred.assigned_users.map(u => u.name).join(', ')}>
                      <Users size={12}/> Compartido con {cred.assigned_users.length}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {credentials.length === 0 && (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--gray-400)' }}>
                <Key size={48} style={{ opacity: 0.2, marginBottom: 16 }}/>
                <p>No hay credenciales guardadas</p>
              </div>
            )}
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{editingId ? 'Editar Credencial' : 'Nueva Credencial'}</span>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}><X size={18}/></button>
            </div>
            <form onSubmit={handleSave} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group">
                <label className="form-label">Plataforma / Servicio *</label>
                <input className="form-control" required value={formData.platform} onChange={e => setFormData({...formData, platform: e.target.value})} placeholder="Ej. Portal DIAN, Correo Corporativo" />
              </div>
              <div className="form-group">
                <label className="form-label">URL de acceso</label>
                <input className="form-control" type="url" value={formData.url} onChange={e => setFormData({...formData, url: e.target.value})} placeholder="https://..." />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Usuario / Correo *</label>
                  <input className="form-control" required value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">{editingId ? 'Nueva Contraseña' : 'Contraseña *'}</label>
                  <input className="form-control" type="password" required={!editingId} value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} placeholder={editingId ? 'Dejar en blanco para no cambiar' : ''} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Notas adicionales</label>
                <textarea className="form-control" rows="2" value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} placeholder="Token, pin, instrucciones..." />
              </div>

              {isAdmin() && users.length > 0 && (
                <div className="form-group">
                  <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Users size={16}/> Compartir con otros usuarios
                  </label>
                  <div style={{ border: '1px solid var(--gray-200)', borderRadius: 8, maxHeight: 150, overflowY: 'auto', padding: 8 }}>
                    {users.filter(u => u.id !== user.id).map(u => (
                      <label key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px', cursor: 'pointer', borderRadius: 4, ':hover': { background: 'var(--gray-50)' } }}>
                        <input 
                          type="checkbox" 
                          checked={formData.assigned_users.includes(u.id)}
                          onChange={() => handleUserToggle(u.id)}
                        />
                        <span style={{ fontSize: 13, color: 'var(--gray-700)' }}>{u.name} ({u.role})</span>
                      </label>
                    ))}
                  </div>
                  <p style={{ fontSize: 11, color: 'var(--gray-400)', marginTop: 4 }}>Se enviará una notificación a los usuarios seleccionados.</p>
                </div>
              )}

              <div className="form-actions" style={{ marginTop: 20 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Guardar Credencial</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default CredentialsPage;
