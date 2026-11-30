import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getToken } from './api';

// One socket object for the whole app. Components can subscribe before it connects.
const socket: Socket = io({ autoConnect: false });

export function connectSocket(): Socket {
  socket.auth = { token: getToken() };
  socket.disconnect().connect();
  return socket;
}
export function disconnectSocket() { socket.disconnect(); }

/** Subscribe a component to a real-time event pushed by the API gateway. */
export function useSocketEvent<T = any>(event: string, handler: (payload: T) => void) {
  useEffect(() => {
    socket.on(event, handler);
    return () => { socket.off(event, handler); };
  }, [event, handler]);
}
