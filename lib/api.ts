import axios from "axios";

const api = axios.create({ baseURL: "/api" });

api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401 && window.location.pathname.startsWith("/admin")) {
    window.location.replace("/admin/login");
  }
  return Promise.reject(error);
});

export default api;
