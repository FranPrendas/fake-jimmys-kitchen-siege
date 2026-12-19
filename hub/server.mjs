// ============================================================================
// FAKE JIMMY'S KITCHEN SIEGE - SERVIDOR UNIFICADO (3 EDICIONES + WEBSOCKET)
// Sirve:
//   /          -> Launcher selector de las 3 ediciones
//   /3d/       -> fake-jimmys-kitchen-siege/dist
//   /pixelart/ -> fake-jimmys-kitchen-siege-pixelart/dist
//   /fps/      -> fake-jimmys-kitchen-siege-fps/dist
//   /ws        -> Servidor WebSocket multijugador (cero dependencias externas)
// ============================================================================

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_DIR = path.resolve(__dirname, '..');

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

const HUB_PUBLIC_DIR = path.join(WORKSPACE_DIR, 'dist');
const EDITION_DIRS = {
  '3d': path.join(WORKSPACE_DIR, 'dist', '3d'),
  'pixelart': path.join(WORKSPACE_DIR, 'dist', 'pixelart'),
  'fps': path.join(WORKSPACE_DIR, 'dist', 'fps')
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf'
};

// ============================================================================
// CODEC RFC 6455 WEBSOCKET NATIVO
// ============================================================================
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

function encodeWsFrame(data, opcode = 0x1) {
  const payload = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

class WsClient {
  constructor(socket) {
    this.socket = socket;
    this.buffer = Buffer.alloc(0);
    this.closed = false;
    this.role = null;
    this.roomCode = null;
    this.peerId = null;
    this.fragments = [];

    socket.setNoDelay(true);
    socket.on('data', (chunk) => this._onData(chunk));
    socket.on('close', () => this._emitClose());
    socket.on('error', () => this._emitClose());
  }

  sendJson(obj) {
    if (this.closed || this.socket.destroyed) return;
    try {
      this.socket.write(encodeWsFrame(JSON.stringify(obj), 0x1));
    } catch {
      this._emitClose();
    }
  }

  sendPong(payload = Buffer.alloc(0)) {
    if (this.closed || this.socket.destroyed) return;
    try { this.socket.write(encodeWsFrame(payload, 0xA)); } catch {}
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    try { this.socket.write(encodeWsFrame(Buffer.alloc(0), 0x8)); } catch {}
    try { this.socket.end(); } catch {}
    this.onClose?.();
  }

  _emitClose() {
    if (this.closed) return;
    this.closed = true;
    this.onClose?.();
  }

  _onData(chunk) {
    if (this.closed) return;
    this.buffer = Buffer.concat([this.buffer, chunk]);
    if (this.buffer.length > 8 * 1024 * 1024) { this.close(); return; }

    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0F;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7F;
      let offset = 2;

      if (payloadLen === 126) {
        if (this.buffer.length < 4) return;
        payloadLen = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.buffer.length < 10) return;
        const bigLen = this.buffer.readBigUInt64BE(2);
        if (bigLen > 4n * 1024n * 1024n) { this.close(); return; }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      const maskBytes = masked ? 4 : 0;
      const frameEnd = offset + maskBytes + payloadLen;
      if (this.buffer.length < frameEnd) return;

      const payload = Buffer.allocUnsafe(payloadLen);
      if (masked) {
        const mask = this.buffer.subarray(offset, offset + 4);
        const raw = this.buffer.subarray(offset + 4, frameEnd);
        for (let i = 0; i < payloadLen; i++) payload[i] = raw[i] ^ mask[i & 3];
      } else {
        this.buffer.copy(payload, 0, offset, frameEnd);
      }

      this.buffer = this.buffer.subarray(frameEnd);

      if (opcode === 0x8) { this.close(); return; }
      if (opcode === 0x9) { this.sendPong(payload); continue; }
      if (opcode === 0xA) continue;

      if (opcode === 0x1 || opcode === 0x2) {
        if (fin) this._handleMessage(payload.toString('utf8'));
        else this.fragments = [payload];
      } else if (opcode === 0x0 && this.fragments.length > 0) {
        this.fragments.push(payload);
        if (fin) {
          const full = Buffer.concat(this.fragments).toString('utf8');
          this.fragments = [];
          this._handleMessage(full);
        }
      }
    }
  }

  _handleMessage(text) {
    let msg;
    try { msg = JSON.parse(text); } catch { return; }
    this.onMessage?.(msg);
  }
}

