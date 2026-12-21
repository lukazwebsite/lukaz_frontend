import axios from "axios";
import https from "https";

const axiosInstance = axios.create({
  baseURL: "/api/",
  withCredentials: true, 
  headers: {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
    "Content-Type": "multipart/form-data",
  },
});

//  Add interceptor to include Authorization token from localStorage
axiosInstance.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("token");

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// The admin switched the website off: a request the backend refused for that
// reason makes the "we are closed" message appear at once (MaintenanceGate).
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      typeof window !== "undefined" &&
      error?.response?.status === 503 &&
      error?.response?.data?.maintenance
    ) {
      window.dispatchEvent(new Event("site-status-refresh"));
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;









