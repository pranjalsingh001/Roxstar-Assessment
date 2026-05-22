// ==========================================================================
// AUTHENTICATION PROVIDER (React Context)
// ==========================================================================
// This context manages user authentication state globally across the application.
//
// WHY USE CONTEXT FOR AUTH?
// Authentication details (user identity, login status, role) are needed in
// almost every page (Navbar, Game, Lobby, Admin). Passing these as props down
// the component tree (prop drilling) is tedious and unmaintainable. Context
// makes auth data accessible to any component instantly.

import React, { createContext, useState, useEffect, useContext } from 'react';
import client from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize: Load user details from local storage or verify JWT
  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('token');
      if (storedToken) {
        try {
          // Verify with backend that token is still valid and get fresh user details
          const response = await client.get('/auth/me');
          setUser(response.data.data.user);
        } catch (error) {
          console.error('Session initialization failed:', error);
          // Token is invalid/expired - client interceptor clears storage automatically
          setUser(null);
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  // Login handler
  const login = async (email, password) => {
    try {
      const response = await client.post('/auth/login', { email, password });
      const { user: userData, token } = response.data.data;
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
      
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Login failed. Please check credentials.';
      return { success: false, error: message };
    }
  };

  // Registration handler
  const register = async (username, email, password) => {
    try {
      const response = await client.post('/auth/register', { username, email, password });
      const { user: userData, token } = response.data.data;
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
      
      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || 'Registration failed. Please try again.';
      return { success: false, error: message };
    }
  };

  // Logout handler
  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  // Direct manual balance updating or profile updating (e.g. from Socket events)
  const updateUser = (data) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...data };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  // Refresh user data from API
  const refreshUser = async () => {
    try {
      const response = await client.get('/auth/me');
      setUser(response.data.data.user);
      return response.data.data.user;
    } catch (error) {
      console.error('Failed to refresh user profile:', error);
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    updateUser,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook for easier context consumption
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
