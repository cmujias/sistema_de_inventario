import React, { useState, useEffect } from 'react';
import { assetsAPI } from '../../services/api';
import { X, Upload } from 'lucide-react';
import toast from 'react-hot-toast';

const AssetModal = ({ asset, onClose, onSaved, categories }) => {
  const [form, setForm] = useState({
    name: '', description: '', category_id: '', brand: '', model: '', serial_number: '',
    color: '', condition: 'bueno', purchase_date: '', purchase_value: '',
    warranty_date: '', notes: '',
  });
  const [suppliers, setSuppliers] = useState([]);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    assetsAPI.getSuppliers().then(r => setSuppliers(r.data));
    if (asset) {
      setForm({
        name: asset.name || '', description: asset.description || '', category_id: asset.category_id || '',
        brand: asset.brand || '', model: asset.model || '', serial_number: asset.serial_number || '',
        color: asset.color || '', condition: asset.condition || 'bueno',
        purchase_date: asset.purchase_date?.split('T')[0] || '', purchase_value: asset.purchase_value || '',
        warranty_date: asset.warranty_date?.split('T')[0] || '', supplier_id: asset.supplier_id || '', notes: asset.notes || '',
      });
      if (asset.image_url) setImagePreview(`http://${window.location.hostname}:5000${asset.image_url}`);
    }
  }, [asset]);

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (v !== '') fd.append(k, v); });
      if (imageFile) fd.append('image', imageFile);
      if (asset) await assetsAPI.update(asset.id, fd);
      else await assetsAPI.create(fd);
      toast.success(asset ? 'Activo actualizado' : 'Activo creado');
      onSaved();
    } catch (e) { toast.error(e.response?.data?.error || 'Error al guardar'); }
    finally { setSaving(false); }
  };

  const f = (field, val) => setForm(p => ({ ...p, [field]: val }));

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <span className="modal-title">{asset ? 'Editar Activo' : 'Nuevo Activo'}</span>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Nombre del activo</label>
                <input className="form-control" value={form.name} onChange={e => f('name', e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label required">Categoría</label>
                <select className="form-control form-select" value={form.category_id} onChange={e => f('category_id', e.target.value)} required>
                  <option value="">Seleccionar...</option>
                  {['equipo', 'mobiliario', 'insumo'].map(type => (
                    <optgroup key={type} label={type.charAt(0).toUpperCase() + type.slice(1) + 's'}>
                      {categories.filter(c => c.type === type).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Descripción</label>
              <textarea className="form-control" rows={2} value={form.description} onChange={e => f('description', e.target.value)} />
            </div>

            <div className="form-row-3">
              <div className="form-group">
                <label className="form-label">Marca</label>
                <input className="form-control" value={form.brand} onChange={e => f('brand', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Modelo</label>
                <input className="form-control" value={form.model} onChange={e => f('model', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Número de serie</label>
                <input className="form-control" value={form.serial_number} onChange={e => f('serial_number', e.target.value)} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Color</label>
                <input className="form-control" value={form.color} onChange={e => f('color', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Condición</label>
                <select className="form-control form-select" value={form.condition} onChange={e => f('condition', e.target.value)}>
                  <option value="nuevo">Nuevo</option>
                  <option value="bueno">Bueno</option>
                  <option value="regular">Regular</option>
                  <option value="malo">Malo</option>
                  <option value="baja">Baja</option>
                </select>
              </div>
            </div>

            <div className="form-row-3">
              <div className="form-group">
                <label className="form-label">Fecha de compra</label>
                <input className="form-control" type="date" value={form.purchase_date} onChange={e => f('purchase_date', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Valor de compra ($)</label>
                <input className="form-control" type="number" value={form.purchase_value} onChange={e => f('purchase_value', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Garantía hasta</label>
                <input className="form-control" type="date" value={form.warranty_date} onChange={e => f('warranty_date', e.target.value)} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Proveedor</label>
                <select className="form-control form-select" value={form.supplier_id || ''} onChange={e => f('supplier_id', e.target.value)}>
                  <option value="">Sin proveedor</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Imagen del activo</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  {imagePreview && <img src={imagePreview} alt="preview" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--gray-200)' }} />}
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                    <Upload size={13} /> Subir imagen
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleImage} />
                  </label>
                </div>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Notas adicionales</label>
              <textarea className="form-control" rows={2} value={form.notes} onChange={e => f('notes', e.target.value)} />
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Guardando...' : asset ? 'Actualizar' : 'Crear Activo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AssetModal;
