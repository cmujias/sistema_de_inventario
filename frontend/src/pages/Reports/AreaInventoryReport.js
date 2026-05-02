import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { reportsAPI, downloadBlob } from '../../services/api';
import { ArrowLeft, Printer, FileDown } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

const conditionLabel = { nuevo:'Nuevo', bueno:'Bueno', regular:'Regular', malo:'Malo', baja:'Baja' };
const statusLabel    = { disponible:'Disponible', asignado:'Asignado', mantenimiento:'Mantenimiento', baja:'Baja' };
const loanStatusLabel = { activo:'Activo', aprobado:'Aprobado' };

const AreaInventoryReport = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    reportsAPI.getAreaInventory(id)
      .then(r => setData(r.data))
      .catch(() => { toast.error('Error cargando reporte'); navigate('/areas'); })
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handlePrint = () => window.print();

  const handleExcel = async () => {
    setExporting(true);
    try {
      const res = await reportsAPI.exportAreaInventoryExcel(id);
      downloadBlob(res.data, `inventario_${data.area.name.replace(/\s+/g,'_')}.xlsx`);
      toast.success('Excel exportado correctamente');
    } catch { toast.error('Error al exportar'); }
    finally { setExporting(false); }
  };

  if (loading) return <div className="loading"><div className="spinner"/></div>;
  if (!data) return null;

  const { area, assets, loans, summary, settings } = data;
  const fmtDate = (d) => { try { return d ? format(new Date(d), 'dd/MM/yyyy') : '—'; } catch { return '—'; } };
  const fmtCurrency = (v) => v ? `$${Number(v).toLocaleString('es-CO')}` : '—';
  const today = format(new Date(), 'dd/MM/yyyy');

  // Agrupar por tipo
  const byType = assets.reduce((acc, a) => {
    const t = a.tipo; if (!acc[t]) acc[t] = []; acc[t].push(a); return acc;
  }, {});
  const typeLabel = { equipo:'Equipos', mobiliario:'Mobiliario', insumo:'Insumos' };

  const condBadge = (c) => {
    const map = { nuevo:'blue', bueno:'green', regular:'amber', malo:'red', baja:'gray' };
    return map[c] || 'gray';
  };
  const statBadge = (s) => {
    const map = { disponible:'green', asignado:'blue', mantenimiento:'amber', baja:'gray' };
    return map[s] || 'gray';
  };

  return (
    <>
      {/* Controles — ocultos al imprimir */}
      <div className="page-header no-print">
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <button className="btn btn-ghost btn-icon" onClick={() => navigate('/areas')}>
            <ArrowLeft size={18}/>
          </button>
          <div>
            <h2>Reporte de Inventario</h2>
            <p>{area.name} · {summary.total_activos} activos · {summary.total_unidades} unidades</p>
          </div>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          <button className="btn btn-secondary" onClick={handleExcel} disabled={exporting}>
            <FileDown size={16}/> {exporting ? 'Exportando...' : 'Exportar Excel'}
          </button>
          <button className="btn btn-primary" onClick={handlePrint}>
            <Printer size={16}/> Imprimir / Guardar PDF
          </button>
        </div>
      </div>

      <div className="page-body no-print">
        <div className="alert alert-info" style={{ marginBottom:16 }}>
          <Printer size={15} style={{ flexShrink:0 }}/>
          <span>Haz clic en <strong>"Imprimir / Guardar PDF"</strong> para obtener el documento. En el diálogo, selecciona <strong>"Guardar como PDF"</strong>.</span>
        </div>
      </div>

      {/* Documento imprimible */}
      <div className="area-report-doc">
        <style>{`
          @page { size: A4 landscape; margin: 12mm 10mm; }
          @media print {
            .no-print { display: none !important; }
            .sidebar, .page-header, .page-body > *:not(.area-report-doc) { display: none !important; }
            body { background: white !important; }
            .area-report-doc { margin: 0 !important; padding: 0 !important; border: none !important; border-radius: 0 !important; max-width: 100% !important; }
            .main-content { margin-left: 0 !important; }
            .app-layout { display: block !important; }
          }
          .area-report-doc {
            max-width: 1050px;
            margin: 0 auto 40px;
            padding: 28px 32px;
            background: white;
            font-family: 'Inter', Arial, sans-serif;
            font-size: 11.5px;
            color: #1f2937;
            border: 1px solid #e5e7eb;
            border-radius: 10px;
          }
          .ar-header { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:3px solid #1e40af; padding-bottom:14px; margin-bottom:18px; }
          .ar-logo img { max-height:65px; max-width:170px; object-fit:contain; }
          .ar-logo .no-logo { color:#9ca3af; font-size:11px; font-style:italic; }
          .ar-title { text-align:right; }
          .ar-title h1 { font-size:15px; font-weight:800; color:#1e40af; margin:0 0 4px; }
          .ar-title p { font-size:10.5px; color:#6b7280; margin:2px 0; }
          .ar-section { background:#1e40af; color:white; padding:4px 10px; font-size:10.5px; font-weight:700; text-transform:uppercase; letter-spacing:.5px; margin:16px 0 8px; border-radius:4px; }
          .ar-summary { display:grid; grid-template-columns:repeat(5,1fr); gap:8px; margin-bottom:4px; }
          .ar-stat { background:#f8faff; border:1px solid #dbeafe; border-radius:7px; padding:8px 10px; text-align:center; }
          .ar-stat-val { font-size:18px; font-weight:800; color:#1e40af; line-height:1; }
          .ar-stat-lbl { font-size:9.5px; color:#6b7280; margin-top:2px; text-transform:uppercase; font-weight:600; }
          .ar-table { width:100%; border-collapse:collapse; font-size:10.5px; table-layout:fixed; }
          .ar-table col.c-num  { width:3%; }
          .ar-table col.c-code { width:9%; }
          .ar-table col.c-name { width:24%; }
          .ar-table col.c-brand{ width:14%; }
          .ar-table col.c-serie{ width:14%; }
          .ar-table col.c-cond { width:9%; }
          .ar-table col.c-stat { width:10%; }
          .ar-table col.c-qty  { width:5%; }
          .ar-table col.c-loc  { width:12%; }
          .ar-table th { background:#f9fafb; padding:5px 7px; text-align:left; font-size:9.5px; font-weight:700; color:#6b7280; text-transform:uppercase; border-bottom:1px solid #e5e7eb; white-space:nowrap; overflow:hidden; }
          .ar-table td { padding:5px 7px; border-bottom:1px solid #f3f4f6; color:#374151; vertical-align:middle; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
          .ar-table tr:last-child td { border-bottom:none; }
          .ar-type-header td { background:#eff6ff; font-weight:700; color:#1e40af; font-size:10px; text-transform:uppercase; letter-spacing:.3px; padding:4px 7px; white-space:normal; }
          .badge-sm { display:inline-block; padding:1px 6px; border-radius:10px; font-size:9.5px; font-weight:600; }
          .badge-sm.green  { background:#f0fdf4; color:#15803d; }
          .badge-sm.blue   { background:#eff6ff; color:#1d4ed8; }
          .badge-sm.amber  { background:#fffbeb; color:#b45309; }
          .badge-sm.red    { background:#fef2f2; color:#dc2626; }
          .badge-sm.gray   { background:#f3f4f6; color:#4b5563; }
          .ar-sigs { margin-top:28px; border-top:2px solid #e5e7eb; padding-top:20px; }
          .ar-sigs-grid { display:grid; grid-template-columns:1fr 1fr; gap:40px; }
          .ar-sig { text-align:center; }
          .ar-sig-line { border-top:1px solid #374151; margin:44px 20px 6px; }
          .ar-sig-name { font-size:11px; font-weight:700; color:#1f2937; }
          .ar-sig-sub { font-size:10px; color:#6b7280; }
          .ar-footer { margin-top:16px; padding-top:8px; border-top:1px solid #e5e7eb; display:flex; justify-content:space-between; color:#9ca3af; font-size:9.5px; }
        `}</style>

        {/* Encabezado */}
        <div className="ar-header">
          <div className="ar-logo">
            {settings?.institution_logo
              ? <img src={settings.institution_logo} alt="Logo"/>
              : <div className="no-logo">{settings?.institution_name || 'Institución'}</div>}
          </div>
          <div className="ar-title">
            <h1>REPORTE DE INVENTARIO POR ÁREA</h1>
            <p>{settings?.institution_name || ''}</p>
            <p style={{ marginTop:4 }}><strong>Área:</strong> {area.name}</p>
            {area.location && <p><strong>Ubicación:</strong> {area.location}</p>}
            <p>Fecha de emisión: {today}</p>
          </div>
        </div>

        {/* Resumen */}
        <div className="ar-section">Resumen del Área</div>
        <div className="ar-summary">
          <div className="ar-stat">
            <div className="ar-stat-val">{summary.total_activos}</div>
            <div className="ar-stat-lbl">Activos</div>
          </div>
          <div className="ar-stat">
            <div className="ar-stat-val">{summary.total_unidades}</div>
            <div className="ar-stat-lbl">Unidades</div>
          </div>
          <div className="ar-stat">
            <div className="ar-stat-val" style={{ color:'#15803d' }}>{summary.por_condicion?.bueno||0}</div>
            <div className="ar-stat-lbl">En Buen Estado</div>
          </div>
          <div className="ar-stat">
            <div className="ar-stat-val" style={{ color:'#b45309' }}>{(summary.por_condicion?.regular||0)+(summary.por_condicion?.malo||0)}</div>
            <div className="ar-stat-lbl">Requieren Atención</div>
          </div>
          <div className="ar-stat">
            <div className="ar-stat-val" style={{ color:'#dc2626' }}>{summary.prestamos_activos}</div>
            <div className="ar-stat-lbl">Préstamos Activos</div>
          </div>
        </div>

        {/* Valor total */}
        {summary.valor_total > 0 && (
          <div style={{ textAlign:'right', fontSize:11.5, color:'#6b7280', margin:'8px 0 0' }}>
            <strong>Valor total del inventario: {fmtCurrency(summary.valor_total)}</strong>
          </div>
        )}

        {/* Inventario por tipo */}
        <div className="ar-section">Inventario del Área</div>
        {assets.length === 0 ? (
          <div style={{ padding:'16px', color:'#9ca3af', fontStyle:'italic', border:'1px dashed #e5e7eb', borderRadius:6 }}>
            No hay activos registrados en esta área.
          </div>
        ) : (
          <table className="ar-table">
            <colgroup>
              <col className="c-num"/><col className="c-code"/><col className="c-name"/>
              <col className="c-brand"/><col className="c-serie"/>
              <col className="c-cond"/><col className="c-stat"/><col className="c-qty"/><col className="c-loc"/>
            </colgroup>
            <thead>
              <tr>
                <th>#</th><th>Código</th><th>Activo</th>
                <th>Marca / Modelo</th><th>N° Serie</th>
                <th>Condición</th><th>Estado</th><th>Cant.</th><th>Ubicación</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(byType).map(([tipo, items]) => (
                <React.Fragment key={tipo}>
                  <tr className="ar-type-header">
                    <td colSpan={9}>
                      ▸ {typeLabel[tipo] || tipo} — {items.length} activo{items.length !== 1 ? 's' : ''}
                      {/* Mostrar responsables únicos del grupo */}
                      {(() => { const resp = [...new Set(items.map(i=>i.responsable).filter(Boolean))]; return resp.length ? <span style={{fontWeight:400,color:'#3b82f6',marginLeft:10}}>Responsable{resp.length>1?'s':''}: {resp.join(', ')}</span> : null; })()}
                    </td>
                  </tr>
                  {items.map((a, idx) => (
                    <tr key={`${tipo}-${idx}`}>
                      <td style={{ color:'#9ca3af', fontSize:9.5 }}>{idx+1}</td>
                      <td><strong style={{fontSize:10}}>{a.code}</strong></td>
                      <td style={{ fontWeight:600 }}>{a.name}</td>
                      <td style={{ color:'#6b7280' }}>{[a.marca,a.modelo].filter(Boolean).join(' / ')||'—'}</td>
                      <td style={{ fontFamily:'monospace', fontSize:9.5, color:'#6b7280' }}>{a.serie||'—'}</td>
                      <td><span className={`badge-sm ${condBadge(a.condicion)}`}>{conditionLabel[a.condicion]||a.condicion}</span></td>
                      <td><span className={`badge-sm ${statBadge(a.estado)}`}>{statusLabel[a.estado]||a.estado}</span></td>
                      <td style={{ textAlign:'center', fontWeight:700 }}>{a.cantidad}</td>
                      <td style={{ color:'#6b7280', fontSize:10 }}>{a.ubicacion||'—'}</td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}

        {/* Préstamos activos */}
        {loans.length > 0 && (
          <>
            <div className="ar-section">Préstamos Activos del Área</div>
            <table className="ar-table">
              <thead>
                <tr>
                  <th>#</th><th>Código</th><th>Activo</th><th>Cant.</th>
                  <th>Prestado a</th><th>Inicio</th><th>Vence</th>
                  <th>Estado</th><th>Propósito</th><th>Solicitante</th>
                </tr>
              </thead>
              <tbody>
                {loans.map((l, idx) => (
                  <tr key={l.id}>
                    <td style={{ color:'#9ca3af', fontSize:10 }}>{idx+1}</td>
                    <td><strong>{l.asset_code}</strong></td>
                    <td style={{ fontWeight:600 }}>{l.asset_name}</td>
                    <td style={{ textAlign:'center', fontWeight:700 }}>{l.quantity}</td>
                    <td style={{ fontWeight:600, color:'#1e40af' }}>{l.to_area}</td>
                    <td style={{ whiteSpace:'nowrap' }}>{fmtDate(l.start_date)}</td>
                    <td style={{ whiteSpace:'nowrap', fontWeight:600, color:'#dc2626' }}>{fmtDate(l.end_date)}</td>
                    <td><span className={`badge-sm ${l.status==='activo'?'green':'blue'}`}>{loanStatusLabel[l.status]||l.status}</span></td>
                    <td style={{ color:'#6b7280', fontSize:11 }}>{l.purpose||'—'}</td>
                    <td style={{ color:'#6b7280', fontSize:11 }}>{l.requested_by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {/* Firmas */}
        <div className="ar-sigs">
          <div className="ar-sigs-grid">
            <div className="ar-sig">
              <div className="ar-sig-line"></div>
              <div className="ar-sig-name">Responsable de TI / Sistemas</div>
              <div className="ar-sig-sub">{settings?.it_responsible_name || '________________________________'}</div>
              <div className="ar-sig-sub">{settings?.it_responsible_title || 'Cargo: ___________________________'}</div>
              <div className="ar-sig-sub" style={{ color:'#9ca3af', fontSize:10, marginTop:4 }}>Fecha: _________________</div>
            </div>
            <div className="ar-sig">
              <div className="ar-sig-line"></div>
              <div className="ar-sig-name">Jefe / Responsable del Área</div>
              <div className="ar-sig-sub">Área: {area.name}</div>
              <div className="ar-sig-sub">Nombre: ________________________________</div>
              <div className="ar-sig-sub" style={{ color:'#9ca3af', fontSize:10, marginTop:4 }}>Fecha: _________________</div>
            </div>
          </div>
        </div>

        <div className="ar-footer">
          <span>Área: {area.name} · Generado: {today}</span>
          <span>Sistema de Gestión de Inventario · {settings?.institution_name||''}</span>
        </div>
      </div>
    </>
  );
};

export default AreaInventoryReport;
