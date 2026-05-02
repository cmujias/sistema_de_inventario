import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { assetsAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Plus, Search, Eye, Edit, Trash2, Package, ImageOff } from 'lucide-react';
import toast from 'react-hot-toast';
import AssetModal from './AssetModal';

const conditionBadge = { nuevo: 'badge-blue', bueno: 'badge-green', regular: 'badge-amber', malo: 'badge-red', baja: 'badge-gray' };
const typeBadge = { equipo: 'badge-blue', mobiliario: 'badge-teal', insumo: 'badge-amber' };
const typeLabel = { equipo: 'Equipo', mobiliario: 'Mobiliario', insumo: 'Insumo' };

const AssetsPage = () => {
  const { isAlmacen, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [assets, setAssets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editAsset, setEditAsset] = useState(null);
  const [filters, setFilters] = useState({ search: '', type: '', condition: '', category_id: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, cRes] = await Promise.all([assetsAPI.getAll(filters), assetsAPI.getCategories()]);
      setAssets(aRes.data);
      setCategories(cRes.data);
    } catch { toast.error('Error cargando activos'); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (id, name) => {
    if (!window.confirm(`¿Eliminar el activo "${name}"?`)) return;
    try { await assetsAPI.delete(id); toast.success('Activo eliminado'); load(); }
    catch (e) { toast.error(e.response?.data?.error || 'Error al eliminar'); }
  };

  const handleSaved = () => { setShowModal(false); setEditAsset(null); load(); };

  return (
    <>
      <div className="page-header">
        <div><h2>Activos</h2><p>Gestión de equipos, mobiliario e insumos</p></div>
        {isAlmacen() && (
          <button className="btn btn-primary" onClick={() => { setEditAsset(null); setShowModal(true); }}>
            <Plus size={16} /> Nuevo Activo
          </button>
        )}
      </div>

      <div className="page-body">
        <div className="card">
          <div className="card-header">
            <div className="filters-bar" style={{ margin: 0, flex: 1 }}>
              <div className="search-input">
                <Search size={15} />
                <input className="form-control" placeholder="Buscar por nombre, código, marca..."
                  value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })} />
              </div>
              <select className="filter-select" value={filters.type} onChange={e => setFilters({ ...filters, type: e.target.value })}>
                <option value="">Todos los tipos</option>
                <option value="equipo">Equipos</option>
                <option value="mobiliario">Mobiliario</option>
                <option value="insumo">Insumos</option>
              </select>
              <select className="filter-select" value={filters.condition} onChange={e => setFilters({ ...filters, condition: e.target.value })}>
                <option value="">Todas las condiciones</option>
                <option value="nuevo">Nuevo</option>
                <option value="bueno">Bueno</option>
                <option value="regular">Regular</option>
                <option value="malo">Malo</option>
                <option value="baja">Baja</option>
              </select>
              <select className="filter-select" value={filters.category_id} onChange={e => setFilters({ ...filters, category_id: e.target.value })}>
                <option value="">Todas las categorías</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {(filters.search || filters.type || filters.condition || filters.category_id) && (
                <button className="btn btn-secondary btn-sm" onClick={() => setFilters({ search: '', type: '', condition: '', category_id: '' })}>Limpiar</button>
              )}
            </div>
            <span style={{ fontSize: 12.5, color: 'var(--gray-500)', marginLeft: 12, whiteSpace: 'nowrap' }}>{assets.length} activos</span>
          </div>

          {loading ? <div className="loading"><div className="spinner" /></div> : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Imagen</th><th>Código</th><th>Activo</th><th>Tipo</th><th>Categoría</th>
                    <th>Marca / Modelo</th><th>Condición</th><th>Stock Total</th><th>Valor</th><th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {assets.length === 0 ? (
                    <tr><td colSpan={10}><div className="empty-state"><Package size={40} /><h3>Sin activos</h3><p>No hay activos que coincidan con los filtros</p></div></td></tr>
                  ) : assets.map(asset => (
                    <tr key={asset.id}>
                      <td>
                        {asset.image_url ? (
                          <img src={`http://${window.location.hostname}:5000${asset.image_url}`} alt={asset.name}
                            style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--gray-200)' }} />
                        ) : (
                          <div style={{ width: 40, height: 40, background: 'var(--gray-100)', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <ImageOff size={16} color="var(--gray-400)" />
                          </div>
                        )}
                      </td>
                      <td><code style={{ fontSize: 12, background: 'var(--gray-100)', padding: '2px 7px', borderRadius: 5 }}>{asset.code}</code></td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--gray-800)' }}>{asset.name}</div>
                        {asset.serial_number && <div style={{ fontSize: 11.5, color: 'var(--gray-500)' }}>S/N: {asset.serial_number}</div>}
                      </td>
                      <td><span className={`badge ${typeBadge[asset.category_type]}`}>{typeLabel[asset.category_type]}</span></td>
                      <td style={{ color: 'var(--gray-600)' }}>{asset.category_name}</td>
                      <td style={{ color: 'var(--gray-600)' }}>
                        {asset.brand || '-'}{asset.model ? ` / ${asset.model}` : ''}
                      </td>
                      <td><span className={`badge ${conditionBadge[asset.condition]}`}>{asset.condition}</span></td>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>
                        <span style={{ color: asset.total_quantity === 0 ? 'var(--danger)' : 'var(--gray-800)' }}>
                          {asset.total_quantity}
                        </span>
                        {asset.stock_almacen > 0 && (
                          <div style={{ fontSize: 11, color: 'var(--success)' }}>({asset.stock_almacen} almacén)</div>
                        )}
                      </td>
                      <td style={{ color: 'var(--gray-600)' }}>
                        {asset.purchase_value ? `$${Number(asset.purchase_value).toLocaleString('es-MX')}` : '-'}
                      </td>
                      <td>
                        <div className="table-actions">
                          <button className="btn btn-ghost btn-icon btn-sm" title="Ver detalle" onClick={() => navigate(`/assets/${asset.id}`)}>
                            <Eye size={15} />
                          </button>
                          {isAlmacen() && (
                            <button className="btn btn-ghost btn-icon btn-sm" title="Editar" onClick={() => { setEditAsset(asset); setShowModal(true); }}>
                              <Edit size={15} />
                            </button>
                          )}
                          {isAdmin() && (
                            <button className="btn btn-ghost btn-icon btn-sm" title="Eliminar" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(asset.id, asset.name)}>
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <AssetModal asset={editAsset} onClose={() => { setShowModal(false); setEditAsset(null); }} onSaved={handleSaved} categories={categories} />
      )}
    </>
  );
};

export default AssetsPage;
