import axios from "axios";

const apiClient = axios.create({
  baseURL: process.env.REACT_APP_API_BASE_URL || "http://localhost:3000", // Our backend URL
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const login = (email, password) => {
  return apiClient.post("/auth/login", { email, password });
};

export const register = (email, password) => {
  return apiClient.post("/auth/register", { email, password });
};

export const createSite = (name) => {
  return apiClient.post("/api/admin/sites", { name });
};

export const getAdminMessages = (siteId) => {
  return apiClient.get(`/api/admin/messages?siteId=${siteId}`);
};

export const updateMessageStatus = (messageId, status) => {
  return apiClient.patch(`/api/admin/messages/${messageId}`, { status });
};

export const deleteMessage = (messageId) => {
  return apiClient.delete(`/api/admin/messages/${messageId}`);
};

export const getUserSites = () => apiClient.get('/api/admin/sites');
export const updateSite = (siteId, data) => apiClient.patch(`/api/admin/sites/${siteId}`, data); // New function

// Add other admin API calls here...
