import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

// Create axios instance
const api = axios.create({
    baseURL: API_BASE,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('pmrda_token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle auth errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('pmrda_token');
            localStorage.removeItem('pmrda_admin');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Auth APIs
export const authAPI = {
    login: (username, password) => api.post('/auth/login', { username, password }),
    getMe: () => api.get('/auth/me'),
};

// Employee APIs
export const employeeAPI = {
    getAll: () => api.get('/employees'),
    getHODs: () => api.get('/employees/hods'),
    getById: (id) => api.get(`/employees/${id}`),
    create: (data) => api.post('/employees', data),
    createBulk: (employees) => api.post('/employees/bulk', { employees }),
    update: (id, data) => api.put(`/employees/${id}`, data),
    delete: (id) => api.delete(`/employees/${id}`),
    getDepartments: () => api.get('/departments'),
};

// Task APIs
export const taskAPI = {
    getAll: (params) => api.get('/tasks', { params }),
    getById: (id) => api.get(`/tasks/${id}`),
    create: (formData) => api.post('/tasks', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }),
    update: (id, formData) => api.put(`/tasks/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }),
    updateStatus: (id, formData) => api.put(`/tasks/${id}/status`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }),
    close: (id) => api.post(`/tasks/${id}/close`),
    delete: (id) => api.delete(`/tasks/${id}`),
    sendReminder: (id) => api.post(`/tasks/${id}/send-reminder`),
};

// Reports APIs
export const reportsAPI = {
    getSummary: () => api.get('/reports/summary'),
    getDepartmentWise: () => api.get('/reports/department-wise'),
    getDateWise: (fromDate, toDate) => api.get('/reports/date-wise', { params: { from_date: fromDate, to_date: toDate } }),
    getAnalytics: () => api.get('/reports/analytics'),
};

// SMS Logs API
export const smsAPI = {
    getLogs: (taskId) => api.get('/sms-logs', { params: { task_id: taskId } }),
};

// File URL helper
export const getFileUrl = (filename) => {
    if (!filename) return null;
    return `${API_BASE}/files/${filename}`;
};

export default api;
