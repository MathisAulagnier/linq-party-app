import { createAppServer, getLanIpv4Addresses } from './createAppServer.js';

const PORT = Number(process.env.PORT ?? 3001);
const { httpServer, io, manager } = createAppServer();

const hostGraceInterval = setInterval(() => {
  const updated = manager.transferOfflineHosts(Date.now(), 30_000);
  for (const roomCode of updated) {
    for (const { socketId, view } of manager.getRoomSockets(roomCode)) {
      io.to(socketId).emit('room:state', view);
    }
  }
}, 10_000);
hostGraceInterval.unref();

const cleanupInterval = setInterval(() => {
  manager.cleanupExpiredRooms();
}, 15 * 60 * 1000);
cleanupInterval.unref();

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[linq-server] Local:   http://localhost:${PORT}`);
  const lanIps = getLanIpv4Addresses();
  if (lanIps.length > 0) {
    for (const ip of lanIps) {
      console.log(`[linq-server] Network: http://${ip}:${PORT}`);
    }
  }
});
