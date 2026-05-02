import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { notificationsAPI, institutionsAPI } from '../../services/api';
import { LayoutDashboard, Package, MapPin, Users, ArrowLeftRight, Wrench, BarChart3, LogOut, Building2, ArrowRightLeft, Settings, Shield, Bell, X } from 'lucide-react';

const navSections = [
  { title:'Principal', items:[{ to:'/', icon:LayoutDashboard, label:'Dashboard', roles:['admin','almacen','area'] }] },
  { title:'Inventario', items:[
    { to:'/assets', icon:Package, label:'Activos', roles:['admin','almacen','area'] },
    { to:'/areas', icon:Building2, label:'Áreas', roles:['admin','almacen','area'] },
    { to:'/movements', icon:ArrowLeftRight, label:'Movimientos', roles:['admin','almacen','area'] },
    { to:'/loans', icon:ArrowRightLeft, label:'Préstamos', roles:['admin','almacen','area'] },
  ]},
  { title:'Operaciones', items:[
    { to:'/maintenance', icon:Wrench, label:'Mantenimiento', roles:['admin','almacen','area'] },
    { to:'/credentials', icon:Shield, label:'Credenciales', roles:['admin','almacen','area'] },
    { to:'/reports', icon:BarChart3, label:'Reportes', roles:['admin','almacen'] },
    { to:'/users', icon:Users, label:'Usuarios', roles:['admin'] },
    { to:'/settings', icon:Settings, label:'Configuración', roles:['admin','almacen'] },
  ]},
];

const roleLabels = { admin:'Administrador', almacen:'Almacén', area:'Área' };

// Returns a relative time string like "hace 2 min"
const relativeTime = (dateStr) => {
  try {
    const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (diff < 60) return 'ahora mismo';
    if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
    return `hace ${Math.floor(diff / 86400)} d`;
  } catch { return ''; }
};

// Icon based on notification title prefix
const notifIcon = (title = '') => {
  if (title.startsWith('✅')) return { icon:'✅', color:'#16a34a' };
  if (title.startsWith('❌')) return { icon:'❌', color:'#dc2626' };
  if (title.startsWith('⏰')) return { icon:'⏰', color:'#d97706' };
  return { icon:'🔔', color:'var(--primary)' };
};

