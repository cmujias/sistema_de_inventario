import React, { useState, useEffect } from 'react';
import { reportsAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Package, Layers, Wrench, AlertTriangle, TrendingUp, Clock, RefreshCw, ArrowLeftRight, Shield } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

const COLORS = ['#3b82f6','#10b981','#f59e0b','#8b5cf6','#ef4444','#06b6d4'];
const statusColors = { disponible:'#10b981', asignado:'#3b82f6', mantenimiento:'#f59e0b', baja:'#6b7280' };
const statusLabels = { disponible:'Disponible', asignado:'Asignado', mantenimiento:'Mantenimiento', baja:'Baja' };
const movLabels = { entrada:'Entrada', asignacion:'Asignación', transferencia:'Transferencia', devolucion:'Devolución', baja:'Baja', ajuste:'Ajuste', prestamo:'Préstamo', retorno_prestamo:'Retorno' };
const movColors = { entrada:'badge-green', asignacion:'badge-blue', transferencia:'badge-purple', devolucion:'badge-amber', baja:'badge-red', ajuste:'badge-gray', prestamo:'badge-teal', retorno_prestamo:'badge-teal' };
const typeLabels = { equipo:'Equipos', mobiliario:'Mobiliario', insumo:'Insumos' };

const Dashboard = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    reportsAPI.getDashboard().then(r => setData(r.data)).catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  if (loading) return <div className="loading"><div className="spinner"/></div>;
  if (!data) return null;

  const statusData = (data.byStatus||[]).map(s => ({ name: statusLabels[s.status]||s.status, value:s.total, status:s.status }));
  const barData = (data.byArea||[]).map(a => ({ name: a.area_name?.length>14 ? a.area_name.slice(0,14)+'…' : a.area_name, items:a.items }));

  return (
    <>
      <div className="page-header">
        <div><h2>Dashboard</h2><p>Bienvenido, {user?.name} — {format(new Date(),"EEEE d 'de' MMMM, yyyy",{locale:es})}</p></div>
        <button className="btn btn-secondary btn-sm" onClick={load}><RefreshCw size={14}/> Actualizar</button>
      </div>

      <div className="page-body">
        <div className="stats-grid">
          {[
            { icon:Package,      color:'blue',   value:data.totalAssets,    label:'Activos Registrados' },
            { icon:Layers,       color:'green',  value:data.totalItems,     label:'Unidades en Stock' },
            { icon:Wrench,       color:'amber',  value:data.maintenancePending, label:'Mantenimientos Pendientes' },
            { icon:AlertTriangle,color:'red',    value:data.lowStock?.length||0, label:'Alertas Stock Bajo' },
            { icon:ArrowLeftRight,color:'purple',value:data.loansActive||0, label:'Préstamos Activos' },
            { icon:TrendingUp,   color:'teal',   value:`$${Number(data.totalValue||0).toLocaleString('es-MX')}`, label:'Valor Total' },
          ].map(({ icon:Icon, color, value, label }) => (
            <div key={label} className="stat-card">
              <div className={`stat-icon ${color}`}><Icon size={22}/></div>
              <div><div className="stat-value" style={{fontSize:typeof value==='string'?18:28}}>{value}</div><div className="stat-label">{label}</div></div>
            </div>
          ))}
        </div>

        {/* Alerts strip */}
        {(data.loansExpiring>0 || (data.warrantyAlerts?.length||0)>0) && (
          <div style={{ display:'flex', gap:10, marginBottom:16, flexWrap:'wrap' }}>
            {data.loansExpiring>0 && (
              <div className="alert alert-warning" style={{ flex:1, minWidth:280 }}>
                <AlertTriangle size={15} style={{ flexShrink:0 }}/>
                <span><strong>{data.loansExpiring}</strong> préstamo(s) vencen en las próximas 48 horas</span>
              </div>
            )}
            {(data.warrantyAlerts?.length||0)>0 && (
              <div className="alert alert-info" style={{ flex:1, minWidth:280 }}>
                <Shield size={15} style={{ flexShrink:0 }}/>
                <span><strong>{data.warrantyAlerts.length}</strong> garantía(s) por vencer próximamente</span>
              </div>
            )}
          </div>
        )}

        <div className="charts-grid">
          <div className="card">
            <div className="card-header"><span className="card-title">Inventario por Área (unidades reales)</span></div>
            <div className="card-body" style={{ padding:'12px 8px' }}>
              {barData.length===0 ? <div style={{ textAlign:'center', color:'var(--gray-400)', padding:40 }}>Sin datos</div> : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={barData} margin={{ top:5, right:10, left:-10, bottom:40 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0"/>
                    <XAxis dataKey="name" tick={{ fontSize:11 }} angle={-30} textAnchor="end"/>
                    <YAxis tick={{ fontSize:11 }}/>
                    <Tooltip contentStyle={{ fontSize:12, borderRadius:8 }} formatter={v => [v,'Unidades']}/>
                    <Bar dataKey="items" name="Unidades" fill="#3b82f6" radius={[4,4,0,0]}/>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
          <div className="card">
            <div className="card-header"><span className="card-title">Estado del Inventario (unidades reales)</span></div>
            <div className="card-body" style={{ padding:'12px 8px' }}>
              {statusData.length===0 ? <div style={{ textAlign:'center', color:'var(--gray-400)', padding:40 }}>Sin datos</div> : (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={statusData} cx="50%" cy="50%" innerRadius={50} outerRadius={80}
                      dataKey="value" label={({ name, value }) => `${name}: ${value}`} fontSize={11}>
                      {statusData.map(entry => <Cell key={entry.status} fill={statusColors[entry.status]||'#6b7280'}/>)}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize:12, borderRadius:8 }}/>
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          <div className="card">
            <div className="card-header"><span className="card-title" style={{ display:'flex', alignItems:'center', gap:7 }}><Clock size={16}/>Últimos Movimientos</span></div>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12.5 }}>
              <tbody>
                {(data.recentMovements||[]).slice(0,8).map(m => (
                  <tr key={m.id} style={{ borderBottom:'1px solid var(--gray-100)' }}>
                    <td style={{ padding:'9px 14px' }}><span className={`badge ${movColors[m.type]}`}>{movLabels[m.type]}</span></td>
                    <td style={{ padding:'9px 8px', fontWeight:500 }}>{m.asset_name}</td>
                    <td style={{ padding:'9px 14px', color:'var(--gray-500)', textAlign:'right', whiteSpace:'nowrap' }}>{format(new Date(m.date),'dd/MM HH:mm')}</td>
                  </tr>
                ))}
                {(!data.recentMovements||data.recentMovements.length===0)&&<tr><td colSpan={3} style={{ padding:20, textAlign:'center', color:'var(--gray-400)' }}>Sin movimientos</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title" style={{ display:'flex', alignItems:'center', gap:7 }}><AlertTriangle size={16} color="#d97706"/>Alertas</span></div>
            <div style={{ overflow:'hidden' }}>
              {/* Stock bajo */}
              {(data.lowStock||[]).slice(0,4).map((item,i) => (
                <div key={i} style={{ display:'flex', justifyContent:'space-between', padding:'8px 14px', borderBottom:'1px solid var(--gray-100)', fontSize:12.5 }}>
                  <div>
                    <div style={{ fontWeight:600 }}>{item.name}</div>
                    <div style={{ fontSize:11.5, color:'var(--gray-500)' }}>{item.area_name} · Stock bajo</div>
                  </div>
                  <span style={{ color:item.quantity===0?'var(--danger)':'var(--warning)', fontWeight:700 }}>{item.quantity}/{item.min_quantity}</span>
                </div>
              ))}
              {/* Garantías */}
              {(data.warrantyAlerts||[]).slice(0,3).map((item,i) => (
                <div key={`w-${i}`} style={{ display:'flex', justifyContent:'space-between', padding:'8px 14px', borderBottom:'1px solid var(--gray-100)', fontSize:12.5 }}>
                  <div>
                    <div style={{ fontWeight:600 }}>{item.name}</div>
                    <div style={{ fontSize:11.5, color:'var(--primary-light)' }}><Shield size={10}/> Garantía vence pronto</div>
                  </div>
                  <span style={{ color:'var(--primary-light)', fontWeight:700 }}>{Math.round(item.days_left)}d</span>
                </div>
              ))}
              {(!data.lowStock?.length && !data.warrantyAlerts?.length) && (
                <div style={{ padding:'20px 14px', textAlign:'center', color:'var(--gray-400)', fontSize:13 }}>Sin alertas activas ✅</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
export default Dashboard;
