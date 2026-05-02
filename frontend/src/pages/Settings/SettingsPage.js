import React, { useState, useEffect, useRef } from 'react';
import { settingsAPI, assetsAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Save, Upload, Building2, Monitor, Tag, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import CategoriesSettings from './CategoriesSettings';
import InstitutionsSettings from './InstitutionsSettings';

const SettingsPage = () => {
  const { isAdmin } = useAuth();
  const [settings, setSettings] = useState({
    institution_name: '', it_responsible_name: '', it_responsible_title: '',
    institution_logo: '', prefix_equipo: 'EQ', prefix_mobiliario: 'MO',
    prefix_insumo: 'IN', prefix_padding: '3', warranty_alert_days: '30',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoPreview, setLogoPreview] = useState('');
  const [previews, setPreviews] = useState({ equipo:'', mobiliario:'', insumo:'' });
  const fileRef = useRef();

  useEffect(() => {
    settingsAPI.getAll().then(r => {
      setSettings(s => ({ ...s, ...r.data }));
      if (r.data.institution_logo) setLogoPreview(r.data.institution_logo);
    }).finally(() => setLoading(false));
  }, []);

  const set = (k, v) => setSettings(s => ({ ...s, [k]: v }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const { institution_logo, ...rest } = settings;
      await settingsAPI.update(rest);
      toast.success('Configuración guardada correctamente');
    } catch { toast.error('Error al guardar'); }
    finally { setSaving(false); }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const res = await settingsAPI.uploadLogo(file);
      setLogoPreview(res.data.logo);
      toast.success('Logo actualizado correctamente');
    } catch { toast.error('Error al subir logo'); }
    e.target.value = '';
  };

  const previewCode = async (type) => {
    try {
      // Save prefix first, then preview
      await settingsAPI.update({
        [`prefix_${type}`]: settings[`prefix_${type}`],
        prefix_padding: settings.prefix_padding,
      });
      const res = await assetsAPI.previewCode(type);
      setPreviews(p => ({ ...p, [type]: res.data.preview }));
    } catch { toast.error('Error al previsualizar'); }
  };

  if (loading) return <div className="loading"><div className="spinner"/></div>;

  const inputStyle = { background: isAdmin() ? 'white' : 'var(--gray-50)' };

  return (
    <>
      <div className="page-header">
        <div><h2>Configuración</h2><p>Datos institucionales y personalización</p></div>
        {isAdmin() && (
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            <Save size={15}/> {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        )}
      </div>

      <div className="page-body" style={{ maxWidth: 760 }}>

        {/* Logo */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <span className="card-title" style={{ display:'flex', alignItems:'center', gap:8 }}>
              <Building2 size={16}/> Logo Institucional
            </span>
          </div>
          <div className="card-body">
            <div style={{ display:'flex', alignItems:'flex-start', gap:24 }}>
              <div style={{ width:180, height:100, border:'2px dashed var(--gray-300)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', background:'var(--gray-50)', flexShrink:0, overflow:'hidden' }}>
                {logoPreview
                  ? <img src={logoPreview} alt="Logo" style={{ maxWidth:'100%', maxHeight:'100%', objectFit:'contain' }}/>
                  : <div style={{ textAlign:'center', color:'var(--gray-400)' }}><Building2 size={32}/><p style={{ fontSize:11, marginTop:4 }}>Sin logo</p></div>
                }
              </div>
              <div>
                <p style={{ fontSize:13.5, color:'var(--gray-600)', marginBottom:10 }}>El logo se muestra en la <strong>Hoja de Vida</strong> de equipos. Se guarda en la base de datos y no necesitas cargarlo cada vez.</p>
                <p style={{ fontSize:12, color:'var(--gray-400)', marginBottom:14 }}>JPG, PNG, SVG · Máx. 2MB · Recomendado 300×100 px</p>
                {isAdmin() && (
                  <label className="btn btn-secondary" style={{ cursor:'pointer' }}>
                    <Upload size={14}/> {logoPreview ? 'Cambiar Logo' : 'Subir Logo'}
                    <input ref={fileRef} type="file" accept="image/*" style={{ display:'none' }} onChange={handleLogoUpload}/>
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Institution */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <span className="card-title" style={{ display:'flex', alignItems:'center', gap:8 }}><Building2 size={16}/> Datos de la Institución</span>
          </div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">Nombre de la Institución</label>
              <input className="form-control" style={inputStyle} value={settings.institution_name||''} disabled={!isAdmin()}
                onChange={e => set('institution_name', e.target.value)} placeholder="Nombre completo"/>
            </div>
          </div>
        </div>

        {/* IT Responsible */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <span className="card-title" style={{ display:'flex', alignItems:'center', gap:8 }}><Monitor size={16}/> Responsable de TI</span>
          </div>
          <div className="card-body">
            <p style={{ fontSize:13, color:'var(--gray-500)', marginBottom:14 }}>Datos que aparecen en el bloque de <strong>firma TI</strong> al imprimir la Hoja de Vida.</p>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Nombre del Responsable TI</label>
                <input className="form-control" style={inputStyle} value={settings.it_responsible_name||''} disabled={!isAdmin()}
                  onChange={e => set('it_responsible_name', e.target.value)} placeholder="Ing. Juan Pérez"/>
              </div>
              <div className="form-group">
                <label className="form-label">Cargo / Título</label>
                <input className="form-control" style={inputStyle} value={settings.it_responsible_title||''} disabled={!isAdmin()}
                  onChange={e => set('it_responsible_title', e.target.value)} placeholder="Jefe de Sistemas"/>
              </div>
            </div>
          </div>
        </div>

        {/* Prefixes */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <span className="card-title" style={{ display:'flex', alignItems:'center', gap:8 }}><Tag size={16}/> Prefijos de Códigos de Activos</span>
          </div>
          <div className="card-body">
            <p style={{ fontSize:13, color:'var(--gray-500)', marginBottom:16 }}>
              Define el prefijo y el número de dígitos para la codificación automática de activos.
              El sistema generará códigos como <code>{settings.prefix_equipo||'EQ'}-{'1'.padStart(parseInt(settings.prefix_padding)||3,'0')}</code>.
            </p>

            <div className="form-group">
              <label className="form-label">Dígitos del número correlativo</label>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <select className="form-control form-select" style={{ ...inputStyle, maxWidth:120 }}
                  value={settings.prefix_padding||'3'} disabled={!isAdmin()}
                  onChange={e => set('prefix_padding', e.target.value)}>
                  {['2','3','4','5'].map(n => <option key={n} value={n}>{n} dígitos (ej: {'1'.padStart(parseInt(n),'0')})</option>)}
                </select>
              </div>
            </div>

            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:16, marginTop:8 }}>
              {[
                { key:'prefix_equipo', label:'Prefijo Equipos', example:'Computadoras, Proyectores…', type:'equipo', color:'#eff6ff' },
                { key:'prefix_mobiliario', label:'Prefijo Mobiliario', example:'Escritorios, Sillas…', type:'mobiliario', color:'#f0fdfa' },
                { key:'prefix_insumo', label:'Prefijo Insumos', example:'Papelería, Consumibles…', type:'insumo', color:'#fffbeb' },
              ].map(({ key, label, example, type, color }) => (
                <div key={key} style={{ background: color, borderRadius:10, padding:14, border:'1px solid var(--gray-200)' }}>
                  <div style={{ fontSize:12, fontWeight:700, color:'var(--gray-600)', marginBottom:8 }}>{label}</div>
                  <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:8 }}>
                    <input className="form-control" style={{ fontWeight:700, fontSize:15, textAlign:'center', maxWidth:80, background:'white' }}
                      value={settings[key]||''} disabled={!isAdmin()}
                      onChange={e => set(key, e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6))}
                      maxLength={6} placeholder="EQ"/>
                    <span style={{ color:'var(--gray-400)', fontWeight:700 }}>-</span>
                    <span style={{ fontSize:13, fontWeight:700, color:'var(--gray-500)' }}>{'001'.slice(-parseInt(settings.prefix_padding||3))}</span>
                  </div>
                  <div style={{ fontSize:11, color:'var(--gray-500)', marginBottom:10 }}>{example}</div>
                  {isAdmin() && (
                    <button type="button" className="btn btn-secondary btn-sm" style={{ width:'100%', justifyContent:'center' }}
                      onClick={() => previewCode(type)}>
                      <Eye size={12}/> Previsualizar
                    </button>
                  )}
                  {previews[type] && (
                    <div style={{ marginTop:8, textAlign:'center', padding:'6px', background:'white', borderRadius:6, border:'1px solid var(--gray-200)' }}>
                      <span style={{ fontSize:12, color:'var(--gray-500)' }}>Próximo: </span>
                      <code style={{ fontSize:13, fontWeight:700, color:'var(--primary-light)' }}>{previews[type]}</code>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="alert alert-info" style={{ marginTop:16 }}>
              <Tag size={14} style={{ flexShrink:0 }}/>
              <span>Los prefijos solo afectan a los <strong>activos nuevos</strong>. Los códigos ya existentes no se modifican.</span>
            </div>
          </div>
        </div>

        {/* Alerts */}
        <div className="card">
          <div className="card-header">
            <span className="card-title" style={{ display:'flex', alignItems:'center', gap:8 }}>⚙️ Alertas y Notificaciones</span>
          </div>
          <div className="card-body">
            <div className="form-group" style={{ maxWidth:300 }}>
              <label className="form-label">Días de anticipación para alerta de garantía</label>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <input className="form-control" style={{ ...inputStyle, maxWidth:100 }} type="number" min="7" max="365"
                  value={settings.warranty_alert_days||'30'} disabled={!isAdmin()}
                  onChange={e => set('warranty_alert_days', e.target.value)}/>
                <span style={{ fontSize:13, color:'var(--gray-500)' }}>días antes del vencimiento</span>
              </div>
              <p style={{ fontSize:12, color:'var(--gray-400)', marginTop:6 }}>El dashboard mostrará una alerta cuando la garantía de un activo esté próxima a vencer.</p>
            </div>
          </div>
        </div>

        <CategoriesSettings />
        <InstitutionsSettings />

      </div>
    </>
  );
};
export default SettingsPage;