const Layout = () => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = React.useState([]);
  const [institutions, setInstitutions] = React.useState([]);
  const [showNotifs, setShowNotifs] = React.useState(false);
  const bellRef = React.useRef(null);
  const panelRef = React.useRef(null);
  const currentInst = localStorage.getItem('institution_id') || 'default';

  const loadNotifications = React.useCallback(() => {
    if (!user) return;
    notificationsAPI.getAll().then(res => setNotifications(res.data)).catch(() => {});
  }, [user]);

  React.useEffect(() => {
    if (!user) return;
    loadNotifications();
    if (isAdmin()) {
      institutionsAPI.getAll().then(res => setInstitutions(res.data)).catch(() => {});
    }
    // Poll every 60 seconds for new notifications
    const interval = setInterval(loadNotifications, 60000);
    return () => clearInterval(interval);
  }, [user, isAdmin, loadNotifications]);

  // Close panel on outside click
  React.useEffect(() => {
    if (!showNotifs) return;
    const handler = (e) => {
      if (!bellRef.current?.contains(e.target) && !panelRef.current?.contains(e.target)) {
        setShowNotifs(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showNotifs]);

  const handleLogout = () => { logout(); navigate('/login'); };
  const unreadCount = notifications.filter(n => !n.read).length;

  const handleMarkAsRead = async (id) => {
    try {
      await notificationsAPI.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: 1 } : n));
    } catch (e) {}
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationsAPI.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: 1 })));
    } catch (e) {}
  };

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div style={{display:'flex',alignItems:'center',gap:10}}>
            <div style={{width:36,height:36,background:'rgba(255,255,255,.15)',borderRadius:8,display:'flex',alignItems:'center',justifyContent:'center'}}>
              <Package size={20} color="white"/>
            </div>
            <div>
              <h1>InventarioGov</h1>
              <span>Sistema de Gestión v2</span>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navSections.map(section => {
            const visibleItems = section.items.filter(item => item.roles.includes(user?.role));
            if (!visibleItems.length) return null;
            return (
              <div key={section.title} className="nav-section">
                <div className="nav-section-title">{section.title}</div>
                {visibleItems.map(({ to, icon: Icon, label }) => (
                  <NavLink key={to} to={to} end={to==='/'} className={({ isActive }) => `nav-item${isActive?' active':''}`}>
                    <Icon size={17}/>{label}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            <div className="user-card-name">{user?.name}</div>
            <div className="user-card-role">{roleLabels[user?.role]}{user?.area_name?` · ${user.area_name}`:''}</div>
          </div>
          <button className="logout-btn" onClick={handleLogout}><LogOut size={15}/> Cerrar sesión</button>
        </div>
      </aside>

      <div className="main-content">
        {/* ── Top Bar ── */}
        <div className="layout-topbar">
          <div className="layout-topbar-actions">

            {/* Institution Selector */}
            {isAdmin() && institutions.length > 1 && (
              <select
                className="form-control form-select"
                style={{ padding: '5px 30px 5px 12px', fontSize: 13, height: 'auto', background: 'white', borderRadius: 20, border: '1px solid var(--gray-200)', fontWeight: 600, color: 'var(--primary)', cursor: 'pointer', minWidth: 160 }}
                value={currentInst}
                onChange={(e) => { localStorage.setItem('institution_id', e.target.value); window.location.reload(); }}
              >
                {institutions.map(inst => (
                  <option key={inst.id} value={inst.id}>{inst.name}</option>
                ))}
              </select>
            )}

            {/* Notification Bell */}
            <div style={{ position: 'relative' }} ref={bellRef}>
              <button
                className="btn btn-secondary btn-icon"
                style={{ borderRadius: '50%', background: 'white', position: 'relative' }}
                onClick={() => setShowNotifs(v => !v)}
              >
                <Bell size={18} color="var(--gray-600)"/>
                {unreadCount > 0 && (
                  <span style={{ position: 'absolute', top: -3, right: -3, background: 'var(--danger)', color: 'white', fontSize: 10, fontWeight: 'bold', width: 16, height: 16, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'pulse 1.5s infinite' }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div ref={panelRef} style={{ position: 'absolute', top: 46, right: 0, width: 340, background: 'white', borderRadius: 12, boxShadow: '0 8px 30px rgba(0,0,0,0.18)', border: '1px solid var(--gray-100)', overflow: 'hidden', zIndex: 300 }}>

                  {/* Header */}
                  <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--gray-100)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Notificaciones</h4>
                      {unreadCount > 0 && <span style={{ fontSize: 12, color: 'var(--primary)' }}>{unreadCount} sin leer</span>}
                    </div>
                    <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                      {unreadCount > 0 && (
                        <button style={{ padding: 0, fontSize: 12, color: 'var(--primary)', background: 'transparent', border: 'none', cursor:'pointer', fontWeight:600 }} onClick={handleMarkAllAsRead}>
                          Marcar todas
                        </button>
                      )}
                      <button style={{ background:'none', border:'none', cursor:'pointer', color:'var(--gray-400)', display:'flex', alignItems:'center' }} onClick={() => setShowNotifs(false)}>
                        <X size={15}/>
                      </button>
                    </div>
                  </div>

                  {/* List */}
                  <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: 32, textAlign: 'center', color: 'var(--gray-400)', fontSize: 13 }}>
                        <Bell size={28} style={{ marginBottom:8, opacity:.3 }}/>
                        <div>Sin notificaciones</div>
                      </div>
                    ) : (
                      notifications.map(n => {
                        const { icon, color } = notifIcon(n.title);
                        return (
                          <div
                            key={n.id}
                            onClick={() => !n.read && handleMarkAsRead(n.id)}
                            style={{ padding: '12px 16px', borderBottom: '1px solid var(--gray-50)', background: n.read ? 'white' : '#f0f7ff', cursor: n.read ? 'default' : 'pointer', display:'flex', gap:10, alignItems:'flex-start', transition:'background .15s' }}
                          >
                            <div style={{ fontSize:20, lineHeight:1, marginTop:1, flexShrink:0 }}>{icon}</div>
                            <div style={{ flex:1, minWidth:0 }}>
                              <div style={{ fontSize: 13, fontWeight: n.read ? 500 : 700, color: 'var(--gray-800)', marginBottom: 2 }}>
                                {/* Strip emoji from title for display */}
                                {n.title.replace(/^[✅❌⏰🔔]\s*/, '')}
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--gray-500)', lineHeight:1.4 }}>{n.message}</div>
                              <div style={{ fontSize: 11, color: 'var(--gray-400)', marginTop:4 }}>{relativeTime(n.created_at)}</div>
                            </div>
                            {!n.read && <div style={{ width:8, height:8, borderRadius:'50%', background:'var(--primary)', flexShrink:0, marginTop:5 }}/>}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* ── Page Content ── */}
        <Outlet/>
      </div>
    </div>
  );
};
export default Layout;
