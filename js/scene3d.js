import * as THREE from '../vendor/three.module.js';
import { sound } from './audio.js?v=8';

export class DetectiveRoom3D {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.cb = callbacks;
    this.enabled = false;
    this.inPCMode = false;
    this.modalOpen = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.FogExp2(0x070b14, 0.065);

    this.camera = new THREE.PerspectiveCamera(
      68,
      window.innerWidth / window.innerHeight,
      0.1,
      50
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Player FPS transform
    this.playerPos = new THREE.Vector3(0, 1.65, 2.35);
    this.yaw = 0; // facing -Z toward PC desk
    this.pitch = -0.05;
    this.keys = {};
    this.touchMoveVec = { x: 0, y: 0 };
    this.lookTouchId = null;
    this.lookTouchStart = { x: 0, y: 0, time: 0 };
    this.lookTouchLast = { x: 0, y: 0 };
    this.lookTouchMoved = false;
    this.isDragging = false;
    this.dragMoved = false;
    this.lastMouse = { x: 0, y: 0 };
    this.pointerLocked = false;
    this.stepAccum = 0;

    // Camera transition state when entering/exiting PC
    this.camAnim = null;

    // Interactive props registry
    this.interactables = [];
    this.hoveredProp = null;
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2(0, 0);

    // Flashlight attached to camera
    this.flashlightOn = true;
    this.flashlight = null;

    // Animated elements
    this.clock = new THREE.Clock();
    this.rainCanvas = null;
    this.rainCtx = null;
    this.rainTexture = null;
    this.rainDrops = [];
    this.monitorCanvas = null;
    this.monitorCtx = null;
    this.monitorTexture = null;
    this.routerLed = null;
    this.pcFanMesh = null;
    this.clueBeacons = [];
    this.activePingMesh = null;
    this.pingExpireTime = 0;

    // Partner 3D Avatar
    this.partnerGroup = null;
    this.partnerHead = null;
    this.partnerLabelCanvas = null;
    this.partnerLabelTex = null;
    this.partnerTargetPos = new THREE.Vector3(0.8, 0, 2.3);
    this.partnerTargetYaw = 0;
    this.partnerTargetPitch = 0;
    this.partnerVisible = false;
    this.lastPoseSent = 0;

    this.buildLighting();
    this.buildRoomGeometry();
    this.buildFurnitureAndClues();
    this.buildPartnerAvatar();
    this.bindEvents();
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  setSpawnSlot(slot) {
    if (slot === 2) {
      this.playerPos.set(0.85, 1.65, 2.35);
      this.yaw = 0.18;
    } else {
      this.playerPos.set(-0.55, 1.65, 2.35);
      this.yaw = -0.12;
    }
    this.pitch = -0.04;
  }

  buildLighting() {
    this.ambientLight = new THREE.HemisphereLight(0x4b6b94, 0x1a1625, 0.75);
    this.scene.add(this.ambientLight);

    // Warm desk lamp light
    this.deskLight = new THREE.PointLight(0xffb469, 1.9, 6.5, 1.6);
    this.deskLight.position.set(-0.85, 1.62, -2.55);
    this.deskLight.castShadow = true;
    this.deskLight.shadow.mapSize.set(512, 512);
    this.scene.add(this.deskLight);

    // Cyan/Red dual monitor glow
    this.monitorGlow = new THREE.PointLight(0xf43f5e, 1.3, 4.5, 1.8);
    this.monitorGlow.position.set(0.05, 1.35, -2.35);
    this.scene.add(this.monitorGlow);

    // Cool moonlight from window
    this.windowLight = new THREE.PointLight(0x38bdf8, 1.4, 8, 1.5);
    this.windowLight.position.set(-3.2, 1.9, -0.3);
    this.scene.add(this.windowLight);

    // Ceiling soft fill light so room is never pitch-dark
    this.ceilingLight = new THREE.PointLight(0x7dd3fc, 0.85, 11, 1.4);
    this.ceilingLight.position.set(0.5, 2.95, 0.5);
    this.scene.add(this.ceilingLight);

    // Emergency crimson strobe for Duel/Master live blackout attacks
    this.blackoutMode = false;
    this.emergencyLight = new THREE.PointLight(0xff1e42, 0, 12, 1.3);
    this.emergencyLight.position.set(0, 2.8, -0.5);
    this.scene.add(this.emergencyLight);

    // Detective Flashlight attached to camera
    this.flashlight = new THREE.SpotLight(0xe0f2fe, 2.4, 11, Math.PI / 6.2, 0.48, 1.2);
    this.flashlight.position.set(0.15, -0.1, 0);
    this.flashlight.target.position.set(0, 0, -4);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);
    this.scene.add(this.camera);
  }

  setBlackoutMode(active) {
    this.blackoutMode = Boolean(active);
    if (this.blackoutMode) {
      if (this.ambientLight) this.ambientLight.intensity = 0.22;
      if (this.ceilingLight) this.ceilingLight.intensity = 0.08;
      if (this.deskLight) this.deskLight.intensity = 0.35;
      if (this.emergencyLight) this.emergencyLight.intensity = 1.65;
    } else {
      if (this.ambientLight) this.ambientLight.intensity = 0.75;
      if (this.ceilingLight) this.ceilingLight.intensity = 0.85;
      if (this.deskLight) this.deskLight.intensity = 1.9;
      if (this.emergencyLight) this.emergencyLight.intensity = 0;
    }
  }

  makeWoodTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1f1916';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = y % 128 === 0 ? '#261e1a' : '#211a16';
      ctx.fillRect(0, y, 512, 62);
      ctx.strokeStyle = '#140f0d';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, y, 512, 64);
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = 'rgba(255,200,150,0.02)';
        ctx.fillRect(Math.random() * 512, y + Math.random() * 58, 80, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  }

  makeWallTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#111827');
    grad.addColorStop(1, '#0c1322');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 240, 256, 16);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    return tex;
  }

  buildRoomGeometry() {
    // Room dimensions: X [-3.8, 3.8], Y [0, 3.2], Z [-3.6, 3.6]
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.makeWoodTexture(),
      roughness: 0.72,
      metalness: 0.08
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.2), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Subtle cyber rug in center
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x17253b, roughness: 0.95 });
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.005, -0.5);
    this.scene.add(rug);

    const ceilMat = new THREE.MeshStandardMaterial({ color: 0x0b101d, roughness: 0.9 });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.2), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.2;
    this.scene.add(ceiling);

    const wallMat = new THREE.MeshStandardMaterial({
      map: this.makeWallTexture(),
      roughness: 0.85
    });

    // North wall (front, z = -3.6)
    const northWall = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.2), wallMat);
    northWall.position.set(0, 1.6, -3.6);
    northWall.receiveShadow = true;
    this.scene.add(northWall);

    // South wall (back, z = 3.6) with apartment door
    const southWall = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.2), wallMat);
    southWall.position.set(0, 1.6, 3.6);
    southWall.rotation.y = Math.PI;
    this.scene.add(southWall);

    // West wall (left, x = -3.8)
    const westWall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.2), wallMat);
    westWall.position.set(-3.8, 1.6, 0);
    westWall.rotation.y = Math.PI / 2;
    this.scene.add(westWall);

    // East wall (right, x = 3.8)
    const eastWall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.2), wallMat);
    eastWall.position.set(3.8, 1.6, 0);
    eastWall.rotation.y = -Math.PI / 2;
    this.scene.add(eastWall);

    // Apartment Door on South Wall (police crime-scene tape vibe)
    const doorGroup = new THREE.Group();
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 2.25, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x27201c, roughness: 0.7 })
    );
    doorMesh.position.set(-1.8, 1.125, 3.56);
    doorGroup.add(doorMesh);

    const handle = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.2 })
    );
    handle.position.set(-1.35, 1.05, 3.5);
    doorGroup.add(handle);
    this.scene.add(doorGroup);

    // Rainy Night Cyberpunk Window on West Wall
    this.buildRainWindow();
  }

  buildRainWindow() {
    this.rainCanvas = document.createElement('canvas');
    this.rainCanvas.width = 512;
    this.rainCanvas.height = 384;
    this.rainCtx = this.rainCanvas.getContext('2d');
    for (let i = 0; i < 65; i++) {
      this.rainDrops.push({
        x: Math.random() * 512,
        y: Math.random() * 384,
        len: 12 + Math.random() * 22,
        spd: 4 + Math.random() * 6
      });
    }
    this.rainTexture = new THREE.CanvasTexture(this.rainCanvas);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.75, 2.35),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
    );
    frame.position.set(-3.76, 1.75, -0.3);
    this.scene.add(frame);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.6),
      new THREE.MeshBasicMaterial({ map: this.rainTexture })
    );
    glass.position.set(-3.71, 1.75, -0.3);
    glass.rotation.y = Math.PI / 2;
    this.scene.add(glass);
  }

  updateRainCanvas() {
    if (!this.rainCtx) return;
    const ctx = this.rainCtx;
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#04091a');
    grad.addColorStop(0.65, '#0c1e3a');
    grad.addColorStop(1, '#172554');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 384);

    // Distant neon skyline silhouettes
    const buildings = [
      [20, 170, 65, 214, '#091124'],
      [95, 130, 80, 254, '#070e1e'],
      [190, 155, 70, 229, '#0a1428'],
      [275, 110, 95, 274, '#060c1a'],
      [385, 145, 85, 239, '#091224']
    ];
    buildings.forEach(([bx, by, bw, bh, col]) => {
      ctx.fillStyle = col;
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      for (let wy = by + 15; wy < 360; wy += 24) {
        for (let wx = bx + 10; wx < bx + bw - 12; wx += 18) {
          if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 8, 10);
        }
      }
    });

    // Neon sign glow
    ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.fillRect(290, 130, 60, 14);

    // Falling rain streaks
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const d of this.rainDrops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 3, d.y + d.len);
      d.y += d.spd;
      if (d.y > 384) {
        d.y = -20;
        d.x = Math.random() * 512;
      }
    }
    ctx.stroke();

    // Window pane dividers
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(252, 0, 8, 384);
    ctx.fillRect(0, 190, 512, 6);

    this.rainTexture.needsUpdate = true;
  }

  registerInteractable(mesh, propId, label, beaconPos = null) {
    mesh.userData.propId = propId;
    mesh.userData.label = label;
    this.interactables.push(mesh);

    if (beaconPos) {
      const ringGeo = new THREE.RingGeometry(0.045, 0.068, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: propId === 'pc_desk' ? 0xf43f5e : 0x22d3ee,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(beaconPos);
      ring.userData.propId = propId;
      ring.userData.label = label;
      this.scene.add(ring);
      this.clueBeacons.push(ring);
      this.interactables.push(ring);
    }
  }

  buildFurnitureAndClues() {
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x232733, roughness: 0.55, metalness: 0.15 });
    const metalLeg = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.7 });

    // ==================== 1. MAIN PC DESK & DUAL MONITORS ====================
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.07, 0.95), darkWood);
    deskTop.position.set(0, 0.78, -2.85);
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    this.scene.add(deskTop);

    [[-1.15, -2.45], [1.15, -2.45], [-1.15, -3.22], [1.15, -3.22]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.07), metalLeg);
      leg.position.set(lx, 0.38, lz);
      this.scene.add(leg);
    });

    // Gaming / Detective Desk Chair (pulled slightly to side so player has clear view)
    const chairGroup = new THREE.Group();
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.08, 0.54),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    seat.position.set(-0.75, 0.48, -1.75);
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.75, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    back.position.set(-0.75, 0.88, -1.5);
    chairGroup.add(seat, back);
    chairGroup.rotation.y = 0.38;
    this.scene.add(chairGroup);

    // Live Monitor Canvas Texture
    this.monitorCanvas = document.createElement('canvas');
    this.monitorCanvas.width = 512;
    this.monitorCanvas.height = 288;
    this.monitorCtx = this.monitorCanvas.getContext('2d');
    this.monitorTexture = new THREE.CanvasTexture(this.monitorCanvas);

    // Primary Monitor
    const monFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.56, 0.045),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3, metalness: 0.6 })
    );
    monFrame.position.set(-0.08, 1.18, -2.92);
    this.scene.add(monFrame);

    const monScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.49),
      new THREE.MeshBasicMaterial({ map: this.monitorTexture })
    );
    monScreen.position.set(-0.08, 1.18, -2.895);
    this.scene.add(monScreen);

    const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), metalLeg);
    monStand.position.set(-0.08, 0.88, -2.96);
    this.scene.add(monStand);

    // Secondary Angled Code Monitor
    const secCanvas = document.createElement('canvas');
    secCanvas.width = 256;
    secCanvas.height = 256;
    const sctx = secCanvas.getContext('2d');
    sctx.fillStyle = '#050b14';
    sctx.fillRect(0, 0, 256, 256);
    sctx.fillStyle = '#22d3ee';
    sctx.font = 'bold 15px monospace';
    sctx.fillText('XiaohuaOS SysLog //', 14, 28);
    sctx.fillStyle = '#f43f5e';
    sctx.fillText('[ALERT] PID 4096 ACTIVE', 14, 56);
    sctx.fillStyle = '#94a3b8';
    sctx.font = '12px monospace';
    ['> port 9443: FileSyncd', '> outbound: 185.220.101.47', '> status: WAN UNPLUGGED', '> mail.db: PIN LOCKED', '> click screen to inspect'].forEach((ln, idx) => {
      sctx.fillText(ln, 14, 88 + idx * 24);
    });
    const secTex = new THREE.CanvasTexture(secCanvas);

    const secMon = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.48, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.3 })
    );
    secMon.position.set(0.62, 1.15, -2.84);
    secMon.rotation.y = -0.32;
    this.scene.add(secMon);

    const secScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.51, 0.43),
      new THREE.MeshBasicMaterial({ map: secTex })
    );
    secScreen.position.set(0.608, 1.15, -2.818);
    secScreen.rotation.y = -0.32;
    this.scene.add(secScreen);

    // Register both monitors as PC Workstation trigger
    this.registerInteractable(
      monFrame,
      'pc_desk',
      '💻 操作小华的电脑 (进入桌面调查邮箱与终端)',
      new THREE.Vector3(-0.08, 1.54, -2.88)
    );
    this.registerInteractable(monScreen, 'pc_desk', '💻 操作小华的电脑 (进入桌面调查邮箱与终端)');
    this.registerInteractable(secMon, 'pc_desk', '💻 操作小华的电脑 (进入桌面调查邮箱与终端)');

    // RGB Keyboard & PC Tower
    const kb = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.022, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0x0e7490, emissiveIntensity: 0.45 })
    );
    kb.position.set(-0.08, 0.825, -2.58);
    this.scene.add(kb);

    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.48, 0.46),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3 })
    );
    tower.position.set(1.06, 1.05, -2.85);
    this.scene.add(tower);

    this.pcFanMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.065, 0.012, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    this.pcFanMesh.position.set(1.06, 1.12, -2.615);
    this.scene.add(this.pcFanMesh);

    // Desk Lamp
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.03, 16), metalLeg);
    lampBase.position.set(-0.95, 0.83, -2.95);
    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 8), metalLeg);
    lampArm.position.set(-0.95, 1.07, -2.95);
    const lampHead = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0xffb469, emissiveIntensity: 0.6 })
    );
    lampHead.position.set(-0.88, 1.3, -2.88);
    lampHead.rotation.z = -0.4;
    this.scene.add(lampBase, lampArm, lampHead);

    // ==================== 2. YELLOW STICKY NOTE ON MONITOR ====================
    const stickyCanvas = document.createElement('canvas');
    stickyCanvas.width = 128;
    stickyCanvas.height = 128;
    const stCtx = stickyCanvas.getContext('2d');
    stCtx.fillStyle = '#fde047';
    stCtx.fillRect(0, 0, 128, 128);
    stCtx.fillStyle = '#eab308';
    stCtx.fillRect(0, 0, 128, 18);
    stCtx.fillStyle = '#1e293b';
    stCtx.font = 'bold 18px sans-serif';
    stCtx.fillText('邮箱PIN备忘', 12, 48);
    stCtx.font = '14px sans-serif';
    stCtx.fillText('工号后2位 +', 14, 76);
    stCtx.fillText('团子出生月', 14, 100);

    const stickyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.02),
      new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(stickyCanvas), roughness: 0.8 })
    );
    stickyMesh.position.set(-0.62, 0.96, -2.82);
    stickyMesh.rotation.z = 0.08;
    this.scene.add(stickyMesh);
    this.registerInteractable(
      stickyMesh,
      'sticky_note',
      '📝 查看：显示器旁的黄色便利贴',
      new THREE.Vector3(-0.62, 1.12, -2.8)
    );

    // ==================== 3. EMPLOYEE ID BADGE ON DESK ====================
    this.badgeCanvas = document.createElement('canvas');
    this.badgeCanvas.width = 192;
    this.badgeCanvas.height = 128;
    this.badgeTex = new THREE.CanvasTexture(this.badgeCanvas);

    const badgeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.018, 0.17),
      new THREE.MeshStandardMaterial({ map: this.badgeTex, roughness: 0.4 })
    );
    badgeMesh.position.set(0.56, 0.825, -2.52);
    badgeMesh.rotation.y = 0.25;
    this.scene.add(badgeMesh);
    this.registerInteractable(
      badgeMesh,
      'id_badge',
      '🪪 查看：林小华的 NovaSec 员工工牌',
      new THREE.Vector3(0.56, 0.95, -2.52)
    );

    // ==================== 4. TACTICAL WHITEBOARD (NORTH-WEST WALL) ====================
    this.wbCanvas = document.createElement('canvas');
    this.wbCanvas.width = 640;
    this.wbCanvas.height = 384;
    this.wbTex = new THREE.CanvasTexture(this.wbCanvas);

    const whiteboard = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.05, 0.04),
      new THREE.MeshStandardMaterial({ map: this.wbTex, roughness: 0.35 })
    );
    whiteboard.position.set(-2.25, 1.68, -3.55);
    this.scene.add(whiteboard);
    this.registerInteractable(
      whiteboard,
      'whiteboard',
      '📋 查看：墙面研发白板（端口与排查路线）',
      new THREE.Vector3(-2.25, 2.28, -3.5)
    );

    // ==================== 5. CAT PHOTO & 2026 WALL CALENDAR (EAST WALL) ====================
    this.calCanvas = document.createElement('canvas');
    this.calCanvas.width = 384;
    this.calCanvas.height = 420;
    this.calTex = new THREE.CanvasTexture(this.calCanvas);

    const calBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.95, 0.88),
      new THREE.MeshStandardMaterial({ map: this.calTex, roughness: 0.6 })
    );
    calBoard.position.set(3.75, 1.65, -0.85);
    this.scene.add(calBoard);
    this.registerInteractable(
      calBoard,
      'wall_calendar',
      '🐱 查看：橘猫“团子”照片与2026挂历',
      new THREE.Vector3(3.7, 2.2, -0.85)
    );

    // Draw initial canonical textures
    this.refreshCaseTextures({ empSuffix: '73', catMonthStr: '08', vulnPort: '9443' });

    // ==================== 6. ROUTER STAND & BLINKING ROUTER (NORTH-EAST CORNER) ====================
    const sideStand = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.72, 0.55), darkWood);
    sideStand.position.set(2.95, 0.36, -2.95);
    this.scene.add(sideStand);

    const routerBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.07, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.4 })
    );
    routerBody.position.set(2.95, 0.76, -2.95);
    this.scene.add(routerBody);

    [-0.13, 0.13].forEach((ax) => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.26, 8), metalLeg);
      ant.position.set(2.95 + ax, 0.9, -3.03);
      this.scene.add(ant);
    });

    this.routerLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    this.routerLed.position.set(2.86, 0.8, -2.84);
    this.scene.add(this.routerLed);

    this.registerInteractable(
      routerBody,
      'router_box',
      '📡 查看：千兆边界路由器（检查防火墙与外连记录）',
      new THREE.Vector3(2.95, 1.08, -2.95)
    );

    // ==================== 7. BOOKSHELF & VULNERABILITY HANDBOOK (SOUTH-EAST) ====================
    const shelfGroup = new THREE.Group();
    const shelfFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 2.05, 1.35),
      new THREE.MeshStandardMaterial({ color: 0x29211d, roughness: 0.75 })
    );
    shelfFrame.position.set(3.52, 1.025, 1.45);
    shelfGroup.add(shelfFrame);

    // Decorative books
    const colors = [0x3b82f6, 0x10b981, 0x6366f1, 0xf59e0b, 0xec4899, 0x64748b];
    for (let row = 0; row < 3; row++) {
      for (let b = 0; b < 7; b++) {
        const bk = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.34, 0.09),
          new THREE.MeshStandardMaterial({ color: colors[(row * 7 + b) % colors.length], roughness: 0.6 })
        );
        bk.position.set(3.42, 0.55 + row * 0.55, 0.95 + b * 0.14);
        shelfGroup.add(bk);
      }
    }
    this.scene.add(shelfGroup);

    // Special Highlighted Cyber Forensics & CVE Reference Book
    const refBook = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.4, 0.12),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0891b2,
        emissiveIntensity: 0.55,
        roughness: 0.3
      })
    );
    refBook.position.set(3.32, 1.42, 1.45);
    this.scene.add(refBook);
    this.registerInteractable(
      refBook,
      'cipher_book',
      '📖 查阅：《2026安全漏洞编号(CVE)与密码学手册》',
      new THREE.Vector3(3.22, 1.72, 1.45)
    );

    // ==================== 8. LOCKED 3-DIGIT IRON DRAWER SAFE (UNDER DESK RIGHT) ====================
    const safeBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.52, 0.58),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.28 })
    );
    safeBody.position.set(0.76, 0.32, -2.78);
    this.scene.add(safeBody);

    const safePanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.16, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
        roughness: 0.3
      })
    );
    safePanel.position.set(0.76, 0.42, -2.48);
    this.scene.add(safePanel);

    this.registerInteractable(
      safeBody,
      'desk_safe',
      '🔐 解锁：书桌下方三位密码铁皮抽屉',
      new THREE.Vector3(0.76, 0.62, -2.44)
    );
    this.registerInteractable(safePanel, 'desk_safe', '🔐 解锁：书桌下方三位密码铁皮抽屉');

    // ==================== 9. XIAOHUA'S BACKUP SMARTPHONE ON DESK ====================
    const phoneBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.015, 0.21),
      new THREE.MeshStandardMaterial({
        color: 0x090d16,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.65,
        roughness: 0.2
      })
    );
    phoneBody.position.set(-0.58, 0.825, -2.48);
    phoneBody.rotation.y = -0.28;
    this.scene.add(phoneBody);
    this.registerInteractable(
      phoneBody,
      'smart_phone',
      '📱 查看：充电中的林小华备用手机（锁屏通知）',
      new THREE.Vector3(-0.58, 0.96, -2.48)
    );

    // ==================== 10. PAPER SHREDDER BIN (UNDER WHITEBOARD) ====================
    const shredBin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.17, 0.46, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.4 })
    );
    shredBin.position.set(-2.55, 0.23, -3.12);
    this.scene.add(shredBin);

    // Sticking-out paper strips
    for (let i = 0; i < 4; i++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.18, 0.01),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 })
      );
      strip.position.set(-2.62 + i * 0.045, 0.48, -3.12 + (i % 2) * 0.04);
      strip.rotation.z = (i - 1.5) * 0.18;
      this.scene.add(strip);
    }

    this.registerInteractable(
      shredBin,
      'shredder_bin',
      '🗑️ 翻找：白板下方的碎纸机残纸桶',
      new THREE.Vector3(-2.55, 0.68, -3.08)
    );

    // ==================== 11. DIGITAL VOICE RECORDER ON WINDOW SILL ====================
    const sill = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.05, 2.35),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    sill.position.set(-3.68, 0.86, -0.3);
    this.scene.add(sill);

    const recorderMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.035, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        metalness: 0.8,
        roughness: 0.25,
        emissive: 0xf43f5e,
        emissiveIntensity: 0.45
      })
    );
    recorderMesh.position.set(-3.62, 0.905, -0.32);
    recorderMesh.rotation.y = 0.2;
    this.scene.add(recorderMesh);
    this.registerInteractable(
      recorderMesh,
      'voice_recorder',
      '🎙️ 播放：窗台上的数码录音笔（小华临走留言）',
      new THREE.Vector3(-3.55, 1.08, -0.32)
    );
  }

  refreshCaseTextures({ empSuffix = '73', catMonthStr = '08', vulnPort = '9443' } = {}) {
    if (this.badgeCanvas && this.badgeTex) {
      const bCtx = this.badgeCanvas.getContext('2d');
      bCtx.fillStyle = '#ecfeff';
      bCtx.fillRect(0, 0, 192, 128);
      bCtx.fillStyle = '#0284c7';
      bCtx.fillRect(0, 0, 192, 32);
      bCtx.fillStyle = '#ffffff';
      bCtx.font = 'bold 16px sans-serif';
      bCtx.fillText('NOVA-SEC ID', 14, 22);
      bCtx.fillStyle = '#0f172a';
      bCtx.font = 'bold 18px sans-serif';
      bCtx.fillText(`林小华 NS-20${empSuffix}`, 14, 72);
      bCtx.font = '14px monospace';
      bCtx.fillText('@novasec.cn', 14, 102);
      this.badgeTex.needsUpdate = true;
    }

    if (this.wbCanvas && this.wbTex) {
      const wCtx = this.wbCanvas.getContext('2d');
      wCtx.fillStyle = '#f1f5f9';
      wCtx.fillRect(0, 0, 640, 384);
      wCtx.strokeStyle = '#334155';
      wCtx.lineWidth = 14;
      wCtx.strokeRect(0, 0, 640, 384);
      wCtx.fillStyle = '#0f172a';
      wCtx.font = 'bold 26px sans-serif';
      wCtx.fillText('FileSyncd v2.4.1 本地接口排查草图', 32, 52);
      wCtx.strokeStyle = '#dc2626';
      wCtx.lineWidth = 4;
      wCtx.strokeRect(36, 80, 260, 95);
      wCtx.fillStyle = '#dc2626';
      wCtx.font = 'bold 22px monospace';
      wCtx.fillText(`PORT: ${vulnPort} (LOCAL)`, 54, 120);
      wCtx.fillText('BUG: "../../" 跨越!', 54, 154);
      wCtx.fillStyle = '#1e293b';
      wCtx.font = '20px sans-serif';
      wCtx.fillText('→ 侦探排查顺序：华信邮箱 → 内网浏览器(网关/代码)', 36, 232);
      wCtx.fillStyle = '#0284c7';
      wCtx.font = 'bold 21px sans-serif';
      wCtx.fillText('  → 注册表清持久化 → 安全终端杀毒修补 → 结案!', 36, 274);
      wCtx.fillStyle = '#b91c1c';
      wCtx.fillText('  * 网关口令卡已锁入桌下密码抽屉! 碎纸机有分机号!', 36, 324);
      this.wbTex.needsUpdate = true;
    }

    if (this.calCanvas && this.calTex) {
      const cCtx = this.calCanvas.getContext('2d');
      cCtx.fillStyle = '#1e293b';
      cCtx.fillRect(0, 0, 384, 420);
      cCtx.fillStyle = '#fffbeb';
      cCtx.fillRect(24, 20, 170, 195);
      cCtx.fillStyle = '#fb923c';
      cCtx.beginPath();
      cCtx.arc(109, 100, 44, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.beginPath();
      cCtx.moveTo(72, 72); cCtx.lineTo(82, 38); cCtx.lineTo(100, 62);
      cCtx.moveTo(146, 72); cCtx.lineTo(136, 38); cCtx.lineTo(118, 62);
      cCtx.fill();
      cCtx.fillStyle = '#1e293b';
      cCtx.font = 'bold 17px sans-serif';
      cCtx.fillText('橘猫「团子」', 54, 178);
      cCtx.fillStyle = '#dc2626';
      cCtx.fillText(`${catMonthStr}月出生!`, 64, 202);

      cCtx.fillStyle = '#f8fafc';
      cCtx.fillRect(210, 24, 152, 190);
      cCtx.fillStyle = '#ef4444';
      cCtx.fillRect(210, 24, 152, 38);
      cCtx.fillStyle = '#ffffff';
      cCtx.font = 'bold 18px sans-serif';
      cCtx.fillText('2026 · 11月', 236, 50);
      cCtx.fillStyle = '#0f172a';
      cCtx.font = 'bold 28px monospace';
      cCtx.fillText('24 NIGHT', 222, 118);
      cCtx.font = '14px sans-serif';
      cCtx.fillText('严防钓鱼附件!', 234, 165);

      cCtx.fillStyle = '#fef08a';
      cCtx.fillRect(24, 238, 338, 154);
      cCtx.fillStyle = '#1e293b';
      cCtx.font = 'bold 20px sans-serif';
      cCtx.fillText('📌 照片墙留言：', 40, 274);
      cCtx.font = '18px sans-serif';
      cCtx.fillText(`团子生日月份 = ${catMonthStr}`, 40, 312);
      cCtx.fillText('11月20日已联系审计组苏晴', 40, 348);
      this.calTex.needsUpdate = true;
    }
  }

  updateMonitorCanvas(timeText = '30:00', solved = false) {
    if (!this.monitorCtx) return;
    const ctx = this.monitorCtx;
    ctx.fillStyle = solved ? '#042f2e' : '#090d18';
    ctx.fillRect(0, 0, 512, 288);

    // Grid lines
    ctx.strokeStyle = solved ? 'rgba(16,185,129,0.18)' : 'rgba(244,63,94,0.16)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 288); ctx.stroke();
    }
    for (let y = 0; y < 288; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }

    ctx.fillStyle = solved ? '#34d399' : '#f43f5e';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(solved ? 'SYSTEM SECURED // CASE SOLVED' : 'XIAO-MING [消名] // LOCKDOWN', 256, 78);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 56px monospace';
    ctx.fillText(timeText, 256, 152);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('按 [E] 或点击屏幕 进入小华的电脑桌面', 256, 218);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px sans-serif';
    ctx.fillText('内含：华信邮箱 MailBox · 回收站 · 安全终端 · 结案系统', 256, 252);
    this.monitorTexture.needsUpdate = true;
  }

  // ==================== 2-PLAYER 3D PARTNER AVATAR ====================
  buildPartnerAvatar() {
    this.partnerGroup = new THREE.Group();
    this.partnerGroup.visible = false;

    // Cyber-detective trench coat torso
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.2 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 1.15, 16), coatMat);
    body.position.y = 0.72;
    this.partnerGroup.add(body);

    // Neon collar trim
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.21, 0.022, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.28;
    this.partnerGroup.add(collar);

    // Head + Detective Fedora + Cyber Visor
    this.partnerHead = new THREE.Group();
    this.partnerHead.position.y = 1.52;

    const headSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
    );
    this.partnerHead.add(headSphere);

    // Glowing cyan cyber visor showing where partner is looking
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.065, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    visor.position.set(0, 0.02, -0.14);
    this.partnerHead.add(visor);

    // Detective hat brim + crown
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.025, 20), hatMat);
    brim.position.y = 0.13;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.14, 16), hatMat);
    crown.position.y = 0.2;
    this.partnerHead.add(brim, crown);

    // Partner flashlight cone visual
    const beamGeo = new THREE.ConeGeometry(0.38, 1.8, 16, 1, true);
    beamGeo.translate(0, -0.9, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.partnerBeam = new THREE.Mesh(
      beamGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    this.partnerBeam.position.set(0, -0.05, -0.2);
    this.partnerHead.add(this.partnerBeam);

    this.partnerGroup.add(this.partnerHead);

    // Floating Name & Active Status Sprite
    this.partnerLabelCanvas = document.createElement('canvas');
    this.partnerLabelCanvas.width = 384;
    this.partnerLabelCanvas.height = 96;
    this.partnerLabelTex = new THREE.CanvasTexture(this.partnerLabelCanvas);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.partnerLabelTex, transparent: true, depthTest: false })
    );
    sprite.scale.set(1.35, 0.34, 1);
    sprite.position.y = 2.02;
    this.partnerGroup.add(sprite);

    this.scene.add(this.partnerGroup);
    this.updatePartnerLabel('搭档探员 Jiba-B', '在房间勘查中');
  }

  updatePartnerLabel(name, statusText) {
    if (!this.partnerLabelCanvas) return;
    const ctx = this.partnerLabelCanvas.getContext('2d');
    ctx.clearRect(0, 0, 384, 96);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(12, 8, 360, 80, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🕵️ ${name}`, 192, 42);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '18px sans-serif';
    ctx.fillText(statusText || '同步调查中', 192, 72);
    this.partnerLabelTex.needsUpdate = true;
  }

  setPartnerState(visible, name = '搭档 Jiba-B', pose = null) {
    this.partnerVisible = visible;
    this.partnerGroup.visible = visible;
    if (!visible || !pose) return;

    this.partnerTargetPos.set(pose.x || 0.7, 0, pose.z || 2.2);
    this.partnerTargetYaw = pose.yaw || 0;
    this.partnerTargetPitch = pose.pitch || 0;
    if (this.partnerBeam) {
      this.partnerBeam.visible = Boolean(pose.flashlight && !pose.inPC);
    }
    const status = pose.inPC
      ? `💻 正在操作电脑${pose.activeApp ? ' · ' + pose.activeApp : ''}`
      : '🔦 正在勘查 3D 房间';
    this.updatePartnerLabel(name, status);
  }

  // ==================== 3D CO-OP PING MARKER ====================
  spawnPingMarker(x, y, z, senderName, label) {
    if (this.activePingMesh) {
      this.scene.remove(this.activePingMesh);
    }
    const group = new THREE.Group();
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    group.add(diamond);

    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 72;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(120, 53, 15, 0.9)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(6, 6, 308, 60, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`📍 ${senderName}: ${label}`, 160, 43);

    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false })
    );
    sp.scale.set(1.2, 0.27, 1);
    sp.position.y = 0.26;
    group.add(sp);

    group.position.set(x, y, z);
    this.scene.add(group);
    this.activePingMesh = group;
    this.pingExpireTime = performance.now() + 9000;
    sound.pingRadar();
  }

  sendAimPing() {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const h of hits) {
      if (h.object === this.partnerGroup || h.distance < 0.3) continue;
      let label = '注意这里！';
      if (h.object.userData && h.object.userData.label) {
        label = h.object.userData.label.replace(/^[^\s]+\s/, '').slice(0, 16);
      }
      const p = h.point;
      if (this.cb.onSendPing) {
        this.cb.onSendPing(p.x, p.y + 0.12, p.z, label);
      }
      return;
    }
  }

  // ==================== INPUT & CAMERA CONTROLS ====================
  bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      if (this.cb.onPointerLockChange) this.cb.onPointerLockChange(this.pointerLocked);
    });

    const dom = this.renderer.domElement;

    dom.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.inPCMode || this.modalOpen) return;
      sound.init();
      if (e.button === 0) {
        this.isDragging = true;
        this.dragMoved = false;
        this.lastMouse.x = e.clientX;
        this.lastMouse.y = e.clientY;
      } else if (e.button === 1 || e.button === 2) {
        e.preventDefault();
        this.sendAimPing();
      }
    });

    dom.addEventListener('contextmenu', (e) => {
      if (this.enabled && !this.inPCMode) e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.enabled || this.inPCMode || this.modalOpen) return;

      if (this.pointerLocked) {
        this.yaw -= e.movementX * 0.0022;
        this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - e.movementY * 0.0022));
        this.pointerNDC.set(0, 0);
      } else {
        // Update cursor NDC so user can also hover & click props directly without pointer lock!
        const rect = dom.getBoundingClientRect();
        this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        if (this.isDragging) {
          const dx = e.clientX - this.lastMouse.x;
          const dy = e.clientY - this.lastMouse.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) this.dragMoved = true;
          this.yaw -= dx * 0.0042;
          this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - dy * 0.0042));
          this.lastMouse.x = e.clientX;
          this.lastMouse.y = e.clientY;
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (!this.enabled || this.inPCMode || this.modalOpen) {
        this.isDragging = false;
        return;
      }
      if (e.button === 0) {
        const wasClick = !this.dragMoved;
        this.isDragging = false;
        if (wasClick) {
          if (this.hoveredProp) {
            this.triggerProp(this.hoveredProp);
          } else if (!this.pointerLocked && dom.requestPointerLock) {
            try {
              const p = dom.requestPointerLock();
              if (p && typeof p.catch === 'function') p.catch(() => {});
            } catch {
              // Drag mode stays active seamlessly in restricted iframes
            }
          }
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      this.keys[e.code] = true;

      if (!this.enabled) return;

      if (e.code === 'KeyF' && !this.inPCMode && !this.modalOpen) {
        this.toggleFlashlight();
      } else if (e.code === 'KeyE' && !this.inPCMode && !this.modalOpen) {
        this.triggerPrimaryAction();
      } else if (e.code === 'KeyP' && !this.inPCMode && !this.modalOpen) {
        this.sendAimPing();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // ==================== MULTI-TOUCH 3D LOOK & TAP-TO-INSPECT ====================
    dom.addEventListener('touchstart', (e) => {
      if (!this.enabled || this.inPCMode || this.modalOpen) return;
      sound.init();
      if (this.lookTouchId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      this.lookTouchId = t.identifier;
      this.lookTouchStart = { x: t.clientX, y: t.clientY, time: performance.now() };
      this.lookTouchLast = { x: t.clientX, y: t.clientY };
      this.lookTouchMoved = false;
      this.pointerNDC.set(0, 0);
    }, { passive: true });

    dom.addEventListener('touchmove', (e) => {
      if (!this.enabled || this.inPCMode || this.modalOpen || this.lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.lookTouchId) {
          if (e.cancelable) e.preventDefault();
          const dx = t.clientX - this.lookTouchLast.x;
          const dy = t.clientY - this.lookTouchLast.y;
          const totalDist = Math.hypot(
            t.clientX - this.lookTouchStart.x,
            t.clientY - this.lookTouchStart.y
          );
          if (totalDist > 9) this.lookTouchMoved = true;

          this.yaw -= dx * 0.0052;
          this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch - dy * 0.0052));
          this.lookTouchLast.x = t.clientX;
          this.lookTouchLast.y = t.clientY;
          this.pointerNDC.set(0, 0);
          break;
        }
      }
    }, { passive: false });

    const endLookTouch = (e, cancelled = false) => {
      if (this.lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.lookTouchId) {
          this.lookTouchId = null;
          const elapsed = performance.now() - this.lookTouchStart.time;
          if (!cancelled && !this.lookTouchMoved && elapsed < 420 && this.enabled && !this.inPCMode && !this.modalOpen) {
            // Raycast directly at finger tap point first, then center crosshair
            const tappedProp = this.raycastPropAtScreenPoint(t.clientX, t.clientY);
            if (tappedProp) {
              this.triggerProp(tappedProp);
            } else if (this.hoveredProp) {
              this.triggerProp(this.hoveredProp);
            }
          }
          break;
        }
      }
    };

    dom.addEventListener('touchend', (e) => endLookTouch(e, false), { passive: true });
    dom.addEventListener('touchcancel', (e) => endLookTouch(e, true), { passive: true });
  }

  raycastPropAtScreenPoint(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    for (const h of hits) {
      if (h.distance <= 4.8 && h.object.userData.propId) {
        return h.object.userData.propId;
      }
    }
    return null;
  }

  setJoystickVector(nx, ny) {
    this.touchMoveVec.x = Math.max(-1, Math.min(1, Number(nx) || 0));
    this.touchMoveVec.y = Math.max(-1, Math.min(1, Number(ny) || 0));
  }

  setVirtualKey(code, pressed) {
    if (!code) return;
    this.keys[code] = Boolean(pressed);
  }

  toggleSprint() {
    this.sprintLocked = !this.sprintLocked;
    this.keys['ShiftLeft'] = this.sprintLocked;
    sound.click();
    return this.sprintLocked;
  }

  clearAllVirtualKeys() {
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].forEach((k) => {
      this.keys[k] = false;
    });
    this.setJoystickVector(0, 0);
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    if (this.flashlight) {
      this.flashlight.intensity = this.flashlightOn ? 2.4 : 0;
    }
    sound.click();
    return this.flashlightOn;
  }

  triggerPrimaryAction() {
    if (!this.enabled || this.inPCMode || this.modalOpen) return false;
    if (this.hoveredProp) {
      this.triggerProp(this.hoveredProp);
      return true;
    }
    // Check center raycast generously
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    for (const h of hits) {
      if (h.distance <= 4.6 && h.object.userData.propId) {
        this.triggerProp(h.object.userData.propId);
        return true;
      }
    }
    // Fallback: check closest prop within 2.25m of player
    let closestId = null;
    let minDist = 2.25;
    const worldPos = new THREE.Vector3();
    for (const obj of this.interactables) {
      if (!obj.userData.propId) continue;
      obj.getWorldPosition(worldPos);
      const d = this.playerPos.distanceTo(worldPos);
      if (d < minDist) {
        minDist = d;
        closestId = obj.userData.propId;
      }
    }
    if (closestId) {
      this.triggerProp(closestId);
      return true;
    }
    return false;
  }

  triggerProp(propId) {
    sound.click();
    this.clearAllVirtualKeys();
    if (propId === 'pc_desk') {
      this.enterPCView();
    } else if (this.cb.onInspectProp) {
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch {}
      }
      this.cb.onInspectProp(propId);
    }
  }

  enterPCView() {
    if (this.inPCMode) return;
    this.inPCMode = true;
    this.clearAllVirtualKeys();
    this.lookTouchId = null;
    if (document.pointerLockElement) {
      try { document.exitPointerLock(); } catch {}
    }
    sound.unlock();
    this.camAnim = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(-0.08, 1.21, -2.28),
      startYaw: this.yaw,
      endYaw: 0,
      startPitch: this.pitch,
      endPitch: -0.03,
      t: 0,
      onDone: () => {
        if (this.cb.onEnterPC) this.cb.onEnterPC();
      }
    };
  }

  exitPCView() {
    this.inPCMode = false;
    this.camAnim = null;
    if (this.playerPos.z < -1.55) {
      this.playerPos.z = -1.55;
    }
  }

  updateMovement(dt) {
    if (!this.enabled || this.inPCMode || this.modalOpen || this.camAnim) return;

    // Optional keyboard smooth turn (Arrow keys or Q/R) for trackpad comfort
    const turnSpeed = 1.9;
    if (this.keys['ArrowLeft'] || this.keys['KeyQ']) this.yaw += turnSpeed * dt;
    if (this.keys['ArrowRight']) this.yaw -= turnSpeed * dt;
    if (this.keys['ArrowUp']) this.pitch = Math.min(1.2, this.pitch + 1.3 * dt);
    if (this.keys['ArrowDown']) this.pitch = Math.max(-1.2, this.pitch - 1.3 * dt);

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();

    if (this.keys['KeyW']) move.add(forward);
    if (this.keys['KeyS']) move.sub(forward);
    if (this.keys['KeyD']) move.add(right);
    if (this.keys['KeyA']) move.sub(right);

    // Virtual Analog Touch Joystick input (ny < 0 = push forward)
    const jx = this.touchMoveVec.x;
    const jy = this.touchMoveVec.y;
    const joyMag = Math.min(1, Math.hypot(jx, jy));
    if (joyMag > 0.08) {
      move.addScaledVector(forward, -jy);
      move.addScaledVector(right, jx);
    }

    if (move.lengthSq() > 0.001) {
      const analogScale = joyMag > 0.08 && !(this.keys['KeyW'] || this.keys['KeyS'] || this.keys['KeyA'] || this.keys['KeyD'])
        ? Math.max(0.35, joyMag)
        : 1;
      move.normalize();
      const baseSpeed = (this.keys['ShiftLeft'] || joyMag > 0.88) ? 4.2 : 3.1;
      const speed = baseSpeed * analogScale;
      const next = this.playerPos.clone().addScaledVector(move, speed * dt);

      // Room wall bounds
      next.x = Math.max(-3.3, Math.min(3.05, next.x));
      next.z = Math.max(-2.05, Math.min(3.15, next.z));

      // Keep out of router stand corner
      if (next.x > 2.4 && next.z < -2.35) {
        next.z = -2.35;
      }

      this.playerPos.copy(next);
      this.stepAccum += speed * dt;
      if (this.stepAccum > 1.35) {
        this.stepAccum = 0;
        sound.footstep();
      }
    }

    // Apply head bobbing + Euler rotation
    const bob = move.lengthSq() > 0.001 ? Math.sin(performance.now() * 0.011) * 0.025 : 0;
    this.camera.position.set(this.playerPos.x, this.playerPos.y + bob, this.playerPos.z);
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }

  updateRaycast() {
    if (!this.enabled || this.inPCMode || this.modalOpen || this.camAnim) {
      if (this.hoveredProp) {
        this.hoveredProp = null;
        if (this.cb.onHoverProp) this.cb.onHoverProp(null, null);
      }
      return;
    }

    const ndc = this.pointerLocked ? new THREE.Vector2(0, 0) : this.pointerNDC;
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);

    let foundId = null;
    let foundLabel = null;
    for (const h of hits) {
      if (h.distance <= 4.3 && h.object.userData.propId) {
        foundId = h.object.userData.propId;
        foundLabel = h.object.userData.label;
        break;
      }
    }

    if (foundId !== this.hoveredProp) {
      this.hoveredProp = foundId;
      this.renderer.domElement.style.cursor = foundId && !this.pointerLocked ? 'pointer' : 'grab';
      if (this.cb.onHoverProp) this.cb.onHoverProp(foundId, foundLabel);
    }
  }

  animate() {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    const now = performance.now();

    // Camera zoom animation into PC monitor
    if (this.camAnim) {
      this.camAnim.t = Math.min(1, this.camAnim.t + dt * 2.8);
      const ease = 1 - Math.pow(1 - this.camAnim.t, 3);
      this.camera.position.lerpVectors(this.camAnim.startPos, this.camAnim.endPos, ease);
      const y = THREE.MathUtils.lerp(this.camAnim.startYaw, this.camAnim.endYaw, ease);
      const p = THREE.MathUtils.lerp(this.camAnim.startPitch, this.camAnim.endPitch, ease);
      this.camera.quaternion.setFromEuler(new THREE.Euler(p, y, 0, 'YXZ'));
      if (this.camAnim.t >= 1) {
        const done = this.camAnim.onDone;
        this.camAnim = null;
        if (done) done();
      }
    } else {
      this.updateMovement(dt);
    }

    this.updateRaycast();
    this.updateRainCanvas();

    if (this.pcFanMesh) {
      this.pcFanMesh.rotation.z += dt * 7;
    }
    if (this.routerLed) {
      this.routerLed.visible = Math.floor(now / 380) % 2 === 0;
    }
    if (this.blackoutMode && this.emergencyLight) {
      this.emergencyLight.intensity = 1.1 + Math.sin(now * 0.012) * 0.85;
    }

    // Pulse clue beacons gently facing camera
    for (const b of this.clueBeacons) {
      b.lookAt(this.camera.position);
      const s = 1 + Math.sin(now * 0.005) * 0.16;
      b.scale.set(s, s, 1);
    }

    // Animate 3D ping marker
    if (this.activePingMesh) {
      if (now > this.pingExpireTime) {
        this.scene.remove(this.activePingMesh);
        this.activePingMesh = null;
      } else {
        this.activePingMesh.children[0].rotation.y += dt * 3.5;
      }
    }

    // Smoothly interpolate partner 3D avatar
    if (this.partnerVisible && this.partnerGroup) {
      this.partnerGroup.position.lerp(this.partnerTargetPos, Math.min(1, dt * 10));
      this.partnerGroup.rotation.y = THREE.MathUtils.lerp(
        this.partnerGroup.rotation.y,
        this.partnerTargetYaw,
        Math.min(1, dt * 10)
      );
      if (this.partnerHead) {
        this.partnerHead.rotation.x = THREE.MathUtils.lerp(
          this.partnerHead.rotation.x,
          this.partnerTargetPitch,
          Math.min(1, dt * 10)
        );
      }
    }

    // Broadcast pose at ~18Hz
    if (this.enabled && now - this.lastPoseSent > 55 && this.cb.onPoseTick) {
      this.lastPoseSent = now;
      this.cb.onPoseTick({
        x: Number(this.playerPos.x.toFixed(3)),
        y: 1.65,
        z: Number(this.playerPos.z.toFixed(3)),
        yaw: Number(this.yaw.toFixed(3)),
        pitch: Number(this.pitch.toFixed(3)),
        flashlight: this.flashlightOn,
        inPC: this.inPCMode
      });
    }

    this.renderer.render(this.scene, this.camera);
  }
}
