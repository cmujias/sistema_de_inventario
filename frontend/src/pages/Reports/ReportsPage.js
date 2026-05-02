import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { reportsAPI, areasAPI, usersAPI, downloadBlob } from '../../services/api';
import { FileDown, FileUp, Package, ArrowLeftRight, Users, FileText, Printer } from 'lucide-react';
import toast from 'react-hot-toast';

const ReportsPage = () => {
  const navigate = useNavigate();
  const [areas, setAreas] = useState([]);
  const [inventoryData, setInventoryData] = useState([]);
  const [movData, setMovData] = useState([]);
  const [tab, setTab] = useState('inventario');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importingMov, setImportingMov] = useState(false);
  const [importingUsers, setImportingUsers] = useState(false);

  const [invFilters, setInvFilters] = useState({ area_id: '', type: '' });
  const [movFilters, setMovFilters] = useState({ type: '', from_date: '', to_date: '' });

  useEffect(() => {
    areasAPI.getAll().then(r => setAreas(r.data));
    loadInventory();
  }, []);

  const loadInventory = async (filters = {}) => {
    setLoading(true);
    try {
      const res = await reportsAPI.getInventory(filters);
      setInventoryData(res.data);
    } catch { toast.error('Error cargando reporte'); }
    finally { setLoading(false); }
  };

  const loadMovements = async (filters = {}) => {
    setLoading(true);
    try {
      const res = await reportsAPI.getMovements(filters);
      setMovData(res.data);
    } catch { toast.error('Error cargando reporte'); }
    finally { setLoading(false); }
  };

  const exportInventory = async () => {
    try {
      const res = await reportsAPI.exportInventory(invFilters);
      downloadBlob(res.data, 'inventario.xlsx');
      toast.success('Reporte exportado correctamente');
    } catch { toast.error('Error al exportar'); }
  };

  const exportMovements = async () => {
    try {
      const res = await reportsAPI.exportMovements(movFilters);
      downloadBlob(res.data, 'movimientos.xlsx');
      toast.success('Reporte exportado correctamente');
    } catch { toast.error('Error al exportar'); }
  };

  const downloadTemplate = async () => {
    try {
      const res = await reportsAPI.getTemplate();
      downloadBlob(res.data, 'plantilla_importacion.xlsx');
    } catch { toast.error('Error al descargar plantilla'); }
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImporting(true);
    try {
      const res = await reportsAPI.importAssets(file);
      const { imported, errors } = res.data;
      if (imported > 0) {
        toast.success(`✅ ${imported} activos importados al Almacén Central`);
        loadInventory(invFilters); // refrescar tabla
      } else {
        toast.error('No se importó ningún activo');
      }
      if (errors?.length) {
        errors.forEach(err => toast.error(err, { duration: 5000 }));
      }
    } catch (e) { toast.error(e.response?.data?.error || 'Error al importar'); }
    finally { setImporting(false); e.target.value = ''; }
  };

  const handleImportMovements = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImportingMov(true);
    try {
      const res = await reportsAPI.importMovements(file);
      const { imported, errors } = res.data;
      if (imported > 0) {
        toast.success(`✅ ${imported} movimientos importados`);
        loadMovements(movFilters);
        setTab('movimientos');
      } else {
        toast.error('No se importó ningún movimiento');
      }
      if (errors?.length) {
        errors.forEach(err => toast.error(err, { duration: 5000 }));
      }
    } catch (e) { toast.error(e.response?.data?.error || 'Error al importar'); }
    finally { setImportingMov(false); e.target.value = ''; }
  };

  const downloadMovementsTemplate = async () => {
    try {
      const res = await reportsAPI.getMovementsTemplate();
      downloadBlob(res.data, 'plantilla_movimientos.xlsx');
    } catch { toast.error('Error al descargar plantilla'); }
  };

  const handleImportUsers = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImportingUsers(true);
    try {
      const res = await usersAPI.importUsers(file);
      const { imported, errors } = res.data;
      if (imported > 0) {
        toast.success(`✅ ${imported} usuarios importados correctamente`);
      } else {
        toast.error('No se importó ningún usuario');
      }
      if (errors?.length) {
        errors.forEach(err => toast.error(err, { duration: 5000 }));
      }
    } catch (e) { toast.error(e.response?.data?.error || 'Error al importar'); }
    finally { setImportingUsers(false); e.target.value = ''; }
  };

  const downloadUsersTemplate = async () => {
    try {
      const res = await usersAPI.getUsersTemplate();
      downloadBlob(res.data, 'plantilla_usuarios.xlsx');
    } catch { toast.error('Error al descargar plantilla'); }
  };

  const movLabels = { entrada: 'Entrada', asignacion: 'Asignación', transferencia: 'Transferencia', devolucion: 'Devolución', baja: 'Baja' };
  const conditionBadge = { nuevo: 'badge-blue', bueno: 'badge-green', regular: 'badge-amber', malo: 'badge-red', baja: 'badge-gray' };
  const typeBadge = { equipo: 'badge-blue', mobiliario: 'badge-teal', insumo: 'badge-amber' };
  const movColors = { entrada: 'badge-green', asignacion: 'badge-blue', transferencia: 'badge-purple', devolucion: 'badge-amber', baja: 'badge-red' };

  return (
    <>
      <div className="page-header">
        <div><h2>Reportes</h2><p>Exportación e importación de datos del inventario</p></div>
      </div>

      <div className="page-body">
        {/* Import cards */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:16, marginBottom:20 }}>
          {/* Importar activos */}
          <div className="card card-body" style={{ padding:'18px 20px' }}>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
              <div style={{ width:36, height:36, borderRadius:8, background:'#eff6ff', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <Package size={18} color="var(--primary-light)" />
              </div>
              <div>
                <div style={{ fontWeight:700, fontSize:14, color:'var(--gray-800)' }}>Importar Activos</div>
                <div style={{ fontSize:12, color:'var(--gray-500)' }}>Se agregan al Almacén Central</div>
              </div>
            </div>
            <p style={{ fontSize:12.5, color:'var(--gray-500)', marginBottom:14, lineHeight:1.5 }}>
              Columnas requeridas: <code>nombre</code>, <code>categoria</code>.<br/>
              Opcionales: codigo, marca, modelo, serie, condicion, fecha_compra, valor, cantidad, ubicacion.
            </p>
            <div style={{ display:'flex', gap:8 }}>
              <button className="btn btn-secondary btn-sm" onClick={downloadTemplate} style={{ flex:1 }}>
                <FileDown size={14} /> Descargar Plantilla
              </button>
              <label className="btn btn-success btn-sm" style={{ cursor:'pointer', flex:1, justifyContent:'center' }}>
                <FileUp size={14} /> {importing ? 'Importando...' : 'Cargar Excel'}
                <input type="file" accept=".xlsx,.xls" style={{ display:'none' }} onChange={handleImport} disabled={importing} />
              </label>
            </div>
          </div>

          {/* Importar movimientos */}
          <div className="card card-body" style={{ padding:'18px 20px' }}>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
              <div style={{ width:36, height:36, borderRadius:8, background:'#f0fdf4', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <ArrowLeftRight size={18} color="var(--success)" />
              </div>
              <div>
                <div style={{ fontWeight:700, fontSize:14, color:'var(--gray-800)' }}>Importar Movimientos</div>
                <div style={{ fontSize:12, color:'var(--gray-500)' }}>Carga masiva del histórico</div>
              </div>
            </div>
            <p style={{ fontSize:12.5, color:'var(--gray-500)', marginBottom:14, lineHeight:1.5 }}>
              Columnas requeridas: <code>codigo</code>, <code>tipo</code>.<br/>
              Tipos: entrada, asignacion, transferencia, devolucion, baja.
            </p>
            <div style={{ display:'flex', gap:8 }}>
              <button className="btn btn-secondary btn-sm" onClick={downloadMovementsTemplate} style={{ flex:1 }}>
                <FileDown size={14} /> Descargar Plantilla
              </button>
              <label className="btn btn-success btn-sm" style={{ cursor:'pointer', flex:1, justifyContent:'center' }}>
                <FileUp size={14} /> {importingMov ? 'Importando...' : 'Cargar Excel'}
                <input type="file" accept=".xlsx,.xls" style={{ display:'none' }} onChange={handleImportMovements} disabled={importingMov} />
              </label>
            </div>
          </div>

          {/* Importar usuarios */}
          <div className="card card-body" style={{ padding:'18px 20px' }}>
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:10 }}>
              <div style={{ width:36, height:36, borderRadius:8, background:'#fdf4ff', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                <Users size={18} color="#9333ea" />
              </div>
              <div>
                <div style={{ fontWeight:700, fontSize:14, color:'var(--gray-800)' }}>Importar Usuarios</div>
                <div style={{ fontSize:12, color:'var(--gray-500)' }}>Carga masiva con roles y áreas</div>
              </div>
            </div>
            <p style={{ fontSize:12.5, color:'var(--gray-500)', marginBottom:14, lineHeight:1.5 }}>
              Columnas requeridas: <code>nombre</code>, <code>email</code>.<br/>
              Opcionales: rol, contrasena, area, telefono.
            </p>
            <div style={{ display:'flex', gap:8 }}>
              <button className="btn btn-secondary btn-sm" onClick={downloadUsersTemplate} style={{ flex:1 }}>
                <FileDown size={14} /> Descargar Plantilla
              </button>
              <label className="btn btn-success btn-sm" style={{ cursor:'pointer', flex:1, justifyContent:'center' }}>
                <FileUp size={14} /> {importingUsers ? 'Importando...' : 'Cargar Excel'}
                <input type="file" accept=".xlsx,.xls" style={{ display:'none' }} onChange={handleImportUsers} disabled={importingUsers} />
              </label>
            </div>
          </div>
        </div>

        <div className="tabs">
          <div className={`tab ${tab === 'inventario' ? 'active' : ''}`} onClick={() => { setTab('inventario'); loadInventory(invFilters); }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Package size={14} />Inventario</span>
          </div>
          <div className={`tab ${tab === 'movimientos' ? 'active' : ''}`} onClick={() => { setTab('movimientos'); loadMovements(movFilters); }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><ArrowLeftRight size={14} />Movimientos</span>
          </div>
        </div>

        {tab === 'inventario' && (
          <div className="card">
            <div className="card-header">
              <div className="filters-bar" style={{ margin: 0, flex: 1 }}>
                <select className="filter-select" value={invFilters.area_id}
                  onChange={e => { const v = { ...invFilters, area_id: e.target.value }; setInvFilters(v); loadInventory(v); }}>
                  <option value="">Todas las áreas</option>
                  {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <select className="filter-select" value={invFilters.type}
                  onChange={e => { const v = { ...invFilters, type: e.target.value }; setInvFilters(v); loadInventory(v); }}>
                  <option value="">Todos los tipos</option>
                  <option value="equipo">Equipos</option>
                  <option value="mobiliario">Mobiliario</option>
                  <option value="insumo">Insumos</option>
                </select>
                <span style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{inventoryData.length} registros</span>
              </div>
              <div style={{ display:'flex', gap:6 }}>
                {invFilters.area_id && (
                  <>
                    <button className="btn btn-secondary btn-sm" title="Ver reporte PDF formal" onClick={() => navigate(`/areas/${invFilters.area_id}/report`)}>
                      <Printer size={14}/> Reporte PDF
                    </button>
                    <button className="btn btn-secondary btn-sm" onClick={async () => { try { const r = await reportsAPI.exportAreaInventoryExcel(invFilters.area_id); downloadBlob(r.data, `inventario_area.xlsx`); } catch { toast.error('Error al exportar'); } }}>
                      <FileDown size={14}/> Excel del Área
                    </button>
                  </>
                )}
                <button className="btn btn-success btn-sm" onClick={exportInventory}>
                  <FileDown size={14} /> Exportar Excel
                </button>
              </div>
            </div>
            {loading ? <div className="loading"><div className="spinner" /></div> : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Código</th><th>Activo</th><th>Tipo</th><th>Categoría</th><th>Marca</th>
                      <th>Modelo</th><th>Serie</th><th>Condición</th><th>Área</th>
                      <th>Cantidad</th><th>Ubicación</th><th>Responsable</th><th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventoryData.length === 0 ? (
                      <tr><td colSpan={13} style={{ textAlign: 'center', padding: 40, color: 'var(--gray-400)' }}>Sin registros</td></tr>
                    ) : inventoryData.map((row, i) => (
                      <tr key={i}>
                        <td><code style={{ fontSize: 11.5, background: 'var(--gray-100)', padding: '2px 6px', borderRadius: 4 }}>{row.code}</code></td>
                        <td style={{ fontWeight: 600, fontSize: 13 }}>{row.activo}</td>
                        <td><span className={`badge ${typeBadge[row.tipo]}`}>{row.tipo}</span></td>
                        <td style={{ fontSize: 12.5, color: 'var(--gray-600)' }}>{row.categoria}</td>
                        <td style={{ fontSize: 12.5, color: 'var(--gray-600)' }}>{row.marca || '—'}</td>
                        <td style={{ fontSize: 12.5, color: 'var(--gray-600)' }}>{row.modelo || '—'}</td>
                        <td style={{ fontSize: 12, color: 'var(--gray-500)' }}>{row.serie || '—'}</td>
                        <td><span className={`badge ${conditionBadge[row.condicion]}`}>{row.condicion}</span></td>
                        <td style={{ fontSize: 12.5, fontWeight: 500 }}>{row.area}</td>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{row.cantidad}</td>
                        <td style={{ fontSize: 12, color: 'var(--gray-500)' }}>{row.ubicacion || '—'}</td>
                        <td style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{row.responsable || '—'}</td>
                        <td style={{ fontSize: 12.5 }}>{row.valor ? `$${Number(row.valor).toLocaleString('es-MX')}` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'movimientos' && (
          <div className="card">
            <div className="card-header">
              <div className="filters-bar" style={{ margin: 0, flex: 1 }}>
                <select className="filter-select" value={movFilters.type}
                  onChange={e => { const v = { ...movFilters, type: e.target.value }; setMovFilters(v); loadMovements(v); }}>
                  <option value="">Todos los movimientos</option>
                  {Object.entries(movLabels).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
                <input className="form-control" type="date" style={{ width: 160 }} value={movFilters.from_date}
                  onChange={e => { const v = { ...movFilters, from_date: e.target.value }; setMovFilters(v); loadMovements(v); }} />
                <span style={{ color: 'var(--gray-400)', fontSize: 12 }}>a</span>
                <input className="form-control" type="date" style={{ width: 160 }} value={movFilters.to_date}
                  onChange={e => { const v = { ...movFilters, to_date: e.target.value }; setMovFilters(v); loadMovements(v); }} />
                <span style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{movData.length} registros</span>
              </div>
              <button className="btn btn-success btn-sm" onClick={exportMovements}>
                <FileDown size={14} /> Exportar Excel
              </button>
            </div>
            {loading ? <div className="loading"><div className="spinner" /></div> : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr><th>Fecha</th><th>Tipo</th><th>Activo</th><th>Cantidad</th><th>Área Origen</th><th>Área Destino</th><th>Usuario</th><th>Responsable</th><th>Ref.</th></tr>
                  </thead>
                  <tbody>
                    {movData.length === 0 ? (
                      <tr><td colSpan={9} style={{ textAlign: 'center', padding: 40, color: 'var(--gray-400)' }}>Sin registros</td></tr>
                    ) : movData.map((row, i) => (
                      <tr key={i}>
                        <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{row.fecha ? new Date(row.fecha).toLocaleString('es-MX') : '—'}</td>
                        <td><span className={`badge ${movColors[row.tipo_movimiento]}`}>{movLabels[row.tipo_movimiento] || row.tipo_movimiento}</span></td>
                        <td style={{ fontWeight: 600, fontSize: 13 }}>{row.activo}<br /><code style={{ fontSize: 11, fontWeight: 400, color: 'var(--gray-500)' }}>{row.codigo}</code></td>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{row.cantidad}</td>
                        <td style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{row.area_origen || '—'}</td>
                        <td style={{ fontSize: 12.5, fontWeight: 500 }}>{row.area_destino || '—'}</td>
                        <td style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{row.usuario}</td>
                        <td style={{ fontSize: 12.5, color: 'var(--gray-500)' }}>{row.responsable || '—'}</td>
                        <td style={{ fontSize: 11.5, color: 'var(--gray-400)' }}>{row.referencia || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default ReportsPage;
