// ============================================================================
// CAPA MULTIJUGADOR WEBRTC (PEERJS · HOST AUTORITATIVO HASTA 8 JUGADORES)
// Compatible con hosting 100% estático en Netlify + modo Solo Offline
// ============================================================================

import { Peer } from 'peerjs';

const PEER_PREFIX = 'fjks-kitchen-v1-';

// STUN + TURN públicos gratuitos (OpenRelay/Metered) para atravesar NAT simétrico / CGNAT entre amigos
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.relay.metered.ca:80' },
  {
    urls: 'turn:global.relay.metered.ca:80',
    username: 'e8dd65b92f6dde54a428b2d5',
    credential: '702/0A3sA1yW9e2V'
  },
  {
    urls: 'turn:global.relay.metered.ca:80?transport=tcp',
    username: 'e8dd65b92f6dde54a428b2d5',
    credential: '702/0A3sA1yW9e2V'
  },
  {
    urls: 'turn:global.relay.metered.ca:443',
    username: 'e8dd65b92f6dde54a428b2d5',
    credential: '702/0A3sA1yW9e2V'
  },
  {
    urls: 'turns:global.relay.metered.ca:443?transport=tcp',
    username: 'e8dd65b92f6dde54a428b2d5',
    credential: '702/0A3sA1yW9e2V'
  }
];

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
    this.handlers = handlers;
  }

  disconnect() {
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

  joinRoom(roomCode, joinPayload) {
    this.disconnect();
    const clean = String(roomCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return Promise.reject(new Error('Ingresa un código de sala válido.'));
    this.roomCode = clean;

    return new Promise((resolve, reject) => {
      const peer = new Peer(undefined, {
        debug: 1,
        pingInterval: 5000,
        config: {
          iceServers: ICE_SERVERS,
          iceCandidatePoolSize: 4
        }
      });
      this.peer = peer;

      const timer = setTimeout(() => {
        reject(new Error(`Tiempo agotado conectando a la sala "${clean}". Verifica que el Host siga en línea o recarguen la página.`));
      }, 22000);

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${clean}`, { reliable: true, serialization: 'json' });
        this.hostConn = conn;

        conn.on('open', () => {
          clearTimeout(timer);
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

        conn.on('error', (err) => {
          clearTimeout(timer);
          reject(new Error(err?.message || 'Error conectando con el Host.'));
        });
      });

      peer.on('error', (err) => {
        clearTimeout(timer);
        if (err?.type === 'peer-unavailable') {
          reject(new Error(`No se encontró la sala "${clean}". Verifica el código y que el Host la tenga abierta.`));
        } else {
          reject(new Error(err?.message || `No se pudo conectar a la sala ${clean}.`));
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
