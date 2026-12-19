// ============================================================================
// CAPA MULTIJUGADOR WEBRTC (PEERJS · HOST AUTORITATIVO HASTA 8 JUGADORES)
// Compatible con hosting 100% estático en Netlify + modo Solo Offline
// ============================================================================

import { Peer } from 'peerjs';

const PEER_PREFIX = 'fjks-kitchen-v1-';

// STUN + TURN públicos gratuitos (Google, Cloudflare y OpenRelay oficial)
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:openrelay.metered.ca:80' },
  {
    urls: 'turn:openrelay.metered.ca:80',
    username: 'openrelayproject',
    credential: 'openrelayproject'
  },
  {
    urls: 'turn:openrelay.metered.ca:443',
    username: 'openrelayproject',
    credential: 'openrelayproject'
  },
  {
    urls: 'turn:openrelay.metered.ca:443?transport=tcp',
    username: 'openrelayproject',
    credential: 'openrelayproject'
  }
];

export function extractRoomCode(raw) {
  const txt = String(raw || '').trim();
  const match = txt.match(/[?&]room=([A-Za-z0-9]+)/i);
  const candidate = match ? match[1] : txt;
  return candidate.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export class NetworkManager {
  constructor(handlers = {}) {
    this.mode = 'idle'; // 'idle' | 'solo' | 'host' | 'client'
    this.peer = null;
    this.roomCode = '';
    this.connections = new Map(); // peerId -> DataConnection (en Host)
    this.hostConn = null;         // DataConnection al Host (en Client)
    this.keepAliveTimer = null;
    this.handlers = handlers;
  }

  disconnect() {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
    for (const conn of this.connections.values()) {
      try { conn.close(); } catch {}
    }
    this.connections.clear();
    if (this.hostConn) {
      try { this.hostConn.close(); } catch {}
      this.hostConn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
    this.mode = 'idle';
    this.roomCode = '';
  }

  startSolo() {
    this.disconnect();
    this.mode = 'solo';
    this.roomCode = 'SOLO';
    return { ok: true, roomCode: 'SOLO' };
  }

  startHost(requestedCode, maxPlayers = 8) {
    this.disconnect();
    const code = (requestedCode || generateRoomCode()).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || generateRoomCode();
    this.roomCode = code;
    this.maxPlayers = Math.max(1, Math.min(8, maxPlayers));

    return new Promise((resolve, reject) => {
      const peerId = `${PEER_PREFIX}${code}`;
      const peer = new Peer(peerId, {
        debug: 1,
        pingInterval: 5000,
        config: {
          iceServers: ICE_SERVERS,
          iceCandidatePoolSize: 4
        }
      });
      this.peer = peer;

      const timer = setTimeout(() => {
        reject(new Error('Tiempo de espera agotado al abrir sala WebRTC.'));
      }, 15000);

      peer.on('open', () => {
        clearTimeout(timer);
        this.mode = 'host';
        // Keep-alive cada 20s: asegura que la sala nunca se caiga de 0.peerjs.com
        this.keepAliveTimer = setInterval(() => {
          if (this.mode === 'host' && this.peer === peer && !peer.destroyed && peer.disconnected) {
            try { peer.reconnect(); } catch {}
          }
        }, 20000);
        resolve({ ok: true, roomCode: code });
      });

      // Mantener viva la sala si 0.peerjs.com desconecta el socket de señalización por inactividad
      peer.on('disconnected', () => {
        if (this.mode === 'host' && this.peer === peer && !peer.destroyed) {
          try { peer.reconnect(); } catch {}
        }
      });

      peer.on('error', (err) => {
        clearTimeout(timer);
        if (this.mode !== 'host') {
          reject(new Error(err?.message || 'Error abriendo servidor Host PeerJS.'));
        } else {
          this.handlers.onStatus?.(`Aviso de red: ${err?.type || err?.message}`);
        }
      });

      peer.on('connection', (conn) => {
        if (this.connections.size >= this.maxPlayers - 1) {
          conn.on('open', () => {
            conn.send({ t: 'reject', reason: `La guild está llena (máximo ${this.maxPlayers} ratas).` });
            setTimeout(() => conn.close(), 300);
          });
          return;
        }

        conn.on('open', () => {
          this.connections.set(conn.peer, conn);
          this.handlers.onPeerConnected?.(conn.peer);
        });

        conn.on('data', (msg) => {
          this.handlers.onClientMessage?.(conn.peer, msg);
        });

        conn.on('close', () => {
          this.connections.delete(conn.peer);
          this.handlers.onPeerDisconnected?.(conn.peer);
        });
      });
    });
  }

  joinRoom(roomCode, joinPayload, onProgress = null) {
    this.disconnect();
    const clean = extractRoomCode(roomCode);
    if (!clean) return Promise.reject(new Error('Ingresa un código de sala válido.'));
    this.roomCode = clean;

    return new Promise((resolve, reject) => {
      let settled = false;
      let attempt = 0;
      const MAX_ATTEMPTS = 3;
      let attemptTimer = null;

      const finishReject = (msg) => {
        if (settled) return;
        settled = true;
        if (attemptTimer) clearTimeout(attemptTimer);
        this.disconnect();
        reject(new Error(msg));
      };

      onProgress?.(`Conectando al servidor de señalización...`);
      const peer = new Peer(undefined, {
        debug: 1,
        pingInterval: 5000,
        config: {
          iceServers: ICE_SERVERS,
          iceCandidatePoolSize: 6
        }
      });
      this.peer = peer;

      const openBrokerTimer = setTimeout(() => {
        finishReject('No respondió el servidor WebRTC (0.peerjs.com). Reintenta en unos segundos.');
      }, 10000);

      const tryConnect = () => {
        if (settled || peer.destroyed) return;
        attempt += 1;
        if (attempt > MAX_ATTEMPTS) {
          finishReject(`No se pudo abrir canal P2P con "${clean}" tras ${MAX_ATTEMPTS} intentos. Pídele al Host que recargue o abra una sala nueva.`);
          return;
        }
        onProgress?.(`Conectando con el Host ${clean} (intento ${attempt}/${MAX_ATTEMPTS})...`);

        if (this.hostConn) {
          try { this.hostConn.close(); } catch {}
          this.hostConn = null;
        }

        const conn = peer.connect(`${PEER_PREFIX}${clean}`, { reliable: true, serialization: 'json' });
        this.hostConn = conn;

        if (attemptTimer) clearTimeout(attemptTimer);
        attemptTimer = setTimeout(() => {
          if (!settled && !conn.open) {
            tryConnect();
          }
        }, 8000);

        // Si WebRTC ICE falla rápido, reintentar de inmediato sin esperar los 8s
        const pc = conn.peerConnection;
        if (pc) {
          pc.addEventListener('iceconnectionstatechange', () => {
            if (!settled && !conn.open && pc.iceConnectionState === 'failed') {
              if (attemptTimer) clearTimeout(attemptTimer);
              tryConnect();
            }
          });
        }

        conn.on('open', () => {
          if (settled) return;
          settled = true;
          if (attemptTimer) clearTimeout(attemptTimer);
          this.mode = 'client';
          conn.send({ t: 'join', profile: joinPayload });
          resolve({ ok: true, roomCode: clean });
        });

        conn.on('data', (msg) => {
          if (msg?.t === 'reject') {
            this.handlers.onDisconnected?.(msg.reason || 'Rechazado por el Host.');
            this.disconnect();
            return;
          }
          this.handlers.onHostMessage?.(msg);
        });

        conn.on('close', () => {
          if (this.mode === 'client') {
            this.handlers.onDisconnected?.('El Host cerró la sala de la cocina.');
            this.disconnect();
          }
        });

        conn.on('error', () => {
          if (!settled) {
            if (attemptTimer) clearTimeout(attemptTimer);
            tryConnect();
          }
        });
      };

      peer.on('open', () => {
        clearTimeout(openBrokerTimer);
        tryConnect();
      });

      peer.on('error', (err) => {
        clearTimeout(openBrokerTimer);
        if (err?.type === 'peer-unavailable') {
          finishReject(`No se encontró la sala "${clean}". Verifica el código y que el Host siga con la pestaña abierta.`);
        } else if (!settled && attempt < MAX_ATTEMPTS) {
          tryConnect();
        } else {
          finishReject(err?.message || `No se pudo conectar a la sala ${clean}.`);
        }
      });
    });
  }

  // Host -> Todos los clientes
  broadcast(msg) {
    if (this.mode !== 'host') return;
    for (const conn of this.connections.values()) {
      if (conn.open) {
        try { conn.send(msg); } catch {}
      }
    }
  }

  // Host -> Un cliente específico
  sendToPeer(peerId, msg) {
    if (this.mode !== 'host') return;
    const conn = this.connections.get(peerId);
    if (conn && conn.open) {
      try { conn.send(msg); } catch {}
    }
  }

  // Cliente -> Host
  sendToHost(msg) {
    if (this.mode !== 'client' || !this.hostConn || !this.hostConn.open) return;
    try { this.hostConn.send(msg); } catch {}
  }

  getConnectedCount() {
    if (this.mode === 'host') return this.connections.size + 1;
    if (this.mode === 'solo') return 1;
    return this.mode === 'client' ? 2 : 0;
  }
}
