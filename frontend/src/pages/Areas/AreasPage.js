import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { areasAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Plus, Eye, Edit, X, Building2, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

const AreaModal = ({ area, onClose, onSaved }) => {
  const [form, setForm] = useState({ name: area?.name || '', description: area?.description || '', location: area?.location || '' });
  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      if (area) await areasAPI.update(area.id, form);
      else await areasAPI.create(form);
      toast.success(area ? 'Área actualizada' : 'Área creada');
      onSaved();
    } catch (e) { toast.error(e.response?.data?.error || 'Error'); }
    finally { setSaving(false); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">{area ? 'Editar Área' : 'Nueva Área'}</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label required">Nombre del área</label>
              <input className="form-control" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Descripción</label>
              <textarea className="form-control" rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Ubicación física</label>
              <input className="form-control" placeholder="Ej: Edificio A - Piso 2" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Guardando...' : area ? 'Actualizar' : 'Crear Área'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AreasPage = () => {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);

  const load = () => {
    setLoading(true);
    areasAPI.getAll().then(r => setAreas(r.data)).catch(() => toast.error('Error cargando áreas')).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <>
      <div className="page-header">
        <div><h2>Áreas</h2><p>Departamentos y ubicaciones de la institución</p></div>
        {isAdmin() && <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={16} /> Nueva Área</button>}
      </div>

      <div className="page-body">
        {loading ? <div className="loading"><div className="spinner" /></div> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {areas.map(area => (
              <div key={area.id} className="card" style={{ cursor: 'pointer', transition: 'box-shadow .15s' }}
                onMouseOver={e => e.currentTarget.style.boxShadow = 'var(--shadow-md)'}
                onMouseOut={e => e.currentTarget.style.boxShadow = 'var(--shadow)'}>
                <div className="card-body">
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 40, height: 40, background: '#eff6ff', borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Building2 size={20} color="#3b82f6" />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--gray-800)', fontSize: 14 }}>{area.name}</div>
                        {area.location && <div style={{ fontSize: 11.5, color: 'var(--gray-500)', marginTop: 1 }}>{area.location}</div>}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn btn-ghost btn-icon btn-sm" title="Ver detalle" onClick={() => navigate(`/areas/${area.id}`)}><Eye size={14} /></button>
                      <button className="btn btn-ghost btn-icon btn-sm" title="Reporte PDF/Excel" onClick={() => navigate(`/areas/${area.id}/report`)} style={{ color:'var(--primary-light)' }}><FileText size={14} /></button>
                      {isAdmin() && <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal(area)}><Edit size={14} /></button>}
                    </div>
                  </div>
                  {area.description && <p style={{ fontSize: 12.5, color: 'var(--gray-500)', marginBottom: 12 }}>{area.description}</p>}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <div style={{ flex: 1, background: 'var(--gray-50)', borderRadius: 7, padding: '8px 10px', textAlign: 'center' }}>
                      <div style={{ fontWeight: 700, fontSize: 18, color: 'var(--primary-light)' }}>{area.total_items || 0}</div>
                      <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Unidades</div>
                    </div>
                    <div style={{ flex: 1, background: 'var(--gray-50)', borderRadius: 7, padding: '8px 10px', textAlign: 'center' }}>
                      <div style={{ fontWeight: 700, fontSize: 18, color: 'var(--success)' }}>{area.user_count || 0}</div>
                      <div style={{ fontSize: 11, color: 'var(--gray-500)' }}>Usuarios</div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modal && <AreaModal area={modal.id ? modal : null} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </>
  );
};

export default AreasPage;
