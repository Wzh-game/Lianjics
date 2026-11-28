// 双人实时同步联机客户端 (WebSocket + 本地状态兜底)
export class NetworkManager {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.ws = null;
    this.connected = false;
    this.roomCode = null;
    this.selfId = null;
    this.slot = 1;
    this.serverTimeOffset = 0;
    this.startedAt = Date.now();
    this.players = [];
    this.keepAliveTimer = null;
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws`;

      try {
        this.ws = new WebSocket(wsUrl);
      } catch (e) {
        this.connected = false;
        resolve(false);
        return;
      }

      const timeout = setTimeout(() => {
        resolve(false);
      }, 4500);

      this.ws.onopen = () => {
        clearTimeout(timeout);
        this.connected = true;
        this.startKeepAlive();
        if (this.cb.onConnectionChange) this.cb.onConnectionChange(true);
        resolve(true);
      };

      this.ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        this.handleMessage(msg);
      };

      this.ws.onclose = () => {
        clearTimeout(timeout);
        this.connected = false;
        this.stopKeepAlive();
        if (this.cb.onConnectionChange) this.cb.onConnectionChange(false);
      };

      this.ws.onerror = () => {
        clearTimeout(timeout);
        resolve(false);
      };
    });
  }

  startKeepAlive() {
    this.stopKeepAlive();
    this.keepAliveTimer = setInterval(() => {
      this.send({ type: 'ping_keepalive' });
    }, 18000);
  }

  stopKeepAlive() {
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  async createRoom(playerName, solo = false, gameMode = 'story') {
    const ok = await this.connect();
    if (!ok) {
      // Offline solo fallback
      this.roomCode = 'LOCAL';
      this.slot = 1;
      this.gameMode = gameMode;
      this.seed = Math.floor(Math.random() * 899999) + 100000;
      this.startedAt = Date.now();
      if (this.cb.onRoomJoined) {
        this.cb.onRoomJoined({
          code: 'LOCAL',
          slot: 1,
          gameMode: this.gameMode,
          seed: this.seed,
          startedAt: this.startedAt,
          players: [{ id: 'local', slot: 1, name: playerName || '侦探 Jiba', role: '主调查员 · Jiba' }],
          sharedState: null,
          offline: true
        });
      }
      return;
    }
    this.send({ type: 'create_room', name: playerName, solo, gameMode });
  }

  async joinRoom(code, playerName) {
    const ok = await this.connect();
    if (!ok) {
      if (this.cb.onRoomError) this.cb.onRoomError('无法连接联机服务器，请刷新页面重试。');
      return;
    }
    this.send({ type: 'join_room', code, name: playerName });
  }

  sendPose(pose) {
    this.send({ type: 'player_pose', pose });
  }

  sendDesktopCursor(x, y, app) {
    this.send({ type: 'desktop_cursor', x, y, app });
  }

  sendPing3D(x, y, z, label) {
    this.send({ type: 'ping_3d', x, y, z, label });
  }

  sendChat(text) {
    this.send({ type: 'chat', text });
  }

  sendSyncEvent(action, extra = {}) {
    return this.send({ type: 'sync_event', action, ...extra });
  }

  handleMessage(msg) {
    if (msg.serverTime) {
      this.serverTimeOffset = msg.serverTime - Date.now();
    }

    switch (msg.type) {
      case 'room_joined':
        this.roomCode = msg.code;
        this.selfId = msg.selfId;
        this.slot = msg.slot;
        this.startedAt = msg.startedAt;
        this.players = msg.players || [];
        if (this.cb.onRoomJoined) this.cb.onRoomJoined(msg);
        break;

      case 'room_error':
        if (this.cb.onRoomError) this.cb.onRoomError(msg.message);
        break;

      case 'partner_joined':
        this.players = msg.players || [];
        if (this.cb.onPartnerJoined) this.cb.onPartnerJoined(msg);
        break;

      case 'partner_left':
        this.players = msg.players || [];
        if (this.cb.onPartnerLeft) this.cb.onPartnerLeft(msg);
        break;

      case 'partner_pose':
        if (this.cb.onPartnerPose) this.cb.onPartnerPose(msg);
        break;

      case 'partner_cursor':
        if (this.cb.onPartnerCursor) this.cb.onPartnerCursor(msg);
        break;

      case 'ping_3d':
        if (this.cb.onPing3D) this.cb.onPing3D(msg);
        break;

      case 'chat':
        if (this.cb.onChat) this.cb.onChat(msg);
        break;

      case 'state_updated':
        if (this.cb.onStateUpdated) this.cb.onStateUpdated(msg);
        break;

      case 'room_reset':
        this.startedAt = msg.startedAt;
        if (this.cb.onRoomReset) this.cb.onRoomReset(msg);
        break;
    }
  }

  getElapsedSeconds() {
    const nowServer = Date.now() + this.serverTimeOffset;
    return Math.max(0, Math.floor((nowServer - this.startedAt) / 1000));
  }
}
