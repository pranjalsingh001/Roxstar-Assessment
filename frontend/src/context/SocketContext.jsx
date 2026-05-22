// ==========================================================================
// SOCKET.IO PROVIDER (React Context)
// ==========================================================================
// This context establishes and manages the real-time Socket.IO connection.
//
// WHY WRAP SOCKET.IO IN A PROVIDER?
// WebSockets represent a persistent stateful connection. If individual pages
// instantiated their own connections, we would have multiple socket connections
// per client, causing server load and sync errors.
// By hosting the connection in a global provider, we have EXACTLY ONE socket
// connection per client, initialized when they log in and disconnected when they leave.

import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user, updateUser } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    // Only connect if user is logged in
    const token = localStorage.getItem('token');
    if (!user || !token) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setConnected(false);
      }
      return;
    }

    // Connect to server socket
    const socketInstance = io('http://localhost:3001', {
      auth: { token },
      transports: ['websocket'], // Force WebSocket transport instead of long polling
    });

    socketInstance.on('connect', () => {
      console.log('Socket connected successfully:', socketInstance.id);
      setConnected(true);
    });

    socketInstance.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      setConnected(false);
    });

    // Automatically listen to balance updates pushed by backend and sync react state
    socketInstance.on('user:balance', (data) => {
      console.log('Socket balance update received:', data);
      updateUser({ coins: data.coins });
    });

    setSocket(socketInstance);

    // Clean up on component unmount or when user logs out
    return () => {
      socketInstance.off('connect');
      socketInstance.off('disconnect');
      socketInstance.off('user:balance');
      socketInstance.disconnect();
    };
  }, [user]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
};

// Custom hook to consume socket context easily
export const useSocketContext = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocketContext must be used within a SocketProvider');
  }
  return context;
};
export default SocketContext;
