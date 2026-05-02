import axios from 'axios';

// Usa el hostname del servidor actual para que funcione tanto en localhost
// como desde otros dispositivos en la misma red (ej: http://192.168.1.x:3000)
const API_URL = process.env.REACT_APP_API_URL ||
  `http://${window.location.hostname}:5000/api`;
const api = axios.create({ baseURL: API_URL, timeout: 30000 });

api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const institutionId = localStorage.getItem('institution_id');
  if (institutionId) config.headers['X-Institution-Id'] = institutionId;
  return config;
});
api.interceptors.response.use(res => res, err => {
  if (err.response?.status === 401) { localStorage.removeItem('token'); localStorage.removeItem('user'); window.location.href = '/login'; }
  return Promise.reject(err);
});

export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  profile: () => api.get('/auth/profile'),
  changePassword: (data) => api.put('/auth/change-password', data),
};
export const assetsAPI = {
  getAll: (params) => api.get('/assets', { params }),
  getOne: (id) => api.get(`/assets/${id}`),
  search: (q, area_id) => api.get('/assets/search', { params: { q, area_id } }),
  previewCode: (type) => api.get(`/assets/preview-code/${type}`),
  create: (data) => api.post('/assets', data, { headers: {'Content-Type':'multipart/form-data'} }),
  update: (id, data) => api.put(`/assets/${id}`, data, { headers: {'Content-Type':'multipart/form-data'} }),
  delete: (id) => api.delete(`/assets/${id}`),
  getCategories: () => api.get('/assets/categories'),
  getSuppliers: () => api.get('/assets/suppliers'),
  getSpecs: (assetId) => api.get(`/assets/${assetId}/specs`),
  saveSpecs: (assetId, specs) => api.put(`/assets/${assetId}/specs`, { specs }),
  getAssociations: (assetId) => api.get(`/assets/${assetId}/associations`),
  searchAvailablePeripherals: (assetId, q) => api.get(`/assets/${assetId}/associations/search-available`, { params: { q, exclude_parent: assetId } }),
  addAssociation: (assetId, data) => api.post(`/assets/${assetId}/associations`, data),
  removeAssociation: (assetId, assocId) => api.delete(`/assets/${assetId}/associations/${assocId}`),
};
export const areasAPI = {
  getAll: () => api.get('/areas'),
  getOne: (id) => api.get(`/areas/${id}`),
  create: (data) => api.post('/areas', data),
  update: (id, data) => api.put(`/areas/${id}`, data),
  delete: (id) => api.delete(`/areas/${id}`),
};
export const usersAPI = {
  getAll: () => api.get('/users'),
  getOne: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  resetPassword: (id, data) => api.put(`/users/${id}/reset-password`, data),
  delete: (id) => api.delete(`/users/${id}`),
  getUsersTemplate: () => api.get('/users/import/template', { responseType: 'blob' }),
  importUsers: (file) => { const fd = new FormData(); fd.append('file', file); return api.post('/users/import', fd); },
};
export const movementsAPI = {
  getAll: (params) => api.get('/movements', { params }),
  entrada: (data) => api.post('/movements/entrada', data),
  asignacion: (data) => api.post('/movements/asignacion', data),
  transferencia: (data) => api.post('/movements/transferencia', data),
  devolucion: (data) => api.post('/movements/devolucion', data),
  getInventoryByArea: (areaId) => api.get(`/movements/inventory/${areaId}`),
};
export const maintenanceAPI = {
  getAll: (params) => api.get('/maintenance', { params }),
  getOne: (id) => api.get(`/maintenance/${id}`),
  create: (data) => api.post('/maintenance', data),
  update: (id, data) => api.put(`/maintenance/${id}`, data),
  delete: (id) => api.delete(`/maintenance/${id}`),
};
export const loansAPI = {
  getAll: (params) => api.get('/loans', { params }),
  getOne: (id) => api.get(`/loans/${id}`),
  getAlerts: () => api.get('/loans/alerts'),
  getAreaAssets: (areaId, q) => api.get(`/loans/area-assets/${areaId}`, { params: { q } }),
  getAssetPeripherals: (assetId, areaId) => api.get(`/loans/asset-peripherals/${assetId}`, { params: { area_id: areaId } }),
  create: (data) => api.post('/loans', data),
  approve: (id) => api.put(`/loans/${id}/approve`),
  activate: (id) => api.put(`/loans/${id}/activate`),
  reject: (id, data) => api.put(`/loans/${id}/reject`, data),
  returnLoan: (id, data) => api.put(`/loans/${id}/return`, data),
};
export const settingsAPI = {
  getAll: () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
  uploadLogo: (file) => { const fd = new FormData(); fd.append('logo', file); return api.post('/settings/logo', fd); },
};
export const reportsAPI = {
  getDashboard: () => api.get('/reports/dashboard'),
  getInventory: (params) => api.get('/reports/inventory', { params }),
  getMovements: (params) => api.get('/reports/movements', { params }),
  getEquipmentProfile: (id) => api.get(`/reports/equipment-profile/${id}`),
  exportInventory: (params) => api.get('/reports/inventory', { params:{...params,format:'excel'}, responseType:'blob' }),
  exportMovements: (params) => api.get('/reports/movements', { params:{...params,format:'excel'}, responseType:'blob' }),
  getTemplate: () => api.get('/reports/template', { responseType:'blob' }),
  getMovementsTemplate: () => api.get('/reports/movements-template', { responseType:'blob' }),
  importAssets: (file) => { const fd = new FormData(); fd.append('file', file); return api.post('/reports/import', fd); },
  importMovements: (file) => { const fd = new FormData(); fd.append('file', file); return api.post('/reports/import-movements', fd); },
  getAreaInventory: (areaId) => api.get(`/reports/area-inventory/${areaId}`),
  exportAreaInventoryExcel: (areaId) => api.get(`/reports/area-inventory/${areaId}`, { params: { format: 'excel' }, responseType: 'blob' }),
};
export const categoriesAPI = {
  getAll: () => api.get('/categories'),
  create: (data) => api.post('/categories', data),
  update: (id, data) => api.put(`/categories/${id}`, data),
  delete: (id) => api.delete(`/categories/${id}`),
};
export const credentialsAPI = {
  getAll: () => api.get('/credentials'),
  create: (data) => api.post('/credentials', data),
  update: (id, data) => api.put(`/credentials/${id}`, data),
  delete: (id) => api.delete(`/credentials/${id}`),
  getPassword: (id) => api.get(`/credentials/${id}/password`),
};
export const notificationsAPI = {
  getAll: () => api.get('/notifications'),
  markAsRead: (id) => api.put(`/notifications/${id}/read`),
  markAllAsRead: () => api.put('/notifications/read-all'),
};
export const institutionsAPI = {
  getAll: () => api.get('/institutions'),
  create: (data) => api.post('/institutions', data),
  remove: (id) => api.delete(`/institutions/${id}`),
};
export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
};
export default api;
