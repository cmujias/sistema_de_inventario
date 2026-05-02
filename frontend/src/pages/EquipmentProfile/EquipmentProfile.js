import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { reportsAPI } from '../../services/api';
import { ArrowLeft, Printer } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const conditionLabel = { nuevo:'Nuevo', bueno:'Bueno', regular:'Regular', malo:'Malo', baja:'Baja' };
const statusLabel = { programado:'Programado', en_proceso:'En proceso', completado:'Completado', cancelado:'Cancelado' };

const EquipmentProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const printRef = useRef();

  useEffect(() => {
    reportsAPI.getEquipmentProfile(id)
      .then(r => setData(r.data))
      .catch(() => { toast.error('Error cargando perfil'); navigate('/assets'); })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handlePrint = () => window.print();

  if (loading) return <div className="loading"><div className="spinner"/></div>;
  if (!data) return null;

  const { asset, specs, peripherals, maintenance, settings } = data;
  const fmtDate = (d) => { try { return d ? format(new Date(d),'dd/MM/yyyy') : '—'; } catch { return '—'; } };
  const fmtCurrency = (v) => v ? `$${Number(v).toLocaleString('es-MX')}` : '—';

  return (
    <>
      {/* Screen header - hidden on print */}
      <div className="page-header no-print">
        <div style={{display:'flex',alignItems:'center',gap:12}}>
          <button className="btn btn-ghost btn-icon" onClick={() => navigate(`/assets/${id}`)}><ArrowLeft size={18}/></button>
          <div><h2>Hoja de Vida del Equipo</h2><p>{asset.code} — {asset.name}</p></div>
        </div>
        <button className="btn btn-primary" onClick={handlePrint}><Printer size={16}/> Imprimir / Guardar PDF</button>
      </div>

      <div className="page-body no-print">
        <div className="alert alert-info" style={{marginBottom:16}}>
          <Printer size={15} style={{flexShrink:0}}/>
          <span>Haz clic en <strong>"Imprimir / Guardar PDF"</strong> para imprimir o guardar como PDF. En el diálogo de impresión, selecciona "Guardar como PDF" para obtener el archivo.</span>
        </div>
      </div>

      {/* Printable document */}
      <div ref={printRef} className="equipment-profile-doc">
        <style>{`
          @media print {
            .no-print { display: none !important; }
            .sidebar, .page-header, .page-body > *:not(.equipment-profile-doc) { display: none !important; }
            body { background: white !important; }
            .equipment-profile-doc { margin: 0 !important; padding: 0 !important; }
            .main-content { margin-left: 0 !important; }
            .app-layout { display: block !important; }
          }
          .equipment-profile-doc {
            max-width: 800px;
            margin: 0 auto 40px;
            padding: 32px;
            background: white;
            font-family: 'Inter', Arial, sans-serif;
            font-size: 12px;
            color: #1f2937;
            border: 1px solid #e5e7eb;
            border-radius: 10px;
          }
          .profile-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1e40af; padding-bottom: 16px; margin-bottom: 20px; }
          .profile-logo-box img { max-height: 70px; max-width: 180px; object-fit: contain; }
          .profile-logo-box .no-logo { color: #9ca3af; font-size: 11px; font-style: italic; }
          .profile-title-box { text-align: right; }
          .profile-title-box h1 { font-size: 16px; font-weight: 800; color: #1e40af; margin: 0 0 4px; }
          .profile-title-box p { font-size: 11px; color: #6b7280; margin: 0; }
          .section-title { background: #1e40af; color: white; padding: 5px 10px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; margin: 18px 0 10px; border-radius: 4px; }
          .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0; border: 1px solid #e5e7eb; border-radius: 6px; overflow: hidden; }
          .info-grid.cols-3 { grid-template-columns: 1fr 1fr 1fr; }
          .info-cell { padding: 7px 12px; border-bottom: 1px solid #f3f4f6; display: flex; flex-direction: column; }
          .info-cell:nth-child(odd) { border-right: 1px solid #f3f4f6; }
          .info-label { font-size: 10px; font-weight: 700; color: #9ca3af; text-transform: uppercase; margin-bottom: 2px; }
          .info-value { font-size: 12px; color: #1f2937; font-weight: 500; }
          .specs-table, .perif-table, .maint-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
          .specs-table th, .perif-table th, .maint-table th { background: #f9fafb; padding: 7px 10px; text-align: left; font-size: 10px; font-weight: 700; color: #6b7280; text-transform: uppercase; border-bottom: 1px solid #e5e7eb; }
          .specs-table td, .perif-table td, .maint-table td { padding: 7px 10px; border-bottom: 1px solid #f3f4f6; color: #374151; vertical-align: top; }
          .specs-table tr:last-child td, .perif-table tr:last-child td, .maint-table tr:last-child td { border-bottom: none; }
          .empty-row td { text-align: center; padding: 16px; color: #9ca3af; font-style: italic; }
          .signatures-section { margin-top: 32px; border-top: 2px solid #e5e7eb; padding-top: 24px; }
          .signatures-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
          .sig-box { text-align: center; }
          .sig-line { border-top: 1px solid #374151; margin: 50px 20px 6px; }
          .sig-name { font-size: 11.5px; font-weight: 700; color: #1f2937; }
          .sig-title { font-size: 10.5px; color: #6b7280; }
          .sig-date { font-size: 10px; color: #9ca3af; margin-top: 6px; }
          .badge-sm { display: inline-block; padding: 1px 7px; border-radius: 10px; font-size: 10px; font-weight: 600; }
          .badge-sm.green { background: #f0fdf4; color: #15803d; }
          .badge-sm.blue { background: #eff6ff; color: #1d4ed8; }
          .badge-sm.amber { background: #fffbeb; color: #b45309; }
          .badge-sm.gray { background: #f3f4f6; color: #4b5563; }
          .footer-bar { margin-top: 24px; padding-top: 12px; border-top: 1px solid #e5e7eb; display: flex; justify-content: space-between; color: #9ca3af; font-size: 10px; }
        `}</style>

        {/* Header */}
        <div className="profile-header">
          <div className="profile-logo-box">
            {settings?.institution_logo ? <img src={settings.institution_logo} alt="Logo"/> : <div className="no-logo">{settings?.institution_name || 'Institución'}</div>}
          </div>
          <div className="profile-title-box">
            <h1>HOJA DE VIDA DEL EQUIPO</h1>
            <p>{settings?.institution_name || ''}</p>
            <p style={{marginTop:4}}>Fecha de emisión: {fmtDate(new Date())}</p>
          </div>
        </div>

        {/* Información general */}
        <div className="section-title">Información General del Activo</div>
        <div className="info-grid cols-3">
          {[
            ['Código', asset.code], ['Nombre', asset.name], ['Condición', conditionLabel[asset.condition]||asset.condition],
            ['Categoría', asset.category_name], ['Marca', asset.brand||'—'], ['Modelo', asset.model||'—'],
            ['N° de Serie', asset.serial_number||'—'], ['Color', asset.color||'—'], ['Valor de Compra', fmtCurrency(asset.purchase_value)],
            ['Fecha de Compra', fmtDate(asset.purchase_date)], ['Garantía hasta', fmtDate(asset.warranty_date)], ['Proveedor', asset.supplier_name||'—'],
            ['Área Asignada', asset.area_name||'—'], ['Ubicación', asset.area_location||'—'], ['Responsable', asset.responsible_name||'—'],
          ].map(([label,val]) => (
            <div key={label} className="info-cell"><span className="info-label">{label}</span><span className="info-value">{val}</span></div>
          ))}
        </div>
        {asset.description && <div style={{marginTop:8,padding:'8px 12px',background:'#f9fafb',borderRadius:6,fontSize:11.5,color:'#6b7280'}}><strong>Descripción:</strong> {asset.description}</div>}

        {/* Especificaciones técnicas */}
        <div className="section-title">Especificaciones Técnicas</div>
        {specs.length > 0 ? (
          <table className="specs-table">
            <thead><tr><th style={{width:'35%'}}>Especificación</th><th>Detalle / Capacidad</th></tr></thead>
            <tbody>
              {specs.map(s => (<tr key={s.id}><td style={{fontWeight:600}}>{s.spec_key}</td><td>{s.spec_value||'—'}</td></tr>))}
            </tbody>
          </table>
        ) : <div style={{padding:'12px',color:'#9ca3af',fontStyle:'italic',border:'1px dashed #e5e7eb',borderRadius:6,fontSize:11.5}}>No se han registrado especificaciones técnicas para este equipo.</div>}

        {/* Periféricos asociados */}
        <div className="section-title">Periféricos / Equipos Asociados</div>
        {peripherals.length > 0 ? (
          <table className="perif-table">
            <thead><tr><th>Tipo</th><th>N° Inventario</th><th>Nombre</th><th>Marca</th><th>Modelo</th><th>N° Serie</th><th>Condición</th></tr></thead>
            <tbody>
              {peripherals.map((p,i) => (
                <tr key={i}>
                  <td style={{fontWeight:600}}>{p.relation_type}</td>
                  <td><strong>{p.code}</strong></td>
                  <td>{p.name}</td>
                  <td>{p.brand||'—'}</td>
                  <td>{p.model||'—'}</td>
                  <td>{p.serial_number||'—'}</td>
                  <td><span className={`badge-sm ${p.condition==='bueno'||p.condition==='nuevo'?'green':p.condition==='regular'?'amber':'gray'}`}>{p.condition}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div style={{padding:'12px',color:'#9ca3af',fontStyle:'italic',border:'1px dashed #e5e7eb',borderRadius:6,fontSize:11.5}}>No hay periféricos asociados a este equipo.</div>}

        {/* Últimos 3 mantenimientos */}
        <div className="section-title">Historial de Mantenimiento (Últimos 3 registros)</div>
        {maintenance.length > 0 ? (
          <table className="maint-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Estado</th><th>Descripción</th><th>Técnico</th><th>Costo</th><th>Resultado</th><th>Próximo</th></tr></thead>
            <tbody>
              {maintenance.map(m => (
                <tr key={m.id}>
                  <td style={{whiteSpace:'nowrap'}}>{fmtDate(m.scheduled_date||m.completed_date)}</td>
                  <td><span className={`badge-sm ${m.type==='preventivo'?'blue':'amber'}`}>{m.type}</span></td>
                  <td><span className={`badge-sm ${m.status==='completado'?'green':m.status==='en_proceso'?'amber':'gray'}`}>{statusLabel[m.status]||m.status}</span></td>
                  <td style={{maxWidth:160}}>{m.description}</td>
                  <td>{m.technician||'—'}</td>
                  <td>{m.cost?`$${Number(m.cost).toLocaleString()}`:'—'}</td>
                  <td style={{maxWidth:140}}>{m.result||'—'}</td>
                  <td style={{whiteSpace:'nowrap'}}>{fmtDate(m.next_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div style={{padding:'12px',color:'#9ca3af',fontStyle:'italic',border:'1px dashed #e5e7eb',borderRadius:6,fontSize:11.5}}>No hay registros de mantenimiento.</div>}

        {/* Firmas */}
        <div className="signatures-section">
          <div className="signatures-grid">
            <div className="sig-box">
              <div className="sig-line"></div>
              <div className="sig-name">Responsable de TI / Sistemas</div>
              <div className="sig-title">{settings?.it_responsible_name || '________________________________'}</div>
              <div className="sig-title">{settings?.it_responsible_title || 'Cargo: ___________________________'}</div>
              <div className="sig-date">Fecha: _________________</div>
            </div>
            <div className="sig-box">
              <div className="sig-line"></div>
              <div className="sig-name">Personal Encargado del Equipo</div>
              <div className="sig-title">Nombre: {asset.responsible_name||'________________________________'}</div>
              <div className="sig-title">Área: {asset.area_name||'________________________________'}</div>
              <div className="sig-date">Fecha: _________________</div>
            </div>
          </div>
        </div>

        <div className="footer-bar">
          <span>Código: {asset.code} · Generado: {fmtDate(new Date())}</span>
          <span>Sistema de Gestión de Inventario · {settings?.institution_name||''}</span>
        </div>
      </div>
    </>
  );
};
export default EquipmentProfile;
