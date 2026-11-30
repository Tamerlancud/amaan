import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { verifyToken } from './auth/jwt.ts';
import type { Notifier } from './context.ts';

/** Socket.io: each browser joins a room for its user id and one for its role. */
export function createSocket(http: HttpServer): Notifier {
  const io = new Server(http, { cors: { origin: '*' } });

  io.use((socket, next) => {
    const user = verifyToken(String(socket.handshake.auth?.token ?? ''));
    if (!user) return next(new Error('unauthorized'));
    socket.data.user = user;
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user.id}`);
    socket.join(`role:${user.role}`);
    console.log(`[socket] ${user.username} (${user.role}) connected`);
  });

  return {
    toUsers(userIds, event, payload) {
      const rooms = [...new Set(userIds)].map((id) => `user:${id}`);
      if (rooms.length) io.to(rooms).emit(event, payload);
    },
    toRole(role, event, payload) {
      io.to(`role:${role}`).emit(event, payload);
    },
  };
}
