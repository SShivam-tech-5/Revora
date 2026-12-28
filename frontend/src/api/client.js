import axios from "axios";

const BASE_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "/api" : "http://localhost:8089/api")
).replace(/\/+$/, "");

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

export const getToken = () =>
  localStorage.getItem("revora_access_token") || localStorage.getItem("devflow_access_token");

export const getRefreshToken = () =>
  localStorage.getItem("revora_refresh_token") || localStorage.getItem("devflow_refresh_token");

export const setTokens = (accessToken, refreshToken) => {
  if (accessToken) {
    localStorage.setItem("revora_access_token", accessToken);
    localStorage.setItem("devflow_access_token", accessToken);
  }
  if (refreshToken) {
    localStorage.setItem("revora_refresh_token", refreshToken);
    localStorage.setItem("devflow_refresh_token", refreshToken);
  }
};

export const clearTokens = () => {
  localStorage.removeItem("revora_access_token");
  localStorage.removeItem("revora_refresh_token");
  localStorage.removeItem("devflow_access_token");
  localStorage.removeItem("devflow_refresh_token");
};

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let isRefreshing = false;
let queue = [];

function flushQueue(error, token) {
  queue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(token);
  });
  queue = [];
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    if (status === 401 && !original._retry && original.url !== "/auth/refresh" && original.url !== "/auth/login") {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          queue.push({ resolve, reject });
        }).then((token) => {
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        });
      }

      original._retry = true;
      isRefreshing = true;

      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        isRefreshing = false;
        clearTokens();
        // Save current path so login can redirect back after re-auth
        sessionStorage.setItem("revora_redirect_after_login", window.location.pathname + window.location.search);
        window.location.href = "/login";
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken }, { withCredentials: true });
        const newToken = data.data.accessToken;
        setTokens(newToken, data.data.refreshToken);
        flushQueue(null, newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshError) {
        flushQueue(refreshError, null);
        clearTokens();
        // Save current path so login can redirect back after re-auth
        sessionStorage.setItem("revora_redirect_after_login", window.location.pathname + window.location.search);
        window.location.href = "/login";
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;

export function getErrorMessage(error) {
  return error?.response?.data?.message || error?.message || "Something went wrong";
}
