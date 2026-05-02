import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/layout/Layout';
import LoginPage from './pages/Auth/LoginPage';
import Dashboard from './pages/Dashboard/Dashboard';
import AssetsPage from './pages/Assets/AssetsPage';
import AssetDetail from './pages/Assets/AssetDetail';
import AreasPage from './pages/Areas/AreasPage';
import AreaDetail from './pages/Areas/AreaDetail';
import UsersPage from './pages/Users/UsersPage';
import MovementsPage from './pages/Movements/MovementsPage';
import MaintenancePage from './pages/Maintenance/MaintenancePage';
import ReportsPage from './pages/Reports/ReportsPage';
import LoansPage from './pages/Loans/LoansPage';
import CredentialsPage from './pages/Credentials/CredentialsPage';
import SettingsPage from './pages/Settings/SettingsPage';
import EquipmentProfile from './pages/EquipmentProfile/EquipmentProfile';
import AreaInventoryReport from './pages/Reports/AreaInventoryReport';
import './index.css';

const PrivateRoute = ({ children, roles }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace/>;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace/>;
  return children;
};

const AppRoutes = () => {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace/> : <LoginPage/>}/>
      <Route path="/" element={<PrivateRoute><Layout/></PrivateRoute>}>
        <Route index element={<Dashboard/>}/>
        <Route path="assets" element={<AssetsPage/>}/>
        <Route path="assets/:id" element={<AssetDetail/>}/>
        <Route path="areas" element={<AreasPage/>}/>
        <Route path="areas/:id" element={<AreaDetail/>}/>
        <Route path="users" element={<PrivateRoute roles={['admin']}><UsersPage/></PrivateRoute>}/>
        <Route path="movements" element={<MovementsPage/>}/>
        <Route path="maintenance" element={<MaintenancePage/>}/>
        <Route path="reports" element={<PrivateRoute roles={['admin','almacen']}><ReportsPage/></PrivateRoute>}/>
        <Route path="loans" element={<LoansPage/>}/>
        <Route path="credentials" element={<CredentialsPage/>}/>
        <Route path="settings" element={<PrivateRoute roles={['admin','almacen']}><SettingsPage/></PrivateRoute>}/>
        <Route path="equipment-profile/:id" element={<EquipmentProfile/>}/>
        <Route path="areas/:id/report" element={<AreaInventoryReport/>}/>
      </Route>
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes/>
        <Toaster position="top-right" toastOptions={{ duration:3500, style:{ fontSize:'13.5px', borderRadius:'10px', boxShadow:'0 4px 12px rgba(0,0,0,.15)' } }}/>
      </BrowserRouter>
    </AuthProvider>
  );
}
export default App;