// ============================================================================
// GESTION DE SALAS MULTIJUGADOR
// ============================================================================
const rooms = new Map();
let peerSeq = 0;

function cleanupClient(ws) {
  if (!ws.roomCode) return;
  const room = rooms.get(ws.roomCode);
  if (!room) { ws.roomCode = null; return; }

  if (ws.role === 'host' && room.host === ws) {
    for (const client of room.clients.values()) {
      client.sendJson({ t: 'ws_host_closed' });
      client.roomCode = null;
      client.close();
    }
    room.clients.clear();
    rooms.delete(room.code);
    console.log(`[SALA] Sala ${room.code} cerrada por el Host.`);
  } else if (ws.role === 'client' && ws.peerId) {
    if (room.clients.delete(ws.peerId)) {
      room.host?.sendJson({ t: 'ws_peer_close', peerId: ws.peerId });
      console.log(`[SALA] Jugador ${ws.peerId} salio de sala ${room.code} (${room.clients.size + 1}/${room.maxPlayers}).`);
    }
  }
  ws.roomCode = null;
}

function handleWsMessage(ws, msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.t === 'ws_ping') { ws.sendJson({ t: 'ws_pong' }); return; }

  if (msg.t === 'ws_host') {
    cleanupClient(ws);
    const code = String(msg.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!code) { ws.sendJson({ t: 'ws_error', message: 'Codigo de sala invalido.' }); return; }
    const old = rooms.get(code);
    if (old) cleanupClient(old.host);
    const maxPlayers = Math.max(1, Math.min(8, Number(msg.maxPlayers) || 8));
    ws.role = 'host';
    ws.roomCode = code;
    ws.peerId = 'host';
    rooms.set(code, { code, maxPlayers, host: ws, clients: new Map() });
    ws.sendJson({ t: 'ws_hosted', room: code });
    console.log(`[SALA] Nueva sala abierta: ${code} (max ${maxPlayers} jugadores).`);
    return;
  }

  if (msg.t === 'ws_join') {
    cleanupClient(ws);
    const code = String(msg.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const room = rooms.get(code);
    if (!room) {
      ws.sendJson({ t: 'ws_error', message: `No se encontro la sala "${code}". Verifica que el Host la tenga abierta.` });
      return;
    }
    if (room.clients.size >= room.maxPlayers - 1) {
      ws.sendJson({ t: 'ws_error', message: `La guild esta llena (maximo ${room.maxPlayers} ratas).` });
      return;
    }
    const peerId = `p_${++peerSeq}`;
    ws.role = 'client';
    ws.roomCode = code;
    ws.peerId = peerId;
    room.clients.set(peerId, ws);
    room.host.sendJson({ t: 'ws_peer_open', peerId });
    ws.sendJson({ t: 'ws_joined', room: code, peerId });
    console.log(`[SALA] Jugador ${peerId} unido a sala ${code} (${room.clients.size + 1}/${room.maxPlayers}).`);
    return;
  }

  if (msg.t === 'ws_broadcast' && ws.role === 'host') {
    const room = rooms.get(ws.roomCode);
    if (!room) return;
    const frame = encodeWsFrame(JSON.stringify({ t: 'ws_from_host', payload: msg.payload }), 0x1);
    for (const client of room.clients.values()) {
      if (!client.closed && !client.socket.destroyed) {
        try { client.socket.write(frame); } catch {}
      }
    }
    return;
  }

  if (msg.t === 'ws_send' && ws.role === 'host') {
    const room = rooms.get(ws.roomCode);
    if (!room) return;
    const target = room.clients.get(msg.peerId);
    if (target) target.sendJson({ t: 'ws_from_host', payload: msg.payload });
    return;
  }

  if (msg.t === 'ws_to_host' && ws.role === 'client') {
    const room = rooms.get(ws.roomCode);
    if (!room || !room.host) return;
    room.host.sendJson({ t: 'ws_from_client', peerId: ws.peerId, payload: msg.payload });
  }
}

