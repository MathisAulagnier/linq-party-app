import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@linq/shared';
import { RoomManager } from './rooms/roomManager.js';
import { registerSocketHandlers } from './socket/registerSocketHandlers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_WEB_DIST = path.resolve(__dirname, '../../web/dist');

export function getLanIpv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        addresses.push(entry.address);
      }
    }
  }
  return addresses;
}

export function createAppServer(options?: { ttlMs?: number; staticDir?: string }) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const manager = new RoomManager(options?.ttlMs);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: manager.getActiveRoomCount() });
  });

  app.get('/api/network', (_req, res) => {
    const addresses = getLanIpv4Addresses();
    res.json({
      lanAddresses: addresses,
      primaryLanIp: addresses[0] ?? null,
    });
  });

  const staticDir = options?.staticDir ?? DEFAULT_WEB_DIST;
  if (fs.existsSync(staticDir) && fs.existsSync(path.join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  registerSocketHandlers(io, manager);

  return { app, httpServer, io, manager };
}
