import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Package, Eye, EyeOff, LogIn, Building2 } from 'lucide-react';
import { institutionsAPI } from '../../services/api';
import toast from 'react-hot-toast';

const LoginPage = () => {
  const [form, setForm] = useState({ email: '', password: '', institution: 'default' });
  const [institutions, setInstitutions] = useState([]);
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Intentar obtener la lista de instituciones (es una ruta publica de facto ahora)
    institutionsAPI.getAll()
      .then(res => {
        setInstitutions(res.data);
        const saved = localStorage.getItem('institution_id');
        if (saved && res.data.some(i => i.id === saved)) {
          setForm(f => ({ ...f, institution: saved }));
        } else if (res.data.length > 0) {
          setForm(f => ({ ...f, institution: res.data[0].id }));
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    localStorage.setItem('institution_id', form.institution);
    const result = await login(form.email, form.password);
    setLoading(false);
    if (result.success) { toast.success('Bienvenido al sistema'); navigate('/'); }
    else toast.error(result.error);
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="login-icon"><Package size={28} color="white" /></div>
          <h1>InventarioGov</h1>
          <p>Sistema de Gestión de Inventario Institucional</p>
        </div>

        <form onSubmit={handleSubmit}>
          {institutions.length > 1 && (
            <div className="form-group">
              <label className="form-label required">Institución</label>
              <div style={{ position: 'relative' }}>
                <Building2 size={16} color="var(--gray-400)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
                <select className="form-control form-select" style={{ paddingLeft: 36 }}
                  value={form.institution} onChange={e => setForm({ ...form, institution: e.target.value })} required>
                  {institutions.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label required">Correo electrónico</label>
            <input className="form-control" type="email" placeholder="usuario@institucion.com"
              value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
          </div>

          <div className="form-group">
            <label className="form-label required">Contraseña</label>
            <div style={{ position: 'relative' }}>
              <input className="form-control" type={showPass ? 'text' : 'password'}
                placeholder="••••••••" value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })} required
                style={{ paddingRight: 40 }} />
              <button type="button" onClick={() => setShowPass(!showPass)}
                style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--gray-400)' }}>
                {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}
            style={{ width: '100%', justifyContent: 'center', padding: '11px', fontSize: 15, marginTop: 8 }}>
            <LogIn size={17} /> {loading ? 'Ingresando...' : 'Iniciar Sesión'}
          </button>
        </form>

        <div style={{ marginTop: 24, padding: '14px', background: 'var(--gray-50)', borderRadius: 8, border: '1px solid var(--gray-200)' }}>
          <p style={{ fontSize: 11.5, color: 'var(--gray-500)', marginBottom: 8, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.5px' }}>Accesos de prueba</p>
          {[
            ['admin@inventario.com', 'Admin123!', 'Administrador'],
            ['almacen@inventario.com', 'Almacen123!', 'Almacén'],
            ['direccion@inventario.com', 'Area123!', 'Área'],
          ].map(([email, pass, role]) => (
            <div key={email} onClick={() => setForm({ email, password: pass })}
              style={{ cursor: 'pointer', padding: '5px 8px', borderRadius: 6, marginBottom: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              onMouseOver={e => e.currentTarget.style.background = 'var(--gray-100)'}
              onMouseOut={e => e.currentTarget.style.background = 'transparent'}>
              <span style={{ fontSize: 12, color: 'var(--gray-600)' }}>{email}</span>
              <span style={{ fontSize: 11, background: 'var(--gray-200)', padding: '1px 7px', borderRadius: 10, color: 'var(--gray-600)' }}>{role}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
