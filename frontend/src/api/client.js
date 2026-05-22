// ==========================================================================
// AXIOS CLIENT CONFIGURATION
// ==========================================================================
// This is the HTTP service layer for communicating with the backend API.
//
// WHY USE AXIOS INTERCEPTORS?
// Instead of manually appending the Authorization token to every single request,
// we use a request interceptor to automatically inject it.
// We also use a response interceptor to catch 401 Unauthorized errors and clean
// up local storage if the token is invalid/expired.

import axios from 'axios';

const API_BASE_URL = 'http://localhost:3001/api';

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach JWT Token if available
client.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Global Error Handling (e.g. session expiration)
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Token is expired or invalid, log out the user
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      // We don't want to redirect forcefully if they are on registration/login page
      if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject(error);
  }
);

export default client;
