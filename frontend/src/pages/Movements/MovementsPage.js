import React, { useState, useEffect, useCallback } from 'react';
import { movementsAPI, assetsAPI, areasAPI, usersAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ArrowDownToLine, Send, ArrowLeftRight, Undo2, Search, X } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import AssetSearchInput from '../../components/AssetSearchInput';

const movLabels = { entrada: 'Entrada', asignacion: 'Asignación', transferencia: 'Transferencia', devolucion: 'Devolución', baja: 'Baja', ajuste: 'Ajuste' };
const movColors = { entrada: 'badge-green', asignacion: 'badge-blue', transferencia: 'badge-purple', devolucion: 'badge-amber', baja: 'badge-red', ajuste: 'badge-gray' };

const MovModal = ({ type, onClose, onSaved, areas, users }) => {
  const [form, setForm] = useState({ asset_id: '', quantity: 1, to_area_id: '', from_area_id: '', responsible_id: '', location: '', notes: '', document_ref: '' });
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [saving, setSaving] = useState(false);
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const typeConfig = {
    entrada: { title: 'Registrar Entrada', icon: ArrowDownToLine, color: '#16a34a' },
    asignacion: { title: 'Asignar a Área', icon: Send, color: '#1d4ed8' },
    transferencia: { title: 'Transferir entre Áreas', icon: ArrowLeftRight, color: '#7c3aed' },
    devolucion: { title: 'Registrar Devolución', icon: Undo2, color: '#d97706' },
  };
  const cfg = typeConfig[type];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, quantity: parseInt(form.quantity) };
      if (type === 'entrada') await movementsAPI.entrada(payload);
      else if (type === 'asignacion') await movementsAPI.asignacion(payload);
      else if (type === 'transferencia') await movementsAPI.transferencia(payload);
      else if (type === 'devolucion') await movementsAPI.devolucion(payload);
      toast.success(`${cfg.title} registrada correctamente`);
      onSaved();
    } catch (e) { toast.error(e.response?.data?.error || 'Error al procesar'); }
    finally { setSaving(false); }
  };

  const nonAlmacenAreas = areas.filter(a => a.id !== 1);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: cfg.color + '20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <cfg.icon size={17} color={cfg.color} />
            </div>
            <span className="modal-title">{cfg.title}</span>
          </div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {(type === 'transferencia' || type === 'devolucion') && (
              <div className="form-group">
                <label className="form-label required">Área de origen</label>
                <select className="form-control form-select" value={form.from_area_id} onChange={e => { f('from_area_id', e.target.value); setSelectedAsset(null); f('asset_id', ''); }} required>
                  <option value="">Seleccionar área...</option>
                  {(type === 'devolucion' ? nonAlmacenAreas : areas).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            )}

            <div className="form-group">
              <label className="form-label required">Activo</label>
              <AssetSearchInput
                value={selectedAsset}
                onChange={(a) => { setSelectedAsset(a); f('asset_id', a ? a.id : ''); }}
                fromAreaId={type === 'transferencia' || type === 'devolucion' ? form.from_area_id : (type === 'asignacion' ? 1 : undefined)}
                placeholder={
                  (type === 'transferencia' || type === 'devolucion') && !form.from_area_id
                    ? 'Selecciona primero el área de origen'
                    : 'Buscar activo...'
                }
                required
              />
            </div>

            {(type === 'asignacion' || type === 'transferencia') && (
              <div className="form-group">
                <label className="form-label required">Área destino</label>
                <select className="form-control form-select" value={form.to_area_id} onChange={e => f('to_area_id', e.target.value)} required>
                  <option value="">Seleccionar área...</option>
                  {nonAlmacenAreas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Cantidad</label>
                <input className="form-control" type="number" min="1" value={form.quantity} onChange={e => f('quantity', e.target.value)} required />
              </div>
              {(type === 'asignacion' || type === 'transferencia') && (
                <div className="form-group">
                  <label className="form-label">Responsable</label>
                  <select className="form-control form-select" value={form.responsible_id} onChange={e => f('responsible_id', e.target.value)}>
                    <option value="">Sin asignar</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
              )}
            </div>

            {type === 'entrada' && (
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Referencia de documento</label>
                  <input className="form-control" placeholder="No. de factura / orden..." value={form.document_ref} onChange={e => f('document_ref', e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Ubicación en almacén</label>
                  <input className="form-control" placeholder="Estante A, Casilla 3..." value={form.location} onChange={e => f('location', e.target.value)} />
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Notas</label>
              <textarea className="form-control" rows={2} value={form.notes} onChange={e => f('notes', e.target.value)} placeholder="Observaciones adicionales..." />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ background: cfg.color }}>
              {saving ? 'Procesando...' : cfg.title}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const MovementsPage = () => {
  const { isAlmacen } = useAuth();
  const [movements, setMovements] = useState([]);
  const [areas, setAreas] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [filters, setFilters] = useState({ type: '', from_date: '', to_date: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, arRes, uRes] = await Promise.all([
        movementsAPI.getAll({ ...filters, limit: 100 }),
        areasAPI.getAll(),
        usersAPI.getAll(),
      ]);
      setMovements(mRes.data); setAreas(arRes.data); setUsers(uRes.data);
    } catch { toast.error('Error cargando datos'); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const actionButtons = [
    { type: 'entrada', label: 'Entrada', icon: ArrowDownToLine, color: '#16a34a' },
    { type: 'asignacion', label: 'Asignar', icon: Send, color: '#1d4ed8' },
    { type: 'transferencia', label: 'Transferir', icon: ArrowLeftRight, color: '#7c3aed' },
    { type: 'devolucion', label: 'Devolver', icon: Undo2, color: '#d97706' },
  ];

  return (
    <>
      <div className="page-header">
        <div><h2>Movimientos</h2><p>Historial completo de entradas, asignaciones, transferencias y devoluciones</p></div>
        {isAlmacen() && (
          <div className="header-actions">
            {actionButtons.map(({ type, label, icon: Icon, color }) => (
              <button key={type} className="btn" style={{ background: color, color: 'white' }} onClick={() => setModal(type)}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="page-body">
        <div className="card">
          <div className="card-header">
            <div className="filters-bar" style={{ margin: 0, flex: 1 }}>
              <select className="filter-select" value={filters.type} onChange={e => setFilters({ ...filters, type: e.target.value })}>
                <option value="">Todos los movimientos</option>
                {Object.entries(movLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input className="form-control" type="date" value={filters.from_date} onChange={e => setFilters({ ...filters, from_date: e.target.value })} style={{ width: 160 }} placeholder="Desde" />
              <input className="form-control" type="date" value={filters.to_date} onChange={e => setFilters({ ...filters, to_date: e.target.value })} style={{ width: 160 }} placeholder="Hasta" />
              {(filters.type || filters.from_date || filters.to_date) && (
                <button className="btn btn-secondary btn-sm" onClick={() => setFilters({ type: '', from_date: '', to_date: '' })}>Limpiar</button>
              )}
            </div>
          </div>

          {loading ? <div className="loading"><div className="spinner" /></div> : (
            <div className="table-container">
              <table>
                <thead>
                  <tr><th>Fecha</th><th>Tipo</th><th>Activo</th><th>Cant.</th><th>Desde</th><th>Hacia</th><th>Responsable</th><th>Usuario</th><th>Notas</th></tr>
                </thead>
                <tbody>
                  {movements.length === 0 ? (
                    <tr><td colSpan={9} style={{ textAlign: 'center', padding: 40, color: 'var(--gray-400)' }}>Sin movimientos registrados</td></tr>
                  ) : movements.map(m => (
                    <tr key={m.id}>
                      <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{format(new Date(m.date), 'dd/MM/yyyy HH:mm')}</td>
                      <td><span className={`badge ${movColors[m.type]}`}>{movLabels[m.type]}</span></td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{m.asset_name}</div>
                        <code style={{ fontSize: 11, color: 'var(--gray-500)' }}>{m.asset_code}</code>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>{m.quantity}</td>
                      <td style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{m.from_area_name || '—'}</td>
                      <td style={{ fontSize: 12.5, color: 'var(--gray-600)', fontWeight: 500 }}>{m.to_area_name || '—'}</td>
                      <td style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{m.responsible_name || '—'}</td>
                      <td style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{m.user_name}</td>
                      <td style={{ fontSize: 12, color: 'var(--gray-400)', maxWidth: 140 }}>{m.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {modal && (
        <MovModal type={modal} areas={areas} users={users}
          onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />
      )}
    </>
  );
};

export default MovementsPage;
