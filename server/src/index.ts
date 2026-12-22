import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import compression from 'compression';
import qrcode from 'qrcode-terminal';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerInfoResponse, ServerToClientEvents } from '@boardgame/shared';
import { getGameEngine, listGameMetas } from './games/registry.js';
import { RoomManager } from './rooms/room-manager.js';
import { registerSocketHandlers } from './socket/handlers.js';
import { detectLanIp } from './utils/lan-ip.js';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const LAN_IP = detectLanIp();
const IS_PRODUCTION = fs.existsSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist/index.html'),
);

const CLIENT_DIST_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../client/dist',
);

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '64kb' }));

function isPrivateOrLocalHost(hostHeader: string): boolean {
  const host = hostHeader.split(':')[0].toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  if (host.startsWith('192.168.') || host.startsWith('10.')) return true;
  const parts = host.split('.').map(Number);
  return parts.length === 4 && parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31;
}

function getLocalBaseUrl(): string {
  const displayPort = process.env.PORT ? PORT : IS_PRODUCTION ? PORT : 5173;
  return `http://${LAN_IP}:${displayPort}`;
}

function resolvePublicUrl(req: express.Request): string {
  const envUrl = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL;
  if (envUrl) return envUrl.replace(/\/$/, '');

  const host = req.get('host');
  if (host && !isPrivateOrLocalHost(host)) {
    const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol;
    return `${proto}://${host}`;
  }

  return getLocalBaseUrl();
}

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true });
});

app.get('/api/server-info', (req, res) => {
  const info: ServerInfoResponse = {
    lanUrl: resolvePublicUrl(req),
    port: PORT,
    games: listGameMetas(),
  };
  res.json(info);
});

if (fs.existsSync(CLIENT_DIST_DIR)) {
  app.use(
    '/assets',
    express.static(path.join(CLIENT_DIST_DIR, 'assets'), {
      immutable: true,
      maxAge: '1y',
    }),
  );
  app.use(
    express.static(CLIENT_DIST_DIR, {
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        }
      },
    }),
  );
  app.get('/{*splat}', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager(getGameEngine);
registerSocketHandlers(io, roomManager);

server.listen(PORT, HOST, () => {
  const envPublicUrl = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL;
  const isCloud = Boolean(process.env.RENDER || envPublicUrl);

  if (isCloud) {
    console.log('\n========================================');
    console.log('  Board Game Hub Server online sẵn sàng!');
    console.log(`  Port: ${PORT}`);
    if (envPublicUrl) console.log(`  URL:  ${envPublicUrl}`);
    console.log('========================================\n');
    return;
  }

  const publicUrl = getLocalBaseUrl();
  console.log('\n========================================');
  console.log('  Board Game Hub LAN Server sẵn sàng!');
  console.log(`  Mode:      ${IS_PRODUCTION ? 'production (1 cổng)' : 'development'}`);
  console.log(`  Local:     http://localhost:${IS_PRODUCTION ? PORT : 5173}`);
  console.log(`  LAN Wi-Fi: ${publicUrl}`);
  console.log('  Quét mã QR bằng điện thoại cùng Wi-Fi:');
  console.log('========================================\n');
  qrcode.generate(publicUrl, { small: true });
});
