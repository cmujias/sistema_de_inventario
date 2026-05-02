import React, { useState, useEffect, useCallback, useRef } from 'react';
import { loansAPI, areasAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Plus, Check, X, RotateCcw, AlertTriangle, Search, Link2, Package } from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import toast from 'react-hot-toast';

const statusBadge = { pendiente:'badge-amber', aprobado:'badge-blue', activo:'badge-green', devuelto:'badge-gray', rechazado:'badge-red', vencido:'badge-red' };
const statusLabel = { pendiente:'Pendiente', aprobado:'Aprobado', activo:'Activo', devuelto:'Devuelto', rechazado:'Rechazado', vencido:'Vencido' };

// ── Asset picker panel ────────────────────────────────────────
const AssetPicker = ({ areaId, selected, onSelect }) => {
  const [assets, setAssets] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!areaId) { setAssets([]); return; }
    setLoading(true);
    loansAPI.getAreaAssets(areaId, q)
      .then(r => setAssets(r.data))
      .catch(() => setAssets([]))
      .finally(() => setLoading(false));
  }, [areaId, q]);

  if (!areaId) return (
    <div style={{ background:'var(--gray-50)', borderRadius:8, padding:'20px', textAlign:'center', color:'var(--gray-400)', fontSize:13, border:'1px dashed var(--gray-200)' }}>
      Selecciona primero el área que presta
    </div>
  );

  return (
    <div style={{ border:'1px solid var(--gray-200)', borderRadius:8, overflow:'hidden' }}>
      <div style={{ padding:'10px 12px', borderBottom:'1px solid var(--gray-100)', background:'var(--gray-50)' }}>
        <div style={{ position:'relative' }}>
          <Search size={14} style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'var(--gray-400)' }}/>
          <input
            className="form-control"
            style={{ paddingLeft:32, fontSize:13, height:36 }}
            placeholder="Buscar activo por nombre, código o marca..."
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </div>
      </div>
      <div style={{ maxHeight:200, overflowY:'auto' }}>
        {loading ? (
          <div style={{ padding:16, textAlign:'center' }}><div className="spinner" style={{ width:20, height:20, margin:'0 auto' }}/></div>
        ) : assets.length === 0 ? (
          <div style={{ padding:16, textAlign:'center', color:'var(--gray-400)', fontSize:13 }}>
            {q ? 'Sin resultados' : 'No hay activos disponibles en esta área'}
          </div>
        ) : assets.map(a => (
          <div key={a.id}
            onClick={() => onSelect(a)}
            style={{
              display:'flex', alignItems:'center', gap:10, padding:'10px 14px',
              borderBottom:'1px solid var(--gray-50)', cursor:'pointer',
              background: selected?.id === a.id ? '#eff6ff' : 'white',
              transition:'background .15s'
            }}
            onMouseEnter={e => { if (selected?.id !== a.id) e.currentTarget.style.background='var(--gray-50)'; }}
            onMouseLeave={e => { if (selected?.id !== a.id) e.currentTarget.style.background='white'; }}
          >
            <div style={{ width:34, height:34, borderRadius:6, background:'var(--gray-100)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              {a.image_url
                ? <img src={a.image_url} alt="" style={{ width:34, height:34, borderRadius:6, objectFit:'cover' }}/>
                : <Package size={16} color="var(--gray-400)"/>
              }
            </div>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontWeight:600, fontSize:13, color:'var(--gray-800)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{a.name}</div>
              <div style={{ fontSize:11, color:'var(--gray-400)' }}>{a.code}{a.brand ? ` · ${a.brand}` : ''}{a.model ? ` ${a.model}` : ''}</div>
            </div>
            <div style={{ textAlign:'right', flexShrink:0 }}>
              <span className="badge badge-green" style={{ fontSize:11 }}>×{a.available_qty}</span>
            </div>
            {selected?.id === a.id && <Check size={15} color="var(--primary)" style={{ flexShrink:0 }}/>}
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Loan creation modal ───────────────────────────────────────
const LoanModal = ({ areas, onClose, onSaved }) => {
  const { user } = useAuth();
  const isAreaRole = user?.role === 'area';

  // Convert Date to local datetime-local string (for input min=)
  const toLocalISO = (d) => { const off = d.getTimezoneOffset(); const local = new Date(d.getTime() - off * 60000); return local.toISOString().slice(0, 16); };
  // Convert datetime-local string (local time) to UTC ISO string for the backend
  const localToUTC = (s) => s ? new Date(s).toISOString() : s;
  const nowISO = toLocalISO(new Date());

  // If role='area', pre-set to_area_id to their area (they are the RECEIVER)
  const defaultToArea = isAreaRole ? String(user.area_id || '') : '';

  const [form, setForm] = useState({
    asset_id:'', from_area_id:'', to_area_id: defaultToArea,
    quantity:1, start_date:'', end_date:'', purpose:'', notes:'', include_peripherals: false
  });
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [peripherals, setPeripherals] = useState([]);
  const [saving, setSaving] = useState(false);

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleAssetSelect = async (asset) => {
    setSelectedAsset(asset);
    f('asset_id', asset ? asset.id : '');
    if (asset && form.from_area_id) {
      const res = await loansAPI.getAssetPeripherals(asset.id, form.from_area_id);
      setPeripherals(res.data);
    } else {
      setPeripherals([]);
    }
  };

  const handleFromAreaChange = (areaId) => {
    f('from_area_id', areaId);
    // Reset asset selection when source area changes
    setSelectedAsset(null);
    f('asset_id', '');
    setPeripherals([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await loansAPI.create({
        ...form,
        start_date: localToUTC(form.start_date),
        end_date: localToUTC(form.end_date),
      });
      toast.success('Solicitud enviada. Pendiente de aprobación.');
      onSaved();
    } catch (e) { toast.error(e.response?.data?.error || 'Error'); }
    finally { setSaving(false); }
  };

  // 'area' role: to_area is locked to their area; they pick any other area as source
  // admin/almacen: full freedom
  const fromAreas = isAreaRole
    ? areas.filter(a => String(a.id) !== defaultToArea)   // can't borrow from themselves
    : areas;
  const toAreas = isAreaRole
    ? areas.filter(a => String(a.id) === defaultToArea)   // locked to their own area
    : areas.filter(a => String(a.id) !== form.from_area_id);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <span className="modal-title">Nueva Solicitud de Préstamo</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ maxHeight:'75vh', overflowY:'auto' }}>

            {/* Area selection */}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Área que presta (origen)</label>
                <select className="form-control form-select" value={form.from_area_id} onChange={e => handleFromAreaChange(e.target.value)} required>
                  <option value="">Seleccionar área de origen...</option>
                  {fromAreas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label required">Área que recibe (tu área)</label>
                {isAreaRole ? (
                  <input
                    className="form-control"
                    value={areas.find(a => String(a.id) === defaultToArea)?.name || 'Tu área'}
                    disabled
                    style={{ background:'var(--gray-50)', color:'var(--gray-500)', cursor:'not-allowed' }}
                  />
                ) : (
                  <select className="form-control form-select" value={form.to_area_id} onChange={e => f('to_area_id', e.target.value)} required>
                    <option value="">Seleccionar...</option>
                    {toAreas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                )}
              </div>
            </div>

            {/* Asset picker */}
            <div className="form-group">
              <label className="form-label required">Activo a prestar</label>
              <AssetPicker
                areaId={form.from_area_id}
                selected={selectedAsset}
                onSelect={handleAssetSelect}
              />
              {selectedAsset && (
                <div style={{ marginTop:8, padding:'8px 12px', background:'#eff6ff', borderRadius:6, border:'1px solid #bfdbfe', display:'flex', alignItems:'center', gap:8, fontSize:13 }}>
                  <Check size={14} color="var(--primary)"/>
                  <span><strong>{selectedAsset.name}</strong> — {selectedAsset.code}</span>
                  <button type="button" onClick={() => handleAssetSelect(null)} style={{ marginLeft:'auto', background:'none', border:'none', cursor:'pointer', color:'var(--gray-400)' }}><X size={13}/></button>
                </div>
              )}
            </div>

            {/* Peripherals */}
            {selectedAsset && peripherals.length > 0 && (
              <div style={{ background:'#eff6ff', borderRadius:8, padding:'12px 14px', marginBottom:16, border:'1px solid #bfdbfe' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                  <span style={{ fontSize:13, fontWeight:700, color:'var(--primary-light)', display:'flex', alignItems:'center', gap:6 }}>
                    <Link2 size={14}/> Periféricos asociados
                  </span>
                  <label style={{ display:'flex', alignItems:'center', gap:7, cursor:'pointer', fontSize:13, fontWeight:600, color:'var(--primary-light)' }}>
                    <input type="checkbox" checked={form.include_peripherals} onChange={e => f('include_peripherals', e.target.checked)} style={{ width:16, height:16 }}/>
                    Incluir en el préstamo
                  </label>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(180px, 1fr))', gap:8 }}>
                  {peripherals.map((p, i) => (
                    <div key={i} style={{ background: form.include_peripherals ? 'white' : 'rgba(255,255,255,0.6)', borderRadius:7, padding:'8px 10px', border:`1px solid ${form.include_peripherals ? '#93c5fd' : '#e5e7eb'}` }}>
                      <span className="badge badge-teal" style={{ fontSize:10 }}>{p.relation_type}</span>
                      <div style={{ fontSize:12.5, fontWeight:600 }}>{p.name}</div>
                      <code style={{ fontSize:11, color:'var(--gray-400)' }}>{p.code}</code>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label required">Cantidad</label>
              <input className="form-control" type="number" min="1" value={form.quantity} onChange={e => f('quantity', parseInt(e.target.value))} required/>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Fecha y hora de inicio</label>
                <input className="form-control" type="datetime-local" min={nowISO} value={form.start_date} onChange={e => f('start_date', e.target.value)} required/>
              </div>
              <div className="form-group">
                <label className="form-label required">Fecha y hora de devolución</label>
                <input className="form-control" type="datetime-local" min={form.start_date || nowISO} value={form.end_date} onChange={e => f('end_date', e.target.value)} required/>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label required">Propósito del préstamo</label>
              <input className="form-control" value={form.purpose} onChange={e => f('purpose', e.target.value)} placeholder="Reunión, evento, trabajo temporal..." required/>
            </div>
            <div className="form-group">
              <label className="form-label">Notas adicionales</label>
              <textarea className="form-control" rows={2} value={form.notes} onChange={e => f('notes', e.target.value)}/>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={saving || !form.asset_id}>
              {saving ? 'Enviando...' : 'Enviar Solicitud'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Return modal ──────────────────────────────────────────────
const ReturnModal = ({ loan, onClose, onSaved }) => {
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await loansAPI.returnLoan(loan.id, { return_notes: notes }); toast.success('Devolución registrada'); onSaved(); }
    catch (e) { toast.error(e.response?.data?.error || 'Error'); }
    finally { setSaving(false); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth:440 }}>
        <div className="modal-header"><span className="modal-title">Registrar Devolución</span><button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18}/></button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="alert alert-info" style={{ marginBottom:14 }}>
              El activo <strong>{loan.asset_name}</strong> regresará al área <strong>{loan.from_area_name}</strong>
              {loan.include_peripherals ? <><br/><span style={{fontSize:12,marginTop:4,display:'block'}}><Link2 size={11}/> Los periféricos también retornan.</span></> : null}
            </div>
            <div className="form-group">
              <label className="form-label">Observaciones de devolución</label>
              <textarea className="form-control" rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Estado del equipo al retornar..."/>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-success" disabled={saving}>{saving ? 'Procesando...' : 'Confirmar Devolución'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const RejectModal = ({ loan, onClose, onSaved }) => {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await loansAPI.reject(loan.id, { rejection_reason: reason }); toast.success('Solicitud rechazada'); onSaved(); }
    catch (e) { toast.error(e.response?.data?.error || 'Error'); }
    finally { setSaving(false); }
  };
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth:440 }}>
        <div className="modal-header"><span className="modal-title">Rechazar Solicitud</span><button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18}/></button></div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label required">Motivo del rechazo</label>
              <textarea className="form-control" rows={3} value={reason} onChange={e => setReason(e.target.value)} required placeholder="Motivo..."/>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-danger" disabled={saving}>{saving ? 'Procesando...' : 'Rechazar'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Main page ─────────────────────────────────────────────────
const LoansPage = () => {
  const { isAlmacen } = useAuth();
  const [loans, setLoans] = useState([]);
  const [alerts, setAlerts] = useState({ expiring:[], overdue:[], pending:[] });
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [returnModal, setReturnModal] = useState(null);
  const [rejectModal, setRejectModal] = useState(null);
  const [filters, setFilters] = useState({ status:'' });
  const [tab, setTab] = useState('todos');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, alertRes, arRes] = await Promise.all([
        loansAPI.getAll(filters), loansAPI.getAlerts(), areasAPI.getAll()
      ]);
      setLoans(lRes.data); setAlerts(alertRes.data); setAreas(arRes.data);
    } catch { toast.error('Error cargando préstamos'); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async (loan) => {
    try { await loansAPI.approve(loan.id); toast.success('Préstamo aprobado'); load(); }
    catch (e) { toast.error(e.response?.data?.error || 'Error'); }
  };
  const handleActivate = async (loan) => {
    try { await loansAPI.activate(loan.id); toast.success('Préstamo activado'); load(); }
    catch (e) { toast.error(e.response?.data?.error || 'Error'); }
  };

  // Dates are stored as UTC in the backend; display in local time
  const fmtDate = (d) => { try { if (!d) return '—'; return format(new Date(d), 'dd/MM/yyyy HH:mm'); } catch { return '—'; } };
  const getDaysLeft = (d) => { try { return differenceInDays(new Date(d), new Date()); } catch { return 0; } };

  const displayLoans = tab === 'alertas'
    ? [...(alerts.expiring||[]), ...(alerts.overdue||[]), ...(alerts.pending||[])]
    : loans.filter(l => !filters.status || l.status === filters.status);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Préstamos</h2>
          <p>
            {(alerts.expiring?.length||0)>0 && <span style={{color:'var(--warning)'}}>⚠ {alerts.expiring.length} vencen pronto · </span>}
            {(alerts.overdue?.length||0)>0 && <span style={{color:'var(--danger)'}}>🔴 {alerts.overdue.length} vencidos · </span>}
            {(alerts.pending?.length||0)>0 && <span style={{color:'var(--primary-light)'}}>📋 {alerts.pending.length} por aprobar</span>}
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal(true)}><Plus size={16}/> Nueva Solicitud</button>
      </div>

      <div className="page-body">
        {((alerts.expiring?.length||0)>0 || (alerts.overdue?.length||0)>0) && (
          <div style={{ display:'flex', gap:10, marginBottom:16, flexWrap:'wrap' }}>
            {(alerts.expiring?.length||0)>0 && <div className="alert alert-warning" style={{ flex:1, minWidth:280 }}><AlertTriangle size={15} style={{ flexShrink:0 }}/><span><strong>{alerts.expiring.length}</strong> préstamo(s) vencen en las próximas 48 horas</span></div>}
            {(alerts.overdue?.length||0)>0 && <div className="alert alert-error" style={{ flex:1, minWidth:280 }}><AlertTriangle size={15} style={{ flexShrink:0 }}/><span><strong>{alerts.overdue.length}</strong> préstamo(s) vencidos sin devolución</span></div>}
          </div>
        )}

        <div className="card">
          <div className="card-header">
            <div className="tabs" style={{ margin:0, flex:1, borderBottom:'none' }}>
              <div className={`tab ${tab==='todos'?'active':''}`} onClick={() => setTab('todos')}>Todos</div>
              <div className={`tab ${tab==='alertas'?'active':''}`} onClick={() => setTab('alertas')}>
                ⚠ Alertas {((alerts.expiring?.length||0)+(alerts.overdue?.length||0)+(alerts.pending?.length||0))>0 && <span style={{ background:'var(--danger)', color:'white', fontSize:11, borderRadius:10, padding:'1px 7px', marginLeft:5 }}>{(alerts.expiring?.length||0)+(alerts.overdue?.length||0)+(alerts.pending?.length||0)}</span>}
              </div>
            </div>
            {tab==='todos' && (
              <select className="filter-select" value={filters.status} onChange={e => setFilters({ status: e.target.value })}>
                <option value="">Todos los estados</option>
                {Object.entries(statusLabel).map(([k,l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            )}
          </div>

          {loading ? <div className="loading"><div className="spinner"/></div> : (
            <div className="table-container">
              <table>
                <thead><tr><th>#</th><th>Activo</th><th>De / Hacia</th><th>Cant.</th><th>Inicio</th><th>Vence</th><th>Estado</th><th>Solicitante</th><th>Propósito</th><th>Acciones</th></tr></thead>
                <tbody>
                  {displayLoans.length === 0 ? (
                    <tr><td colSpan={10} style={{ textAlign:'center', padding:40, color:'var(--gray-400)' }}>Sin préstamos</td></tr>
                  ) : displayLoans.map(l => {
                    const daysLeft = l.status==='activo' ? getDaysLeft(l.end_date) : null;
                    const expiring = daysLeft !== null && daysLeft <= 2 && daysLeft >= 0;
                    const overdue = l.status === 'vencido';
                    return (
                      <tr key={l.id} style={{ background: overdue?'#fef2f2' : expiring?'#fffbeb' : 'transparent' }}>
                        <td style={{ fontWeight:700, color:'var(--gray-400)', fontSize:12 }}>#{l.id}</td>
                        <td>
                          <div style={{ fontWeight:600, fontSize:13 }}>{l.asset_name}</div>
                          <code style={{ fontSize:11, color:'var(--gray-400)' }}>{l.asset_code}</code>
                        </td>
                        <td style={{ fontSize:12.5 }}>
                          <div style={{ color:'var(--gray-500)' }}>{l.from_area_name}</div>
                          <div style={{ color:'var(--primary-light)', fontWeight:600 }}>→ {l.to_area_name}</div>
                        </td>
                        <td style={{ textAlign:'center', fontWeight:700 }}>{l.quantity}</td>
                        <td style={{ fontSize:12.5, whiteSpace:'nowrap' }}>{fmtDate(l.start_date)}</td>
                        <td style={{ fontSize:12.5, whiteSpace:'nowrap' }}>
                          <div style={{ color: overdue?'var(--danger)':expiring?'var(--warning)':'inherit', fontWeight: (overdue||expiring)?700:'normal' }}>{fmtDate(l.end_date)}</div>
                          {daysLeft!==null && daysLeft>=0 && <div style={{ fontSize:11, color:'var(--gray-400)' }}>{daysLeft===0?'Hoy':daysLeft===1?'Mañana':`${daysLeft}d`}</div>}
                        </td>
                        <td><span className={`badge ${statusBadge[l.status]}`}>{statusLabel[l.status]}</span></td>
                        <td style={{ fontSize:12.5, color:'var(--gray-500)' }}>{l.requested_by_name}</td>
                        <td style={{ fontSize:12, color:'var(--gray-500)', maxWidth:130 }}>{l.purpose||'—'}</td>
                        <td>
                          <div className="table-actions">
                            {isAlmacen() && l.status==='pendiente' && <>
                              <button className="btn btn-success btn-sm" onClick={() => handleApprove(l)}><Check size={13}/> Aprobar</button>
                              <button className="btn btn-danger btn-sm" onClick={() => setRejectModal(l)}><X size={13}/></button>
                            </>}
                            {isAlmacen() && l.status==='aprobado' && <button className="btn btn-primary btn-sm" onClick={() => handleActivate(l)}>Activar</button>}
                            {isAlmacen() && (l.status==='activo'||l.status==='vencido') && (
                              <button className="btn btn-warning btn-sm" onClick={() => setReturnModal(l)}><RotateCcw size={13}/> Devolver</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {modal && <LoanModal areas={areas} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }}/>}
      {returnModal && <ReturnModal loan={returnModal} onClose={() => setReturnModal(null)} onSaved={() => { setReturnModal(null); load(); }}/>}
      {rejectModal && <RejectModal loan={rejectModal} onClose={() => setRejectModal(null)} onSaved={() => { setRejectModal(null); load(); }}/>}
    </>
  );
};
export default LoansPage;