// ============================================================================
// SERVIDOR HTTP UNIFICADO (LAUNCHER + /3d/ + /pixelart/ + /fps/)
// ============================================================================
function serveStaticFrom(baseDir, subPath, res) {
  if (!fs.existsSync(baseDir)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Falta compilar esta edicion (${baseDir}). Ejecuta npm run build.`);
    return;
  }
  const cleanRel = decodeURIComponent(subPath || '/');
  const rel = cleanRel === '/' || cleanRel === '' ? '/index.html' : cleanRel;
  let full = path.resolve(baseDir, '.' + rel);
  if (!full.startsWith(baseDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    full = path.join(baseDir, 'index.html');
  }

  const ext = path.extname(full).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl = ext === '.html' ? 'no-cache' : 'public, max-age=3600';

  fs.readFile(full, (err, content) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Error leyendo archivo estatico.');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': cacheControl });
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  const rawUrl = req.url || '/';
  const [urlPath, qs] = rawUrl.split('?');

  // Healthcheck WebSocket (disponible en raiz y bajo cada edicion)
  if (urlPath === '/api/ws-health' || /^\/(3d|pixelart|fps)\/api\/ws-health$/.test(urlPath)) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({
      ws: true,
      rooms: rooms.size,
      editions: {
        '3d': fs.existsSync(path.join(EDITION_DIRS['3d'], 'index.html')),
        'pixelart': fs.existsSync(path.join(EDITION_DIRS['pixelart'], 'index.html')),
        'fps': fs.existsSync(path.join(EDITION_DIRS['fps'], 'index.html'))
      }
    }));
    return;
  }

  // Redireccionar /3d -> /3d/ (para que los links relativos ./assets/ resuelvan bien!)
  const bareMatch = urlPath.match(/^\/(3d|pixelart|fps)$/);
  if (bareMatch) {
    res.writeHead(302, { Location: `/${bareMatch[1]}/${qs ? `?${qs}` : ''}` });
    res.end();
    return;
  }

  // Rutas de cada edicion
  const edMatch = urlPath.match(/^\/(3d|pixelart|fps)(\/.*)$/);
  if (edMatch) {
    serveStaticFrom(EDITION_DIRS[edMatch[1]], edMatch[2], res);
    return;
  }

  // Raiz: Launcher selector de ediciones
  serveStaticFrom(HUB_PUBLIC_DIR, urlPath, res);
});

server.on('upgrade', (req, socket) => {
  const urlPath = (req.url || '').split('?')[0];
  if (urlPath !== '/ws') { socket.destroy(); return; }
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }

  const accept = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write([
    'HTTP/1.1 101 Switching Protocols',
    'Upgrade: websocket',
    'Connection: Upgrade',
    `Sec-WebSocket-Accept: ${accept}`,
    '\r\n'
  ].join('\r\n'));

  const ws = new WsClient(socket);
  ws.onMessage = (msg) => handleWsMessage(ws, msg);
  ws.onClose = () => cleanupClient(ws);
});

function getLanAddresses() {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('===================================================================');
  console.log("  FAKE JIMMY'S KITCHEN SIEGE · LAUNCHER UNIFICADO (3 EDICIONES)");
  console.log('===================================================================');
  console.log(`  Launcher (tu PC):  http://localhost:${PORT}`);
  for (const ip of getLanAddresses()) {
    console.log(`  Red local (LAN):   http://${ip}:${PORT}`);
  }
  console.log('  Ediciones listas:  /3d/  |  /pixelart/  |  /fps/');
  console.log('  WebSocket activo:  /ws (sin limites NAT ni PeerJS)');
  console.log('===================================================================');
  console.log('');
});
