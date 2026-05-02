import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { areasAPI } from '../../services/api';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';

const conditionBadge = { nuevo: 'badge-blue', bueno: 'badge-green', regular: 'badge-amber', malo: 'badge-red', baja: 'badge-gray' };
const typeBadge = { equipo: 'badge-blue', mobiliario: 'badge-teal', insumo: 'badge-amber' };

const AreaDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [area, setArea] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('inventario');

  useEffect(() => {
    areasAPI.getOne(id).then(r => setArea(r.data)).catch(() => { toast.error('Área no encontrada'); navigate('/areas'); })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading) return <div className="loading"><div className="spinner" /></div>;
  if (!area) return null;

  const grouped = (area.inventory || []).reduce((acc, item) => {
    const type = item.category_type;
    if (!acc[type]) acc[type] = [];
    acc[type].push(item);
    return acc;
  }, {});

  return (
    <>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-ghost btn-icon" onClick={() => navigate('/areas')}><ArrowLeft size={18} /></button>
          <div><h2>{area.name}</h2><p>{area.location || 'Sin ubicación registrada'}</p></div>
        </div>
      </div>

      <div className="page-body">
        <div className="tabs">
          <div className={`tab ${tab === 'inventario' ? 'active' : ''}`} onClick={() => setTab('inventario')}>Inventario ({area.inventory?.length || 0})</div>
          <div className={`tab ${tab === 'usuarios' ? 'active' : ''}`} onClick={() => setTab('usuarios')}>Usuarios ({area.users?.length || 0})</div>
        </div>

        {tab === 'inventario' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {Object.keys(grouped).length === 0 ? (
              <div className="card card-body empty-state"><p>Sin inventario asignado a esta área</p></div>
            ) : Object.entries(grouped).map(([type, items]) => (
              <div key={type} className="card">
                <div className="card-header">
                  <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`badge ${typeBadge[type]}`}>{type}</span>
                    {items.length} tipos · {items.reduce((s, i) => s + i.quantity, 0)} unidades
                  </span>
                </div>
                <div className="table-container">
                  <table>
                    <thead><tr><th>Código</th><th>Activo</th><th>Categoría</th><th>Condición</th><th>Cantidad</th><th>Ubicación</th><th>Responsable</th></tr></thead>
                    <tbody>
                      {items.map(item => (
                        <tr key={item.id}>
                          <td><code style={{ fontSize: 11.5, background: 'var(--gray-100)', padding: '2px 6px', borderRadius: 4 }}>{item.code}</code></td>
                          <td style={{ fontWeight: 600, fontSize: 13 }}>{item.asset_name}<br /><span style={{ fontWeight: 400, fontSize: 11.5, color: 'var(--gray-500)' }}>{item.brand || ''} {item.model || ''}</span></td>
                          <td style={{ color: 'var(--gray-600)', fontSize: 12.5 }}>{item.category_name}</td>
                          <td><span className={`badge ${conditionBadge[item.condition]}`}>{item.condition}</span></td>
                          <td style={{ textAlign: 'center', fontWeight: 700 }}>{item.quantity}</td>
                          <td style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{item.location || '—'}</td>
                          <td style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{item.responsible_name || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'usuarios' && (
          <div className="card">
            <div className="table-container">
              <table>
                <thead><tr><th>Nombre</th><th>Email</th><th>Rol</th></tr></thead>
                <tbody>
                  {area.users?.length === 0 ? (
                    <tr><td colSpan={3} style={{ textAlign: 'center', padding: 30, color: 'var(--gray-400)' }}>Sin usuarios en esta área</td></tr>
                  ) : area.users?.map(u => (
                    <tr key={u.id}>
                      <td style={{ fontWeight: 600 }}>{u.name}</td>
                      <td style={{ color: 'var(--gray-600)' }}>{u.email}</td>
                      <td><span className={`badge ${u.role === 'admin' ? 'badge-red' : u.role === 'almacen' ? 'badge-amber' : 'badge-blue'}`}>{u.role}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default AreaDetail;
