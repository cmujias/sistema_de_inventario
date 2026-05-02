import React, { useState, useEffect, useCallback } from 'react';
import { maintenanceAPI, assetsAPI, areasAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Plus, Edit, X, CheckCircle, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const statusBadge = { programado:'badge-blue', en_proceso:'badge-amber', completado:'badge-green', cancelado:'badge-gray' };
const typeBadge = { preventivo:'badge-blue', correctivo:'badge-amber' };

const MaintModal = ({ maint, assets, areas, onClose, onSaved }) => {
  const [form, setForm] = useState({
    asset_id: maint?.asset_id||'', type: maint?.type||'preventivo',
    scheduled_date: maint?.scheduled_date?.split('T')[0]||'',
    description: maint?.description||'', technician: maint?.technician||'',
    cost: maint?.cost||'', area_id: maint?.area_id||'', next_date: maint?.next_date||'',
    status: maint?.status||'programado', result: maint?.result||'',
    completed_date: maint?.completed_date?.split('T')[0]||'',
  });
  // Campos personalizables adicionales
  const [customFields, setCustomFields] = useState(
    maint?.custom_fields || [{ key:'', value:'' }]
  );
  const [saving, setSaving] = useState(false);
  const f = (k,v) => setForm(p=>({...p,[k]:v}));

  const addCustomField = () => setCustomFields(cf => [...cf, { key:'', value:'' }]);
  const removeCustomField = (i) => setCustomFields(cf => cf.filter((_,idx)=>idx!==i));
  const updateCustomField = (i, field, val) => setCustomFields(cf => cf.map((c,idx) => idx===i ? {...c,[field]:val} : c));

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const payload = { ...form, custom_fields: customFields.filter(cf => cf.key.trim()) };
      if (maint) await maintenanceAPI.update(maint.id, payload);
      else await maintenanceAPI.create(payload);
      toast.success(maint ? 'Mantenimiento actualizado' : 'Mantenimiento programado');
      onSaved();
    } catch (e) { toast.error(e.response?.data?.error||'Error'); }
    finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <span className="modal-title">{maint?'Actualizar Mantenimiento':'Programar Mantenimiento'}</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{maxHeight:'68vh',overflowY:'auto'}}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Activo</label>
                <select className="form-control form-select" value={form.asset_id} onChange={e=>f('asset_id',e.target.value)} required disabled={!!maint}>
                  <option value="">Seleccionar activo...</option>
                  {assets.map(a=><option key={a.id} value={a.id}>[{a.code}] {a.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label required">Tipo</label>
                <select className="form-control form-select" value={form.type} onChange={e=>f('type',e.target.value)}>
                  <option value="preventivo">Preventivo</option>
                  <option value="correctivo">Correctivo</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label required">Descripción / Trabajo a realizar</label>
              <textarea className="form-control" rows={2} value={form.description} onChange={e=>f('description',e.target.value)} required/>
            </div>
            <div className="form-row-3">
              <div className="form-group">
                <label className="form-label">Fecha programada</label>
                <input className="form-control" type="date" value={form.scheduled_date} onChange={e=>f('scheduled_date',e.target.value)}/>
              </div>
              <div className="form-group">
                <label className="form-label">Técnico responsable</label>
                <input className="form-control" value={form.technician} onChange={e=>f('technician',e.target.value)}/>
              </div>
              <div className="form-group">
                <label className="form-label">Costo ($)</label>
                <input className="form-control" type="number" value={form.cost} onChange={e=>f('cost',e.target.value)}/>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Área del activo</label>
                <select className="form-control form-select" value={form.area_id} onChange={e=>f('area_id',e.target.value)}>
                  <option value="">Sin área específica</option>
                  {areas.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Próximo mantenimiento</label>
                <input className="form-control" type="date" value={form.next_date} onChange={e=>f('next_date',e.target.value)}/>
              </div>
            </div>

            {/* Campos personalizables */}
            <div style={{background:'var(--gray-50)',borderRadius:8,padding:'14px',border:'1px solid var(--gray-200)',marginBottom:16}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
                <span style={{fontSize:13,fontWeight:600,color:'var(--gray-700)'}}>Campos Adicionales Personalizables</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addCustomField}><Plus size={13}/> Agregar campo</button>
              </div>
              {customFields.map((cf, i) => (
                <div key={i} style={{display:'grid',gridTemplateColumns:'1fr 2fr auto',gap:8,marginBottom:8,alignItems:'center'}}>
                  <input className="form-control" placeholder="Nombre del campo" value={cf.key} onChange={e=>updateCustomField(i,'key',e.target.value)} style={{fontSize:12.5}}/>
                  <input className="form-control" placeholder="Valor" value={cf.value} onChange={e=>updateCustomField(i,'value',e.target.value)} style={{fontSize:12.5}}/>
                  <button type="button" className="btn btn-ghost btn-icon btn-sm" style={{color:'var(--danger)'}} onClick={()=>removeCustomField(i)}><Trash2 size={13}/></button>
                </div>
              ))}
              <p style={{fontSize:11.5,color:'var(--gray-400)',marginTop:6}}>Ej: "Componente reemplazado" → "Ventilador CPU", "Número de ticket" → "TKT-1234"</p>
            </div>

            {maint&&(
              <>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Estado</label>
                    <select className="form-control form-select" value={form.status} onChange={e=>f('status',e.target.value)}>
                      <option value="programado">Programado</option>
                      <option value="en_proceso">En Proceso</option>
                      <option value="completado">Completado</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Fecha de completado</label>
                    <input className="form-control" type="date" value={form.completed_date} onChange={e=>f('completed_date',e.target.value)}/>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Resultado / Observaciones</label>
                  <textarea className="form-control" rows={2} value={form.result} onChange={e=>f('result',e.target.value)}/>
                </div>
              </>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving?'Guardando...':maint?'Actualizar':'Programar'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const MaintenancePage = () => {
  const { isAlmacen } = useAuth();
  const [records, setRecords] = useState([]);
  const [assets, setAssets] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [filters, setFilters] = useState({ status:'', type:'' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, aRes, arRes] = await Promise.all([maintenanceAPI.getAll(filters), assetsAPI.getAll({}), areasAPI.getAll()]);
      setRecords(mRes.data); setAssets(aRes.data); setAreas(arRes.data);
    } catch { toast.error('Error cargando datos'); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const pending = records.filter(r => r.status==='programado'||r.status==='en_proceso').length;

  return (
    <>
      <div className="page-header">
        <div><h2>Mantenimiento</h2><p>{pending>0?<span style={{color:'var(--warning)'}}>⚠ {pending} pendientes</span>:'Sin pendientes'}</p></div>
        {isAlmacen()&&<button className="btn btn-primary" onClick={()=>setModal({})}><Plus size={16}/> Programar Mantenimiento</button>}
      </div>
      <div className="page-body">
        <div className="card">
          <div className="card-header">
            <div className="filters-bar" style={{margin:0}}>
              <select className="filter-select" value={filters.type} onChange={e=>setFilters({...filters,type:e.target.value})}>
                <option value="">Todos los tipos</option>
                <option value="preventivo">Preventivo</option>
                <option value="correctivo">Correctivo</option>
              </select>
              <select className="filter-select" value={filters.status} onChange={e=>setFilters({...filters,status:e.target.value})}>
                <option value="">Todos los estados</option>
                <option value="programado">Programado</option>
                <option value="en_proceso">En Proceso</option>
                <option value="completado">Completado</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </div>
          </div>
          {loading?<div className="loading"><div className="spinner"/></div>:(
            <div className="table-container"><table>
              <thead><tr><th>Tipo</th><th>Activo</th><th>Descripción</th><th>Estado</th><th>Fecha Prog.</th><th>Técnico</th><th>Costo</th><th>Siguiente</th><th>Acciones</th></tr></thead>
              <tbody>
                {records.length===0?<tr><td colSpan={9} style={{textAlign:'center',padding:40,color:'var(--gray-400)'}}>Sin registros de mantenimiento</td></tr>
                :records.map(m=>(
                  <tr key={m.id}>
                    <td><span className={`badge ${typeBadge[m.type]}`}>{m.type}</span></td>
                    <td>
                      <div style={{fontWeight:600,fontSize:13}}>{m.asset_name}</div>
                      <code style={{fontSize:11,color:'var(--gray-400)'}}>{m.asset_code}</code>
                    </td>
                    <td style={{fontSize:12.5,color:'var(--gray-600)',maxWidth:180}}>{m.description}</td>
                    <td><span className={`badge ${statusBadge[m.status]}`}>{m.status.replace('_',' ')}</span></td>
                    <td style={{fontSize:12.5,whiteSpace:'nowrap'}}>{m.scheduled_date?format(new Date(m.scheduled_date),'dd/MM/yyyy'):'—'}</td>
                    <td style={{fontSize:12.5,color:'var(--gray-600)'}}>{m.technician||'—'}</td>
                    <td style={{fontSize:12.5}}>{m.cost?`$${Number(m.cost).toLocaleString()}`:'—'}</td>
                    <td style={{fontSize:12.5,color:m.next_date&&new Date(m.next_date)<new Date()?'var(--danger)':'var(--gray-600)'}}>
                      {m.next_date?format(new Date(m.next_date),'dd/MM/yyyy'):'—'}
                    </td>
                    <td>
                      {isAlmacen()&&m.status!=='cancelado'&&(
                        <div className="table-actions">
                          <button className="btn btn-ghost btn-icon btn-sm" title="Actualizar" onClick={()=>setModal(m)}><Edit size={14}/></button>
                          {m.status!=='completado'&&(
                            <button className="btn btn-ghost btn-icon btn-sm" title="Completar" style={{color:'var(--success)'}}
                              onClick={async()=>{ try{ await maintenanceAPI.update(m.id,{...m,status:'completado',completed_date:new Date().toISOString().split('T')[0]}); toast.success('Completado'); load(); }catch{ toast.error('Error'); } }}>
                              <CheckCircle size={14}/>
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </div>
      </div>
      {modal&&<MaintModal maint={modal.id?modal:null} assets={assets} areas={areas} onClose={()=>setModal(null)} onSaved={()=>{setModal(null);load();}}/>}
    </>
  );
};
export default MaintenancePage;
