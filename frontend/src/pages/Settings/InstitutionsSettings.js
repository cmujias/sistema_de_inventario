import React, { useState, useEffect } from 'react';
import { institutionsAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Building2, Plus, Users, MapPin, Database, Check, Tags, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const InstitutionsSettings = () => {
  const { isAdmin } = useAuth();
  const [institutions, setInstitutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', copyAreas: true, copyUsers: true, copyCategories: true });
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    institutionsAPI.getAll()
      .then(r => setInstitutions(r.data))
      .catch(() => toast.error('Error cargando instituciones'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (isAdmin()) load(); }, [isAdmin]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await institutionsAPI.create(form);
      toast.success('Institución creada correctamente');
      setShowModal(false);
      setForm({ name: '', copyAreas: true, copyUsers: true });
      load();
      // Reload page to refresh the selector in Topbar
      window.location.reload();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al crear la institución');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Estás seguro de eliminar esta institución? Todos sus datos y base de datos se perderán para siempre.')) return;
    try {
      await institutionsAPI.remove(id);
      toast.success('Institución eliminada');
      if (localStorage.getItem('institution_id') === id) {
        localStorage.removeItem('institution_id');
        window.location.reload();
      } else {
        load();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al eliminar');
    }
  };

  if (!isAdmin()) return null;

  return (
    <div className="card" style={{ marginTop: 20 }}>
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="card-title" style={{ display:'flex', alignItems:'center', gap:8 }}>
          <Database size={16}/> Gestión de Instituciones
        </span>
        <button className="btn btn-primary btn-sm" onClick={() => setShowModal(true)}>
          <Plus size={14}/> Nueva Institución
        </button>
      </div>
      <div className="card-body">
        <p style={{ fontSize:13, color:'var(--gray-500)', marginBottom:16 }}>
          Administra las distintas instituciones o sedes. Cada institución opera en un entorno de datos completamente aislado.
        </p>

        {loading ? <div className="loading"><div className="spinner"/></div> : (
          <div style={{ display: 'grid', gap: 12 }}>
            {institutions.map(inst => {
              const isCurrent = (localStorage.getItem('institution_id') || 'default') === inst.id;
              return (
                <div key={inst.id} style={{ padding: '12px 16px', background: isCurrent ? '#eff6ff' : 'white', border: `1px solid ${isCurrent ? '#bfdbfe' : 'var(--gray-200)'}`, borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--gray-800)', fontSize: 14 }}>{inst.name}</div>
                    <code style={{ fontSize: 11, color: 'var(--gray-500)' }}>ID: {inst.id}</code>
                  </div>
                  {isCurrent ? (
                    <span className="badge badge-blue"><Check size={12} style={{ marginRight: 4 }}/> Actual</span>
                  ) : (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => { localStorage.setItem('institution_id', inst.id); window.location.reload(); }}>
                        Cambiar a esta
                      </button>
                      <button className="btn btn-danger btn-icon btn-sm" onClick={() => handleDelete(inst.id)} title="Eliminar Institución">
                        <Trash2 size={14}/>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">Crear Nueva Institución</span>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowModal(false)}>&times;</button>
            </div>
            <form onSubmit={handleSubmit} className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="alert alert-info">
                Se creará una base de datos nueva y en blanco para la nueva institución.
              </div>
              <div className="form-group">
                <label className="form-label required">Nombre de la Institución</label>
                <input className="form-control" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Ej: Sede Norte" required autoFocus/>
              </div>
              
              <div style={{ padding: 12, background: 'var(--gray-50)', borderRadius: 8, border: '1px solid var(--gray-200)' }}>
                <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--gray-800)', marginBottom: 10 }}>Migración inicial de datos</div>
                <p style={{ fontSize: 12, color: 'var(--gray-500)', marginBottom: 12 }}>Selecciona qué información de la institución actual quieres copiar a la nueva base de datos para no empezar de cero.</p>
                
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.copyAreas} onChange={e => setForm({...form, copyAreas: e.target.checked})} style={{ width: 16, height: 16 }}/>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--gray-800)', display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={14} color="var(--primary)"/> Copiar Áreas</div>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Copia la estructura de áreas (Almacén, etc.)</div>
                  </div>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.copyCategories} onChange={e => setForm({...form, copyCategories: e.target.checked})} style={{ width: 16, height: 16 }}/>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--gray-800)', display: 'flex', alignItems: 'center', gap: 6 }}><Tags size={14} color="var(--primary)"/> Copiar Categorías</div>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Copia las categorías y tipos de activos.</div>
                  </div>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.copyUsers} onChange={e => setForm({...form, copyUsers: e.target.checked})} style={{ width: 16, height: 16 }}/>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--gray-800)', display: 'flex', alignItems: 'center', gap: 6 }}><Users size={14} color="var(--primary)"/> Copiar Usuarios</div>
                    <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Incluye las contraseñas para que puedan ingresar al nuevo sistema.</div>
                  </div>
                </label>
              </div>

            </form>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" onClick={handleSubmit} disabled={saving || !form.name}>
                {saving ? 'Creando entorno...' : 'Crear Institución'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InstitutionsSettings;
