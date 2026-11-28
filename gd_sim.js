/* Geometry Dash 关卡可行性冒烟测试（Node 环境 stub DOM，启发式 AI 自动打关） */
'use strict';
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'geometry-dash', 'index.html'), 'utf8');
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.error('no script'); process.exit(1); }
let js = m[1];

// 暴露内部状态给测试
const marker = 'updateHUD();\nrequestAnimationFrame(frame);';
if (!js.includes(marker)) { console.error('marker not found'); process.exit(1); }
js = js.replace(marker, marker + `
globalThis.__GD = {
  get state(){ return state; },
  get P(){ return P; },
  get LEVEL_END(){ return LEVEL_END; },
  get curLevel(){ return curLevel; },
  input, spikes, dSpikes, blocks, saws, pads, orbs, portals,
  LEVELS, B, GROUND, CEIL, SPEED, JUMP_V,
  loadLevel, startLevel, start: () => startLevel(curLevel), restart
};`);

/* ---------- DOM / 浏览器 stubs ---------- */
function makeStub(id) {
  const st = {
    id, style: {}, textContent: '',
    classList: { add() {}, remove() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {},
    setAttribute() {}, getAttribute() { return null; },
  };
  if (id === 'game') {
    st.width = 0; st.height = 0;
    const grad = { addColorStop() {} };
    st.getContext = () => new Proxy({}, {
      get(t, p) {
        if (p === 'canvas') return st;
        return (...args) => {
          if (p === 'createLinearGradient' || p === 'createRadialGradient') return grad;
          if (p === 'measureText') return { width: 0 };
          return undefined;
        };
      },
      set() { return true; },
    });
  }
  return st;
}
const els = {};
const rafCbs = [];
global.window = {
  addEventListener() {}, removeEventListener() {},
  devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720,
  AudioContext: undefined, webkitAudioContext: undefined,
};
global.document = {
  getElementById(id) { if (!els[id]) els[id] = makeStub(id); return els[id]; },
  addEventListener() {},
};
global.localStorage = { getItem() { return null; }, setItem() {} };
global.requestAnimationFrame = cb => { rafCbs.push(cb); return rafCbs.length; };

/* ---------- 启动游戏 ---------- */
new Function(js)();
const G = global.__GD;
if (!G) { console.error('expose failed'); process.exit(1); }

/* ---------- 关卡数据预处理（随关卡重建） ---------- */
const { B, GROUND, CEIL } = G;
let LEVEL_END = G.LEVEL_END;
let spikeRects = [], dSpikeRects = [], blocks = [], saws = [], pads = [], orbs = [], GROUPS = [];

function rebuildDerived() {
  LEVEL_END = G.LEVEL_END;
  spikeRects = G.spikes.map(s => {
    const base = GROUND - s.yb * B;
    return { x: s.x + B / 2 - 9, y: base - 30, w: 18, h: 28 };
  });
  dSpikeRects = G.dSpikes.map(s => ({ x: s.x + B / 2 - 9, y: CEIL + 2, w: 18, h: 28 }));
  blocks = G.blocks.map(b => ({ x: b.x, y: b.y, w: B, h: B, height: GROUND - b.y }));
  saws = G.saws.map(s => ({ cx: s.x, cy: s.cy, hit: s.hit }));
  pads = G.pads.map(p => ({ x: p.x, used: false }));
  orbs = G.orbs.map(o => ({ x: o.x, y: o.y, used: false }));
  GROUPS = groundClusters();
}
rebuildDerived();

/* 地面威胁簇（方块视角） */
function groundClusters() {
  const hz = [];
  for (const r of spikeRects) hz.push({ near: r.x, far: r.x + r.w, type: 'spike' });
  for (const s of saws) hz.push({ near: s.cx - s.hit, far: s.cx + s.hit, type: 'spike', saw: true });
  // 方块为虚体，不构成威胁，不参与跳转决策
  hz.sort((a, b) => a.near - b.near);
  const groups = [];
  for (const h of hz) {
    const g = groups[groups.length - 1];
    if (g && h.near <= g.far + 60) { g.far = Math.max(g.far, h.far); g.items.push(h); }
    else groups.push({ near: h.near, far: h.far, items: [h] });
  }
  return groups;
}

function cubeHold(P, heldPrev) {
  const left = P.x, right = P.x + B;
  // 弹跳板接近时不要起跳
  for (const p of pads) {
    const d = p.x - right;
    if (d > -40 && d < 260) return false;
  }
  // 空中：附近有黄球则按住
  if (!P.onGround) {
    for (const o of orbs) {
      if (o.x > left - 40 && o.x < left + 140) return true;
    }
    return false;
  }
  // 地面：找最近的威胁簇（仅尖刺/锯片）
  for (const g of GROUPS) {
    if (g.far <= left) continue;                     // 已完全越过
    if (g.near > left + 260) break;                  // 太远
    const hasSaw = g.items.some(i => i.saw);
    let ws, we;
    if (hasSaw) {
      // 圆锯：必须在高空横穿，起跳不能太早
      ws = g.far - 154.5;
      we = Math.min(g.near - 45, g.near - 64);
    } else {
      ws = g.far + 10 - 180;
      we = g.near - 45;
    }
    if (left >= ws && left <= we) return true;
    if (left > we) return right < g.near - 10;       // 过晚：绝望跳
    return false;                                     // 还没进窗口：等待
  }
  return false;
}

function shipHold(P) {
  let minC = CEIL + 24, maxC = GROUND - 24;
  const L = P.x - 40, R = P.x + 320;
  for (const r of spikeRects) {
    if (r.x + r.w < L || r.x > R) continue;
    maxC = Math.min(maxC, r.y - 24);
  }
  for (const r of dSpikeRects) {
    if (r.x + r.w < L || r.x > R) continue;
    minC = Math.max(minC, r.y + r.h + 24);
  }
  for (const s of saws) {
    if (s.cx + s.hit < L || s.cx - s.hit > R) continue;
    if (s.cy > CEIL + 100) maxC = Math.min(maxC, s.cy - s.hit - 24);
    else minC = Math.max(minC, s.cy + s.hit + 24);
  }
  for (const b of blocks) {
    if (b.x + b.w < L || b.x > R) continue;
    if (b.y + b.h >= 360) maxC = Math.min(maxC, b.y - 26);      // 落地柱/墙：顶边
    else minC = Math.max(minC, b.y + b.h + 26);                  // 顶挂柱：底边
  }
  const c = P.y + B / 2;
  const target = (minC <= maxC) ? Math.max(minC, Math.min(maxC, 255)) : (minC + maxC) / 2;
  // PD 控制：位置误差 + 速度阻尼（y 向下为正）
  const e = c - target;
  return e + 0.10 * P.vy > 2;
}

/* ---------- 主模拟：全关卡验证 ---------- */
let simT = 0;
function runAttempt() {
  for (let f = 0; f < 5000; f++) {
    const P = G.P;
    if (G.state === 'play') {
      G.input.held = P.mode === 'ship' ? shipHold(P) : cubeHold(P);
    } else {
      G.input.held = false;
    }
    const cb = rafCbs.shift();
    if (!cb) return { result: 'err' };
    simT += 16.667;
    cb(simT);
    if (G.state === 'win') return { result: 'win' };
    if (G.state === 'dead') {
      const px = P.x;
      for (let g = 0; g < 120; g++) {          // 等自动重开（0.8s ≈ 48 帧）
        G.input.held = false;
        const c2 = rafCbs.shift();
        if (!c2) break;
        simT += 16.667;
        c2(simT);
        if (G.state === 'play') break;
      }
      return { result: 'dead', pct: Math.min(100, Math.floor(px / G.LEVEL_END * 100)), x: Math.round(px) };
    }
  }
  return { result: 'timeout' };
}

const ATTEMPTS = 60;
let allPass = true;
let totalPass = 0, totalRuns = 0;
console.log('=== 全关卡验证 (' + G.LEVELS.length + ' 关 x ' + ATTEMPTS + ' 次) ===');
for (let li = 0; li < G.LEVELS.length; li++) {
  G.loadLevel(li);
  rebuildDerived();
  let pass = 0;
  const hot = {};
  let worst = 100, errs = 0;
  for (let a = 0; a < ATTEMPTS; a++) {
    G.start();
    const r = runAttempt();
    totalRuns++;
    if (r.result === 'win') { pass++; totalPass++; }
    else if (r.result === 'dead') {
      worst = Math.min(worst, r.pct);
      hot[r.pct] = (hot[r.pct] || 0) + 1;
    } else { errs++; console.log('  !! ' + r.result); }
  }
  const lv = G.LEVELS[li];
  const ok = pass === ATTEMPTS;
  if (!ok) allPass = false;
  const hotStr = Object.entries(hot).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([k, v]) => k + '%:' + v).join(' ');
  console.log((ok ? 'PASS' : 'FAIL') + ' L' + (li + 1) + ' ' + lv.name + ' (' + lv.diff + '): '
    + pass + '/' + ATTEMPTS + (ok ? '' : '  最远死亡 ' + worst + '%  热点 ' + hotStr)
    + (errs ? '  errs:' + errs : ''));
}
console.log('=== 总计 ' + totalPass + '/' + totalRuns + ' ===');
process.exit(allPass ? 0 : 2);
