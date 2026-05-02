import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { assetsAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ArrowLeft, Printer, MapPin, Clock, Wrench, Cpu, Link2, Plus, Trash2, Save, X, ImageOff } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const conditionBadge = { nuevo:'badge-blue', bueno:'badge-green', regular:'badge-amber', malo:'badge-red', baja:'badge-gray' };
const movColors = { entrada:'badge-green', asignacion:'badge-blue', transferencia:'badge-purple', devolucion:'badge-amber', baja:'badge-red', ajuste:'badge-gray', prestamo:'badge-teal', retorno_prestamo:'badge-teal' };
const movLabels = { entrada:'Entrada', asignacion:'Asignación', transferencia:'Transferencia', devolucion:'Devolución', baja:'Baja', ajuste:'Ajuste', prestamo:'Préstamo', retorno_prestamo:'Retorno Préstamo' };
const fmtDate = (d) => { try { return d ? format(new Date(d),'dd/MM/yyyy HH:mm') : '—'; } catch { return '—'; } };
const fmtShort = (d) => { try { return d ? format(new Date(d),'dd/MM/yyyy') : '—'; } catch { return '—'; } };

// Specs tab
const SpecsTab = ({ assetId, isAlmacen }) => {
  const [specs, setSpecs] = useState([]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    assetsAPI.getSpecs(assetId).then(r => { setSpecs(r.data); setDraft(r.data.map(s=>({...s}))); });
  }, [assetId]);

  useEffect(() => { load(); }, [load]);

  const addRow = () => setDraft(d => [...d, { id: `new-${Date.now()}`, spec_key:'', spec_value:'', display_order: d.length }]);
  const removeRow = (idx) => setDraft(d => d.filter((_,i) => i !== idx));
  const updateRow = (idx, field, val) => setDraft(d => d.map((r,i) => i===idx ? {...r,[field]:val} : r));

  const save = async () => {
    setSaving(true);
    try {
      await assetsAPI.saveSpecs(assetId, draft.filter(s => s.spec_key.trim()));
      toast.success('Especificaciones guardadas');
      setEditing(false); load();
    } catch { toast.error('Error al guardar'); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
        <p style={{fontSize:13,color:'var(--gray-500)'}}>Especificaciones técnicas personalizables del equipo</p>
        {isAlmacen() && !editing && <button className="btn btn-primary btn-sm" onClick={() => { setDraft(specs.map(s=>({...s}))); setEditing(true); }}><Cpu size={13}/> Editar Specs</button>}
        {editing && <div style={{display:'flex',gap:8}}><button className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancelar</button><button className="btn btn-success btn-sm" onClick={save} disabled={saving}><Save size={13}/> {saving?'Guardando...':'Guardar'}</button></div>}
      </div>

      {editing ? (
        <div>
          {draft.map((row, idx) => (
            <div key={idx} style={{display:'grid',gridTemplateColumns:'1fr 2fr auto',gap:8,marginBottom:8,alignItems:'center'}}>
              <input className="form-control" placeholder="Especificación (ej: RAM)" value={row.spec_key} onChange={e => updateRow(idx,'spec_key',e.target.value)}/>
              <input className="form-control" placeholder="Valor (ej: 16 GB DDR4)" value={row.spec_value} onChange={e => updateRow(idx,'spec_value',e.target.value)}/>
              <button className="btn btn-ghost btn-icon btn-sm" style={{color:'var(--danger)'}} onClick={() => removeRow(idx)}><Trash2 size={14}/></button>
            </div>
          ))}
          <button className="btn btn-secondary btn-sm" onClick={addRow}><Plus size={13}/> Agregar especificación</button>
        </div>
      ) : (
        specs.length === 0 ? (
          <div className="empty-state"><Cpu size={32}/><h3>Sin especificaciones</h3><p>{isAlmacen()?'Haz clic en "Editar Specs" para agregar':'No se han registrado especificaciones técnicas'}</p></div>
        ) : (
          <div className="table-container"><table>
            <thead><tr><th>Especificación</th><th>Valor / Detalle</th></tr></thead>
            <tbody>{specs.map(s => <tr key={s.id}><td style={{fontWeight:600,width:'35%'}}>{s.spec_key}</td><td>{s.spec_value||'—'}</td></tr>)}</tbody>
          </table></div>
        )
      )}
    </div>
  );
};

