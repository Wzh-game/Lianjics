const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = '0.0.0.0';
const PUBLIC_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

const MODE_NAMES = {
  story: '深度探案',
  duel: '消名对抗',
  random: '随机迷局',
  master: '高压大师'
};

// In-memory Speedrun Leaderboard across modes
const leaderboard = [
  { team: 'Jiba & 零号探员', mode: '双人 · 消名对抗', timeSec: 1284, rank: 'S+', date: '2026-11-24' },
  { team: '夜鹰重案组', mode: '双人 · 随机迷局', timeSec: 1412, rank: 'S', date: '2026-11-25' },
  { team: '侦探 Jiba (独狼)', mode: '单人 · 深度探案', timeSec: 1590, rank: 'S', date: '2026-11-25' },
  { team: '暗影猎手-09', mode: '单人 · 高压大师', timeSec: 1126, rank: 'S+', date: '2026-11-25' }
];

// Active Multiplayer Rooms
const rooms = new Map();

function createInitialSharedState() {
  return {
    drawerUnlocked: false,
    mailboxUnlocked: false,
    archiveUnlocked: false,
    trashRestored: false,
    trashRegRestored: false,
    trashRouterRestored: false,
    sandboxScanned: false,
    routerLoggedIn: false,
    firewallBlocked: false,
    codeDiffAudited: false,
    registryCleaned: false,
    darknetCracked: false,
    vaultUnlocked: false,
    wiperKilled: false,
    vulnPatched: false,
    tracerouteDone: false,
    penaltySec: 0,
    activeAttack: null,
    attacksDefended: 0,
    caseSolved: false,
    solveTimeSec: null,
    clues: [],
    starredEmails: [],
    deductionDraft: {
      q1: '',
      q2: '',
      q3: '',
      q4: '',
      q5: '',
      q6: '',
      q7: ''
    }
  };
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
  } while (rooms.has(code));
  return code;
}

function getRank(timeSec, gameMode) {
  const limit = gameMode === 'master' ? 1200 : 1800;
  if (timeSec <= limit * 0.62) return 'S+';
  if (timeSec <= limit * 0.82) return 'S';
  if (timeSec <= limit) return 'A';
  return 'B';
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  if (pathname === '/api/status') {
    const openRooms = [];
    for (const [code, room] of rooms.entries()) {
      if (room.players.size > 0 && room.players.size < 2 && !room.sharedState.caseSolved) {
        const hostPlayer = Array.from(room.players.values())[0];
        openRooms.push({
          code,
          hostName: hostPlayer ? hostPlayer.name : '侦探 Jiba',
          gameMode: room.gameMode,
          modeLabel: MODE_NAMES[room.gameMode] || '深度探案',
          playerCount: room.players.size,
          elapsedSec: Math.floor((Date.now() - room.startedAt) / 1000)
        });
      }
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({
      ok: true,
      serverTime: Date.now(),
      openRooms,
      leaderboard: leaderboard.slice().sort((a, b) => a.timeSec - b.timeSec).slice(0, 8)
    }));
    return;
  }

  if (pathname === '/') pathname = '/index.html';

  // Only expose the game entry point and its static asset folders.
  // Project/server configuration files remain private to the Node process.
  const allowedStaticPath =
    pathname === '/index.html' ||
    (/^\/(css|js|vendor)\/[A-Za-z0-9._/-]+$/.test(pathname) &&
      !pathname.split('/').includes('..'));

  if (!allowedStaticPath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const safePath = path.resolve(PUBLIC_DIR, '.' + pathname);
  const relativePath = path.relative(PUBLIC_DIR, safePath);
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(safePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }
    const ext = path.extname(safePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isVendor = ext === '.js' && pathname.startsWith('/vendor/');
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': isVendor
        ? 'public, max-age=3600'
        : 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
      'Pragma': isVendor ? '' : 'no-cache',
      'Expires': isVendor ? '' : '0'
    });
    fs.createReadStream(safePath).pipe(res);
  });
});

const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastToRoom(room, payload, excludeWs = null) {
  const msg = JSON.stringify(payload);
  for (const [clientWs] of room.players.entries()) {
    if (clientWs !== excludeWs && clientWs.readyState === 1) {
      clientWs.send(msg);
    }
  }
}

