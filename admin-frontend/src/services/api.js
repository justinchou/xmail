import axios from 'axios';

const apiClient = axios.create({
  baseURL: 'http://localhost:3000', // Our backend URL
});

apiClient.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const login = (email, password) => {
  return apiClient.post('/auth/login', { email, password });
};

export const register = (email, password) => {
  return apiClient.post('/auth/register', { email, password });
};

export const createSite = (name) => {
  return apiClient.post('/api/admin/sites', { name });
};

// Add other admin API calls here...
