import axios from "axios";

const apiClient = axios.create({
  baseURL: process.env.REACT_APP_API_BASE_URL || "http://localhost:3000", // Our backend URL
});

// Request interceptor to add the auth token
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor to handle auth errors globally
apiClient.interceptors.response.use(
  (response) => response, // Pass through successful responses
  (error) => {
    // Check if the error is from an API response
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      console.error("Authentication error, redirecting to login.");
      // Clear the invalid token
      localStorage.removeItem("token");
      // Redirect to the login page
      // Using window.location.href ensures a full page reload, clearing all app state.
      if (window.location.pathname !== '/login') { // Avoid redirect loops
        window.location.href = '/login';
      }
    }
    // For all other errors, just pass them along
    return Promise.reject(error);
  }
);

export const login = (email, password) => {
  return apiClient.post("/auth/login", { email, password });
};

export const register = (email, password) => {
  return apiClient.post("/auth/register", { email, password });
};

export const createSite = (name, domain) => {
  return apiClient.post("/api/admin/sites", { name, domain });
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