function serializePlayers(room) {
  return Array.from(room.players.values()).map((p) => ({
    id: p.id,
    slot: p.slot,
    name: p.name,
    role: p.role,
    pose: p.pose
  }));
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.roomCode = null;
  ws.playerId = 'P_' + Math.random().toString(36).slice(2, 9);

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (data.type === 'ping_keepalive') {
      ws.send(JSON.stringify({ type: 'pong_keepalive', serverTime: Date.now() }));
      return;
    }

    if (data.type === 'create_room') {
      leaveCurrentRoom(ws);
      const code = generateRoomCode();
      const playerName = (data.name || '侦探 Jiba').slice(0, 18);
      const validModes = ['story', 'duel', 'random', 'master'];
      const gameMode = validModes.includes(data.gameMode) ? data.gameMode : 'story';
      const seed = Math.floor(Math.random() * 899999) + 100000;

      const room = {
        code,
        createdAt: Date.now(),
        startedAt: Date.now(),
        mode: data.solo ? 'solo' : 'coop',
        gameMode,
        seed,
        players: new Map(),
        sharedState: createInitialSharedState()
      };
      const playerInfo = {
        id: ws.playerId,
        slot: 1,
        name: playerName,
        role: '主调查员 · Jiba',
        pose: { x: 0, y: 1.65, z: 2.3, yaw: 0, pitch: 0, flashlight: true, inPC: false, activeApp: '' }
      };
      room.players.set(ws, playerInfo);
      rooms.set(code, room);
      ws.roomCode = code;

      ws.send(JSON.stringify({
        type: 'room_joined',
        code,
        selfId: ws.playerId,
        slot: 1,
        gameMode: room.gameMode,
        seed: room.seed,
        startedAt: room.startedAt,
        serverTime: Date.now(),
        players: serializePlayers(room),
        sharedState: room.sharedState
      }));
      return;
    }

    if (data.type === 'join_room') {
      const code = String(data.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        ws.send(JSON.stringify({ type: 'room_error', message: `未找到房间号 [${code}]，请确认搭档已创建房间。` }));
        return;
      }
      if (room.players.size >= 2) {
        ws.send(JSON.stringify({ type: 'room_error', message: `房间 [${code}] 已满（最多支持2名侦探联机）。` }));
        return;
      }

      leaveCurrentRoom(ws);
      const usedSlots = new Set(Array.from(room.players.values()).map((p) => p.slot));
      const slot = usedSlots.has(1) ? 2 : 1;
      const defaultName = slot === 1 ? '侦探 Jiba' : '搭档 Jiba-B';
      const playerName = (data.name || defaultName).slice(0, 18);
      const playerInfo = {
        id: ws.playerId,
        slot,
        name: playerName,
        role: slot === 1 ? '主调查员 · Jiba' : '协查探员 · Jiba-B',
        pose: { x: slot === 1 ? -0.6 : 0.75, y: 1.65, z: 2.3, yaw: 0, pitch: 0, flashlight: true, inPC: false, activeApp: '' }
      };

      room.mode = 'coop';
      room.players.set(ws, playerInfo);
      ws.roomCode = code;

      ws.send(JSON.stringify({
        type: 'room_joined',
        code,
        selfId: ws.playerId,
        slot,
        gameMode: room.gameMode,
        seed: room.seed,
        startedAt: room.startedAt,
        serverTime: Date.now(),
        players: serializePlayers(room),
        sharedState: room.sharedState
      }));

      broadcastToRoom(room, {
        type: 'partner_joined',
        player: playerInfo,
        players: serializePlayers(room)
      }, ws);
      return;
    }

    const room = ws.roomCode ? rooms.get(ws.roomCode) : null;
    if (!room) return;
    const sender = room.players.get(ws);
    if (!sender) return;

    if (data.type === 'player_pose' && data.pose) {
      sender.pose = {
        x: Number(data.pose.x) || 0,
        y: Number(data.pose.y) || 1.65,
        z: Number(data.pose.z) || 0,
        yaw: Number(data.pose.yaw) || 0,
        pitch: Number(data.pose.pitch) || 0,
        flashlight: Boolean(data.pose.flashlight),
        inPC: Boolean(data.pose.inPC),
        activeApp: String(data.pose.activeApp || '').slice(0, 30)
      };
      broadcastToRoom(room, {
        type: 'partner_pose',
        id: sender.id,
        pose: sender.pose
      }, ws);
      return;
    }

    if (data.type === 'desktop_cursor') {
      broadcastToRoom(room, {
        type: 'partner_cursor',
        id: sender.id,
        name: sender.name,
        x: Number(data.x) || 0.5,
        y: Number(data.y) || 0.5,
        app: String(data.app || '').slice(0, 32)
      }, ws);
      return;
    }

    if (data.type === 'ping_3d') {
      broadcastToRoom(room, {
        type: 'ping_3d',
        id: sender.id,
        senderName: sender.name,
        x: Number(data.x) || 0,
        y: Number(data.y) || 1,
        z: Number(data.z) || 0,
        label: String(data.label || '注意这里！').slice(0, 40)
      });
      return;
    }

    if (data.type === 'chat') {
      const text = String(data.text || '').trim().slice(0, 200);
      if (!text) return;
      broadcastToRoom(room, {
        type: 'chat',
        senderId: sender.id,
        senderName: sender.name,
        slot: sender.slot,
        text,
        ts: Date.now()
      });
      return;
    }

    if (data.type === 'sync_event') {
      const st = room.sharedState;
      const action = data.action;
      let notifyText = null;

      if (action === 'unlock_drawer' && !st.drawerUnlocked) {
        st.drawerUnlocked = true;
        notifyText = `${sender.name} 打开了书桌下方的【三位密码铁皮抽屉】，拿到路由器后台口令！`;
      } else if (action === 'unlock_mailbox' && !st.mailboxUnlocked) {
        st.mailboxUnlocked = true;
        notifyText = `${sender.name} 破解了【华信邮箱】安全 PIN 锁！`;
      } else if (action === 'unlock_archive' && !st.archiveUnlocked) {
        st.archiveUnlocked = true;
        notifyText = `${sender.name} 解开了邮箱【加密归档箱】！`;
      } else if (action === 'restore_trash' && !st.trashRestored) {
        st.trashRestored = true;
        notifyText = `${sender.name} 修复了回收站碎片 #1（桌面密码截图残片）！`;
      } else if (action === 'restore_trash_reg' && !st.trashRegRestored) {
        st.trashRegRestored = true;
        notifyText = `${sender.name} 修复了回收站碎片 #2（注册表潜伏快照）！`;
      } else if (action === 'restore_trash_router' && !st.trashRouterRestored) {
        st.trashRouterRestored = true;
        notifyText = `${sender.name} 修复了回收站碎片 #3（网关审计残片）！`;
      } else if (action === 'scan_sandbox' && !st.sandboxScanned) {
        st.sandboxScanned = true;
        notifyText = `${sender.name} 在沙盒中逆向解包了钓鱼脚本 SyncPatch_241.hta！`;
      } else if ((action === 'router_login' || action === 'login_router') && !st.routerLoggedIn) {
        st.routerLoggedIn = true;
        notifyText = `${sender.name} 登录了【192.168.50.1 路由器安全网关】，进入防火墙封禁后台！`;
      } else if (action === 'block_firewall' && !st.firewallBlocked) {
        st.firewallBlocked = true;
        notifyText = `${sender.name} 在网关防火墙中封禁了消名的 C2 IP 与 DNS 隧道！`;
      } else if ((action === 'audit_code_diff' || action === 'audit_codediff') && !st.codeDiffAudited) {
        st.codeDiffAudited = true;
        notifyText = `${sender.name} 在代码审计平台锁定了漏洞源码行与内鬼后门提交！`;
      } else if (action === 'clean_registry' && !st.registryCleaned) {
        st.registryCleaned = true;
        notifyText = `${sender.name} 清除了注册表与计划任务中的 2 处木马自启钩子！`;
      } else if (action === 'crack_darknet' && !st.darknetCracked) {
        st.darknetCracked = true;
        notifyText = `${sender.name} 破译了消名暗网门户的凯撒密文，取得保险箱后缀密钥！`;
      } else if (action === 'unlock_vault' && !st.vaultUnlocked) {
        st.vaultUnlocked = true;
        notifyText = `${sender.name} 解密了桌面终极【真相备份_LOCKED.vault】！`;
      } else if (action === 'kill_wiper' && !st.wiperKilled) {
        st.wiperKilled = true;
        notifyText = `${sender.name} 在终端彻底粉碎了「消名」的擦除守护进程！`;
      } else if (action === 'patch_vuln' && !st.vulnPatched) {
        st.vulnPatched = true;
        notifyText = `${sender.name} 在终端成功热修补了本地高危漏洞！`;
      } else if (action === 'traceroute_done' && !st.tracerouteDone) {
        st.tracerouteDone = true;
        notifyText = `${sender.name} 完成暗网反向溯源，锁定了黑客「消名」的真实物理跳板！`;
      } else if (action === 'add_penalty' && data.seconds) {
        st.penaltySec += Math.max(0, Number(data.seconds) || 0);
        notifyText = data.reason
          ? `触发安全警报（${data.reason}）！倒计时罚扣 -${data.seconds} 秒！`
          : `触发安全警报！倒计时罚扣 -${data.seconds} 秒！`;
      } else if (action === 'trigger_attack' && data.attack && !st.activeAttack && !st.caseSolved) {
        st.activeAttack = data.attack;
        const atkTitles = {
          blackout: '远程拉闸断电',
          firewall_breach: '网关防火墙逆向冲撞',
          lockdown: '终端内存干扰脉冲'
        };
        const atkLabel = data.attack.title || atkTitles[data.attack.kind] || '赛博入侵反扑';
        notifyText = `🚨 黑客「消名」发起实时反扑：【${atkLabel}】！请立即输入4位反制码拦截！`;
      } else if (action === 'defend_attack' && st.activeAttack) {
        st.activeAttack = null;
        st.attacksDefended = (st.attacksDefended || 0) + 1;
        notifyText = `🛡️ ${sender.name} 成功拦截了「消名」的实时入侵反扑！`;
      } else if (action === 'expire_attack' && st.activeAttack) {
        if (data.relockFirewall || st.activeAttack.kind === 'firewall_breach') {
          st.firewallBlocked = false;
        }
        st.activeAttack = null;
        st.penaltySec += 90;
        notifyText = `💥 未能及时拦截「消名」反扑！系统受损，倒计时惩罚 -90 秒！`;
      } else if (action === 'add_clue' && data.clue && data.clue.id) {
        const exists = st.clues.some((c) => c.id === data.clue.id);
        if (!exists) {
          const clueObj = {
            id: String(data.clue.id).slice(0, 48),
            title: String(data.clue.title || '').slice(0, 90),
            detail: String(data.clue.detail || '').slice(0, 280),
            category: String(data.clue.category || '线索').slice(0, 28),
            finder: sender.name
          };
          st.clues.push(clueObj);
          notifyText = `${sender.name} 记录了新线索：「${clueObj.title}」`;
        }
      } else if ((action === 'star_email' || action === 'toggle_star_email') && data.emailId) {
        const eid = String(data.emailId);
        const idx = st.starredEmails.indexOf(eid);
        if (idx === -1) {
          st.starredEmails.push(eid);
          notifyText = `${sender.name} 在邮箱中重点标星了邮件 [${data.subject || eid}]`;
        } else {
          st.starredEmails.splice(idx, 1);
        }
      } else if (action === 'update_deduction' && data.draft) {
        for (const k of ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7']) {
          if (data.draft[k] !== undefined) {
            st.deductionDraft[k] = String(data.draft[k]);
          }
        }
      } else if (action === 'case_solved' && !st.caseSolved) {
        st.caseSolved = true;
        st.activeAttack = null;
        const rawElapsed = Math.max(5, Math.floor((Date.now() - room.startedAt) / 1000));
        const totalSec = rawElapsed + (st.penaltySec || 0);
        st.solveTimeSec = totalSec;
        const playerNames = Array.from(room.players.values()).map((p) => p.name).join(' & ');
        const rank = getRank(totalSec, room.gameMode);
        const modeTag = `${room.players.size > 1 ? '双人' : '单人'} · ${MODE_NAMES[room.gameMode] || '深度探案'}`;
        leaderboard.push({
          team: playerNames || '侦探 Jiba',
          mode: modeTag,
          timeSec: totalSec,
          rank,
          date: new Date().toISOString().slice(0, 10)
        });
        notifyText = `案件告破！[${modeTag}] 结算用时 ${Math.floor(totalSec / 60)}分${String(totalSec % 60).padStart(2, '0')}秒，评级 ${rank}！`;
      }

      broadcastToRoom(room, {
        type: 'state_updated',
        sharedState: st,
        notifyText,
        actorId: sender.id,
        actorName: sender.name,
        action
      });
      return;
    }

    if (data.type === 'reset_timer') {
      room.startedAt = Date.now();
      if (room.gameMode === 'random') {
        room.seed = Math.floor(Math.random() * 899999) + 100000;
      }
      room.sharedState = createInitialSharedState();
      broadcastToRoom(room, {
        type: 'room_reset',
        startedAt: room.startedAt,
        serverTime: Date.now(),
        gameMode: room.gameMode,
        seed: room.seed,
        sharedState: room.sharedState
      });
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(ws);
  });
});

function leaveCurrentRoom(ws) {
  if (!ws.roomCode) return;
  const room = rooms.get(ws.roomCode);
  ws.roomCode = null;
  if (!room) return;
  const leaver = room.players.get(ws);
  room.players.delete(ws);
  if (room.players.size === 0) {
    rooms.delete(room.code);
  } else if (leaver) {
    broadcastToRoom(room, {
      type: 'partner_left',
      playerId: leaver.id,
      playerName: leaver.name,
      players: serializePlayers(room)
    });
  }
}

// Keep WebSocket connections alive across proxies ( Duel mode attacks are coordinated by host client & synced through server )
const heartbeatInterval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 25000);

wss.on('close', () => clearInterval(heartbeatInterval));

server.listen(PORT, HOST, () => {
  console.log(`[CASE: ERASER v2] Server listening on http://${HOST}:${PORT}`);
});