// Associations tab
const AssociationsTab = ({ assetId, isAlmacen }) => {
  const [data, setData] = useState({ children:[], parents:[] });
  const [allAssets, setAllAssets] = useState([]);
  const [form, setForm] = useState({ child_asset_id:'', relation_type:'Periférico', notes:'' });
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    assetsAPI.getAssociations(assetId).then(r => setData(r.data));
  }, [assetId]);

  useEffect(() => { load(); assetsAPI.getAll({}).then(r => setAllAssets(r.data.filter(a => a.id !== parseInt(assetId)))); }, [load, assetId]);

  const handleAdd = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await assetsAPI.addAssociation(assetId, form); toast.success('Periférico asociado'); setAdding(false); setForm({child_asset_id:'',relation_type:'Periférico',notes:''}); load(); }
    catch (e) { toast.error(e.response?.data?.error||'Error'); }
    finally { setSaving(false); }
  };

  const handleRemove = async (assocId) => {
    if (!window.confirm('¿Quitar esta asociación?')) return;
    try { await assetsAPI.removeAssociation(assetId, assocId); toast.success('Asociación eliminada'); load(); }
    catch { toast.error('Error'); }
  };

  const relationTypes = ['Monitor','Mouse','Teclado','Bocina','Webcam','Headset','Impresora','Escáner','Hub USB','Disco Externo','Otro periférico'];

  return (
    <div>
      {data.parents.length > 0 && (
        <div className="alert alert-info" style={{marginBottom:16}}>
          <Link2 size={15} style={{flexShrink:0}}/>
          <span>Este activo está asociado como periférico de: <strong>{data.parents.map(p=>p.name).join(', ')}</strong></span>
        </div>
      )}

      <div style={{display:'flex',justifyContent:'space-between',marginBottom:14}}>
        <p style={{fontSize:13,color:'var(--gray-500)'}}>{data.children.length} periférico(s) asociado(s)</p>
        {isAlmacen() && <button className="btn btn-primary btn-sm" onClick={() => setAdding(!adding)}><Plus size={13}/> Asociar periférico</button>}
      </div>

      {adding && (
        <form onSubmit={handleAdd} style={{background:'var(--gray-50)',padding:16,borderRadius:8,marginBottom:16,border:'1px solid var(--gray-200)'}}>
          <div style={{display:'grid',gridTemplateColumns:'2fr 1fr 1fr auto',gap:10,alignItems:'flex-end'}}>
            <div className="form-group" style={{margin:0}}>
              <label className="form-label required">Activo / Periférico</label>
              <select className="form-control form-select" value={form.child_asset_id} onChange={e => setForm(f=>({...f,child_asset_id:e.target.value}))} required>
                <option value="">Seleccionar...</option>
                {allAssets.map(a => <option key={a.id} value={a.id}>[{a.code}] {a.name} {a.brand?`(${a.brand})`:''}</option>)}
              </select>
            </div>
            <div className="form-group" style={{margin:0}}>
              <label className="form-label">Tipo</label>
              <select className="form-control form-select" value={form.relation_type} onChange={e => setForm(f=>({...f,relation_type:e.target.value}))}>
                {relationTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="form-group" style={{margin:0}}>
              <label className="form-label">Notas</label>
              <input className="form-control" value={form.notes} onChange={e => setForm(f=>({...f,notes:e.target.value}))} placeholder="Opcional"/>
            </div>
            <div style={{display:'flex',gap:6}}>
              <button type="submit" className="btn btn-success btn-sm" disabled={saving}><Save size={13}/></button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAdding(false)}><X size={13}/></button>
            </div>
          </div>
        </form>
      )}

      {data.children.length === 0 ? (
        <div className="empty-state"><Link2 size={32}/><h3>Sin periféricos</h3><p>No hay equipos asociados a este activo</p></div>
      ) : (
        <div className="table-container"><table>
          <thead><tr><th>Tipo</th><th>Código</th><th>Nombre</th><th>Marca/Modelo</th><th>N° Serie</th><th>Condición</th><th>Acciones</th></tr></thead>
          <tbody>
            {data.children.map(c => (
              <tr key={c.id}>
                <td><span className="badge badge-teal">{c.relation_type}</span></td>
                <td><code style={{fontSize:11.5,background:'var(--gray-100)',padding:'2px 6px',borderRadius:4}}>{c.code}</code></td>
                <td style={{fontWeight:600,fontSize:13}}>{c.name}</td>
                <td style={{fontSize:12.5,color:'var(--gray-500)'}}>{c.brand||''} {c.model||''}</td>
                <td style={{fontSize:12,color:'var(--gray-400)'}}>{c.serial_number||'—'}</td>
                <td><span className={`badge ${conditionBadge[c.condition]}`}>{c.condition}</span></td>
                <td>{isAlmacen()&&<button className="btn btn-ghost btn-icon btn-sm" style={{color:'var(--danger)'}} onClick={() => handleRemove(c.id)}><Trash2 size={14}/></button>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  );
};

const AssetDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAlmacen } = useAuth();
  const [asset, setAsset] = useState(null);
  const [tab, setTab] = useState('ubicacion');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    assetsAPI.getOne(id).then(r => setAsset(r.data))
      .catch(() => { toast.error('Activo no encontrado'); navigate('/assets'); })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  if (loading) return <div className="loading"><div className="spinner"/></div>;
  if (!asset) return null;

  const totalStock = asset.inventory?.reduce((s,i) => s+i.quantity, 0)||0;
  const isEquipment = asset.category_type === 'equipo';

  const tabs = [
    { key:'ubicacion', label:'Ubicación y Stock', icon: MapPin },
    { key:'movimientos', label:'Movimientos', icon: Clock },
    { key:'mantenimiento', label:'Mantenimiento', icon: Wrench },
    ...(isEquipment ? [{ key:'specs', label:'Especificaciones', icon: Cpu },{ key:'asociaciones', label:'Periféricos', icon: Link2 }] : []),
  ];

  return (
    <>
      <div className="page-header">
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <button className="btn btn-ghost btn-icon" onClick={() => navigate('/assets')}><ArrowLeft size={18}/></button>
          <div>
            <h2>{asset.name}</h2>
            <p><code style={{fontSize:12,background:'var(--gray-100)',padding:'1px 7px',borderRadius:5}}>{asset.code}</code> · {asset.category_name}</p>
          </div>
        </div>
        <div style={{display:'flex',gap:8,alignItems:'center'}}>
          <span className={`badge ${conditionBadge[asset.condition]}`} style={{fontSize:13}}>{asset.condition}</span>
          {isEquipment && (
            <button className="btn btn-secondary btn-sm" onClick={() => navigate(`/equipment-profile/${id}`)}>
              <Printer size={14}/> Hoja de Vida
            </button>
          )}
        </div>
      </div>

      <div className="page-body">
        <div style={{display:'grid',gridTemplateColumns:'280px 1fr',gap:20}}>
          {/* Left */}
          <div style={{display:'flex',flexDirection:'column',gap:16}}>
            <div className="card card-body">
              {asset.image_url ? <img src={`http://${window.location.hostname}:5000${asset.image_url}`} alt={asset.name} style={{width:'100%',height:180,objectFit:'cover',borderRadius:8,marginBottom:14}}/>
                : <div style={{width:'100%',height:140,background:'var(--gray-100)',borderRadius:8,display:'flex',alignItems:'center',justifyContent:'center',marginBottom:14}}><ImageOff size={36} color="var(--gray-300)"/></div>}
              <div style={{display:'flex',gap:8,marginBottom:12}}>
                {[{v:totalStock,l:'Stock Total',c:'var(--primary-light)'},{v:asset.inventory?.find(i=>i.area_id===1)?.quantity||0,l:'En Almacén',c:'var(--success)'}].map(({v,l,c}) => (
                  <div key={l} style={{flex:1,background:'var(--gray-50)',borderRadius:8,padding:'10px',textAlign:'center'}}>
                    <div style={{fontSize:22,fontWeight:800,color:c}}>{v}</div>
                    <div style={{fontSize:10.5,color:'var(--gray-500)'}}>{l}</div>
                  </div>
                ))}
              </div>
              {[['Marca',asset.brand],['Modelo',asset.model],['N° Serie',asset.serial_number],['Color',asset.color],['Proveedor',asset.supplier_name],
                ['Valor',asset.purchase_value?`$${Number(asset.purchase_value).toLocaleString('es-MX')}`:null],
                ['F. Compra',asset.purchase_date?fmtShort(asset.purchase_date):null],
                ['Garantía',asset.warranty_date?fmtShort(asset.warranty_date):null],
              ].filter(([,v])=>v).map(([label,val]) => (
                <div key={label} style={{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'1px solid var(--gray-100)',fontSize:12.5}}>
                  <span style={{color:'var(--gray-500)'}}>{label}</span>
                  <span style={{fontWeight:500,color:'var(--gray-700)',textAlign:'right',maxWidth:140}}>{val}</span>
                </div>
              ))}
              {asset.notes&&<p style={{fontSize:12,color:'var(--gray-500)',marginTop:10,padding:'8px',background:'var(--gray-50)',borderRadius:6}}>{asset.notes}</p>}
            </div>
          </div>

          {/* Right */}
          <div className="card">
            <div className="card-header" style={{paddingBottom:0,borderBottom:'none'}}>
              <div className="tabs" style={{margin:0}}>
                {tabs.map(({key,label,icon:Icon}) => (
                  <div key={key} className={`tab ${tab===key?'active':''}`} onClick={() => setTab(key)} style={{display:'flex',alignItems:'center',gap:5}}>
                    <Icon size={13}/>{label}
                  </div>
                ))}
              </div>
            </div>

            <div className="card-body">
              {tab==='ubicacion'&&(
                <div className="table-container"><table>
                  <thead><tr><th>Área</th><th>Cantidad</th><th>Ubicación</th><th>Responsable</th><th>Estado</th></tr></thead>
                  <tbody>
                    {asset.inventory?.filter(i=>i.quantity>0).map(inv=>(
                      <tr key={inv.id}>
                        <td style={{fontWeight:600}}>{inv.area_name}</td>
                        <td style={{textAlign:'center',fontWeight:700,color:'var(--primary-light)'}}>{inv.quantity}</td>
                        <td style={{fontSize:12.5,color:'var(--gray-500)'}}>{inv.location||'—'}</td>
                        <td style={{fontSize:12.5}}>{inv.responsible_name||'—'}</td>
                        <td><span className={`badge ${inv.status==='disponible'?'badge-green':inv.status==='asignado'?'badge-blue':'badge-amber'}`}>{inv.status}</span></td>
                      </tr>
                    ))}
                    {(!asset.inventory||asset.inventory.filter(i=>i.quantity>0).length===0)&&<tr><td colSpan={5} style={{textAlign:'center',padding:30,color:'var(--gray-400)'}}>Sin unidades en inventario</td></tr>}
                  </tbody>
                </table></div>
              )}

              {tab==='movimientos'&&(
                <div className="table-container"><table>
                  <thead><tr><th>Fecha</th><th>Tipo</th><th>Cant.</th><th>Desde</th><th>Hacia</th><th>Usuario</th><th>Notas</th></tr></thead>
                  <tbody>
                    {asset.movements?.map(m=>(
                      <tr key={m.id}>
                        <td style={{fontSize:12,whiteSpace:'nowrap'}}>{fmtDate(m.date)}</td>
                        <td><span className={`badge ${movColors[m.type]}`}>{movLabels[m.type]}</span></td>
                        <td style={{textAlign:'center',fontWeight:600}}>{m.quantity}</td>
                        <td style={{fontSize:12.5,color:'var(--gray-500)'}}>{m.from_area_name||'—'}</td>
                        <td style={{fontSize:12.5}}>{m.to_area_name||'—'}</td>
                        <td style={{fontSize:12.5,color:'var(--gray-500)'}}>{m.user_name}</td>
                        <td style={{fontSize:12,color:'var(--gray-400)',maxWidth:140}}>{m.notes||'—'}</td>
                      </tr>
                    ))}
                    {(!asset.movements||asset.movements.length===0)&&<tr><td colSpan={7} style={{textAlign:'center',padding:30,color:'var(--gray-400)'}}>Sin movimientos</td></tr>}
                  </tbody>
                </table></div>
              )}

              {tab==='mantenimiento'&&(
                <div className="table-container"><table>
                  <thead><tr><th>Tipo</th><th>Estado</th><th>Fecha Prog.</th><th>Técnico</th><th>Costo</th><th>Resultado</th></tr></thead>
                  <tbody>
                    {asset.maintenance?.map(m=>(
                      <tr key={m.id}>
                        <td><span className={`badge ${m.type==='preventivo'?'badge-blue':'badge-amber'}`}>{m.type}</span></td>
                        <td><span className={`badge ${m.status==='completado'?'badge-green':m.status==='en_proceso'?'badge-amber':'badge-gray'}`}>{m.status?.replace('_',' ')}</span></td>
                        <td style={{fontSize:12.5}}>{m.scheduled_date?fmtShort(m.scheduled_date):'—'}</td>
                        <td style={{fontSize:12.5,color:'var(--gray-500)'}}>{m.technician||'—'}</td>
                        <td style={{fontSize:12.5}}>{m.cost?`$${Number(m.cost).toLocaleString()}`:'—'}</td>
                        <td style={{fontSize:12,color:'var(--gray-500)',maxWidth:160}}>{m.result||m.description}</td>
                      </tr>
                    ))}
                    {(!asset.maintenance||asset.maintenance.length===0)&&<tr><td colSpan={6} style={{textAlign:'center',padding:30,color:'var(--gray-400)'}}>Sin registros de mantenimiento</td></tr>}
                  </tbody>
                </table></div>
              )}

              {tab==='specs'&&<SpecsTab assetId={id} isAlmacen={isAlmacen}/>}
              {tab==='asociaciones'&&<AssociationsTab assetId={id} isAlmacen={isAlmacen}/>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
export default AssetDetail;
