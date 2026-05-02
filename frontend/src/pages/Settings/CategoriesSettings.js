import React, { useState, useEffect } from 'react';
import { categoriesAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Layers, Plus, Edit, Trash2, Check, X } from 'lucide-react';
import toast from 'react-hot-toast';

const CategoriesSettings = () => {
  const { isAdmin } = useAuth();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({ name: '', type: 'equipo', description: '' });
  const [isAdding, setIsAdding] = useState(false);

  const fetchCategories = async () => {
    try {
      const res = await categoriesAPI.getAll();
      setCategories(res.data);
    } catch {
      toast.error('Error al cargar categorías');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleEdit = (cat) => {
    setEditingId(cat.id);
    setFormData({ name: cat.name, type: cat.type, description: cat.description || '' });
    setIsAdding(false);
  };

  const handleAdd = () => {
    setIsAdding(true);
    setEditingId(null);
    setFormData({ name: '', type: 'equipo', description: '' });
  };

  const handleCancel = () => {
    setEditingId(null);
    setIsAdding(false);
  };

  const handleSave = async () => {
    if (!formData.name) return toast.error('El nombre es requerido');
    try {
      if (editingId) {
        await categoriesAPI.update(editingId, formData);
        toast.success('Categoría actualizada');
      } else {
        await categoriesAPI.create(formData);
        toast.success('Categoría creada');
      }
      fetchCategories();
      handleCancel();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al guardar');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar esta categoría?')) return;
    try {
      await categoriesAPI.delete(id);
      toast.success('Categoría eliminada');
      fetchCategories();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al eliminar');
    }
  };

  if (!isAdmin()) return null;

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span className="card-title" style={{ display:'flex', alignItems:'center', gap:8 }}>
          <Layers size={16}/> Gestión de Categorías
        </span>
        {!isAdding && !editingId && (
          <button className="btn btn-secondary btn-sm" onClick={handleAdd}>
            <Plus size={14}/> Nueva Categoría
          </button>
        )}
      </div>
      <div className="card-body">
        {loading ? <p>Cargando categorías...</p> : (
          <>
            <p style={{ fontSize:13, color:'var(--gray-500)', marginBottom:16 }}>
              Administra las categorías de los activos (ej. Aires Acondicionados, Papeleras de Reciclaje).
            </p>
            
            <table className="table" style={{ fontSize: 13 }}>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Tipo</th>
                  <th>Descripción</th>
                  <th style={{ width: 100, textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {isAdding && (
                  <tr>
                    <td><input className="form-control form-control-sm" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Nombre..." autoFocus /></td>
                    <td>
                      <select className="form-control form-control-sm" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})}>
                        <option value="equipo">Equipo</option>
                        <option value="mobiliario">Mobiliario</option>
                        <option value="insumo">Insumo</option>
                      </select>
                    </td>
                    <td><input className="form-control form-control-sm" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Opcional..." /></td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display:'flex', gap:4, justifyContent:'flex-end' }}>
                        <button className="btn btn-primary btn-sm" style={{ padding: '4px 8px' }} onClick={handleSave}><Check size={14}/></button>
                        <button className="btn btn-secondary btn-sm" style={{ padding: '4px 8px' }} onClick={handleCancel}><X size={14}/></button>
                      </div>
                    </td>
                  </tr>
                )}
                {categories.map(cat => (
                  <tr key={cat.id}>
                    {editingId === cat.id ? (
                      <>
                        <td><input className="form-control form-control-sm" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} autoFocus /></td>
                        <td>
                          <select className="form-control form-control-sm" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})}>
                            <option value="equipo">Equipo</option>
                            <option value="mobiliario">Mobiliario</option>
                            <option value="insumo">Insumo</option>
                          </select>
                        </td>
                        <td><input className="form-control form-control-sm" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} /></td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display:'flex', gap:4, justifyContent:'flex-end' }}>
                            <button className="btn btn-primary btn-sm" style={{ padding: '4px 8px' }} onClick={handleSave}><Check size={14}/></button>
                            <button className="btn btn-secondary btn-sm" style={{ padding: '4px 8px' }} onClick={handleCancel}><X size={14}/></button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td style={{ fontWeight: 500 }}>{cat.name}</td>
                        <td><span className={`badge badge-${cat.type === 'equipo' ? 'primary' : cat.type === 'mobiliario' ? 'secondary' : 'warning'}`}>{cat.type}</span></td>
                        <td style={{ color: 'var(--gray-500)' }}>{cat.description || '-'}</td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display:'flex', gap:4, justifyContent:'flex-end' }}>
                            <button className="btn btn-secondary btn-sm" style={{ padding: '4px 8px' }} onClick={() => handleEdit(cat)} title="Editar"><Edit size={14}/></button>
                            <button className="btn btn-secondary btn-sm" style={{ padding: '4px 8px', color: 'var(--danger)' }} onClick={() => handleDelete(cat.id)} title="Eliminar"><Trash2 size={14}/></button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
                {categories.length === 0 && !isAdding && (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', padding: '20px', color: 'var(--gray-400)' }}>No hay categorías registradas.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
};

export default CategoriesSettings;
