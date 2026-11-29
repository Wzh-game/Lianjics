import { sound } from './audio.js?v=8';
import { GAME_MODES, buildCaseInstance } from './caseData.js?v=8';
import { NetworkManager } from './network.js?v=8';
import { DetectiveRoom3D } from './scene3d.js?v=8';
import { XiaohuaDesktopOS } from './desktopOS.js?v=8';

class DetectiveGameApp {
  constructor() {
    this.inGame = false;
    this.inPC = false;
    this.selectedMode = 'story';
    this.gameMode = 'story';
    this.seed = 100000;
    this.caseInst = buildCaseInstance(this.seed, this.gameMode);

    this.currentActiveApp = '';
    this.partnerInfo = null;
    this.timerInterval = null;
    this.warnedMilestones = new Set();
    this.nextAttackElapsedSec = 65;

    // Directly enable on-screen touch keys by default (Bottom-Left & Bottom-Right)
    this.isTouchDevice =
      ('ontouchstart' in window) ||
      (navigator.maxTouchPoints > 0) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    this.touchUIEnabled = true;
    this.userToggledTouchUI = false;
    this.activeTouchKeyMap = new Map();

    this.localSharedState = this.makeBlankSharedState();

    this.initEngines();
    this.bindUI();
    this.loadLobbyStatus();
    this.checkAutoJoinFromUrl();
  }

  makeBlankSharedState() {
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
      deductionDraft: { q1: '', q2: '', q3: '', q4: '', q5: '', q6: '', q7: '' }
    };
  }

  initEngines() {
    const viewport = document.getElementById('viewport3d');
    this.room3d = new DetectiveRoom3D(viewport, {
      onHoverProp: (propId, label) => this.updateCrosshairPrompt(propId, label),
      onInspectProp: (propId) => this.openPropModal(propId),
      onEnterPC: () => this.showDesktopOverlay(),
      onPointerLockChange: (locked) => {
        const tip = document.getElementById('hudControlMode');
        if (tip) {
          tip.textContent = locked
            ? '🎯 视角已锁定 (按 ESC 释放鼠标)'
            : '🖱️ 拖拽转动视角 / 点击发光物证调查 / WASD 移动';
        }
      },
      onPoseTick: (pose) => {
        if (!this.inGame) return;
        this.net.sendPose({
          ...pose,
          inPC: this.inPC,
          activeApp: this.inPC ? this.currentActiveApp : ''
        });
      },
      onSendPing: (x, y, z, label) => {
        this.room3d.spawnPingMarker(x, y, z, this.getPlayerName(), label);
        this.net.sendPing3D(x, y, z, label);
      }
    });

    const osRoot = document.getElementById('desktopOSContainer');
    this.desktop = new XiaohuaDesktopOS(osRoot, {
      onExitPC: () => this.hideDesktopOverlay(),
      onAppChange: (appName) => {
        this.currentActiveApp = appName;
      },
      onDesktopCursor: (x, y, app) => {
        this.net.sendDesktopCursor(x, y, app);
      },
      onMistake: (reason) => {
        this.handleMistakePenalty(reason);
      },
      onSyncEvent: (action, extra) => {
        const sent = this.net.sendSyncEvent(action, extra);
        if (!sent) {
          this.applyLocalAction(action, extra);
        }
      },
      onCaseSolved: () => {
        const sent = this.net.sendSyncEvent('case_solved');
        if (!sent) {
          const totalSec = this.net.getElapsedSeconds() + (this.localSharedState.penaltySec || 0);
          this.localSharedState.caseSolved = true;
          this.localSharedState.solveTimeSec = totalSec;
          this.showVictoryScreen(totalSec);
        }
      }
    });

    this.net = new NetworkManager({
      onRoomJoined: (msg) => this.handleRoomJoined(msg),
      onRoomError: (err) => this.showLobbyError(err),
      onPartnerJoined: (msg) => {
        sound.clueFound();
        this.updatePartnerPresence(msg.players);
        this.pushToast(`🕵️ 搭档「${msg.player.name}」已联机进入小华房间！`, 'cyan');
      },
      onPartnerLeft: (msg) => {
        this.updatePartnerPresence(msg.players);
        this.room3d.setPartnerState(false);
        this.desktop.setPartnerCursor(false);
        this.pushToast(`⚠️ 搭档「${msg.playerName}」已离开房间`, 'amber');
      },
      onPartnerPose: (msg) => {
        const partnerName = this.partnerInfo ? this.partnerInfo.name : '搭档 Jiba-B';
        this.room3d.setPartnerState(true, partnerName, msg.pose);
        if (!msg.pose.inPC) {
          this.desktop.setPartnerCursor(false);
        }
      },
      onPartnerCursor: (msg) => {
        if (this.inPC) {
          this.desktop.setPartnerCursor(true, msg.name, msg.x, msg.y, msg.app);
        }
      },
      onPing3D: (msg) => {
        if (msg.id !== this.net.selfId) {
          this.room3d.spawnPingMarker(msg.x, msg.y, msg.z, msg.senderName, msg.label);
          this.pushToast(`📍 ${msg.senderName} 标记了现场位置：「${msg.label}」`, 'amber');
        }
      },
      onChat: (msg) => {
        this.appendChatMessage(msg.senderName, msg.text, msg.senderId === this.net.selfId);
      },
      onStateUpdated: (msg) => {
        this.localSharedState = {
          ...this.localSharedState,
          ...msg.sharedState
        };
        this.desktop.updateSharedState(this.localSharedState);
        this.syncHackerAttackUI();
        this.renderClueBoard();
        this.updateObjectiveProgress();
        if (msg.notifyText) {
          sound.clueFound();
          this.pushToast(`🔗 ${msg.notifyText}`, 'cyan');
        }
        if (msg.sharedState.caseSolved) {
          const solvedSec = msg.sharedState.solveTimeSec || (this.net.getElapsedSeconds() + (msg.sharedState.penaltySec || 0));
          this.showVictoryScreen(solvedSec);
        }
      },
      onRoomReset: (msg) => {
        this.seed = msg.seed || this.seed;
        this.gameMode = msg.gameMode || this.gameMode;
        this.applyCaseInstance(this.seed, this.gameMode);
        this.localSharedState = msg.sharedState || this.makeBlankSharedState();
        this.desktop.updateSharedState(this.localSharedState);
        this.syncHackerAttackUI();
        this.renderClueBoard();
        this.updateObjectiveProgress();
      }
    });
  }

  applyCaseInstance(seed, gameMode) {
    this.seed = Number(seed) || 100000;
    this.gameMode = GAME_MODES[gameMode] ? gameMode : 'story';
    this.caseInst = buildCaseInstance(this.seed, this.gameMode);
    this.desktop.setCaseInstance(this.caseInst);
    this.room3d.refreshCaseTextures(this.caseInst.params);

    const modeBadge = document.getElementById('hudModeBadge');
    if (modeBadge) {
      modeBadge.textContent =
        this.gameMode === 'random'
          ? `${this.caseInst.modeConfig.name} #${String(this.seed).slice(-4)}`
          : this.caseInst.modeConfig.name;
    }

    const timerLbl = document.getElementById('hudTimerLabel');
    if (timerLbl) {
      const mins = Math.round(this.caseInst.modeConfig.timeLimitSec / 60);
      timerLbl.textContent = `⏳ 消名木马覆写倒计时 (${mins}分钟时限)`;
    }

    const hintBtn = document.getElementById('btnOpenHint');
    if (hintBtn) {
      hintBtn.textContent = this.caseInst.modeConfig.allowHints ? '💡 提示' : '🔒 无提示';
    }
  }

  handleMistakePenalty(reason) {
    const pen = this.caseInst.modeConfig.mistakePenaltySec || 0;
    if (pen <= 0) return;
    const sent = this.net.sendSyncEvent('add_penalty', { seconds: pen, reason });
    if (!sent) {
      this.applyLocalAction('add_penalty', { seconds: pen, reason });
    } else {
      this.pushToast(`⚠️ 操作失误（${reason}）：倒计时罚扣 -${pen} 秒！`, 'rose');
    }
  }

  getPlayerName() {
    const inp = document.getElementById('playerNameInput');
    return (inp && inp.value.trim()) || '侦探 Jiba';
  }

  bindUI() {
    // 4-Mode Selector Cards in Lobby
    document.querySelectorAll('#modeSelectGrid .mode-card').forEach((card) => {
      card.onclick = () => {
        sound.init();
        sound.click();
        this.selectedMode = card.dataset.mode || 'story';
        document.querySelectorAll('#modeSelectGrid .mode-card').forEach((c) => {
          c.classList.toggle('selected', c === card);
        });
      };
    });

    // Lobby Start / Co-op buttons
    document.getElementById('btnSoloStart').onclick = () => {
      sound.init();
      sound.click();
      this.net.createRoom(this.getPlayerName(), true, this.selectedMode);
    };

    document.getElementById('btnCreateCoop').onclick = () => {
      sound.init();
      sound.click();
      this.net.createRoom(this.getPlayerName(), false, this.selectedMode);
    };

    document.getElementById('btnJoinCoop').onclick = () => {
      sound.init();
      sound.click();
      const code = document.getElementById('roomCodeInput').value.trim().toUpperCase();
      if (!code) {
        this.showLobbyError('请输入 4 位联机房间号！');
        return;
      }
      this.net.joinRoom(code, this.getPlayerName() === '侦探 Jiba' ? '搭档 Jiba-B' : this.getPlayerName());
    };

    document.getElementById('roomCodeInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById('btnJoinCoop').click();
    });

    // HUD buttons
    document.getElementById('btnToggleBoard').onclick = () => {
      sound.click();
      document.getElementById('evidenceDrawer').classList.toggle('open');
    };
    document.getElementById('btnCloseBoard').onclick = () => {
      sound.click();
      document.getElementById('evidenceDrawer').classList.remove('open');
    };

    document.getElementById('btnOpenHint').onclick = () => {
      sound.click();
      this.showSmartHint();
    };

    document.getElementById('btnQuickEnterPC').onclick = () => {
      sound.click();
      if (this.inPC) {
        this.hideDesktopOverlay();
      } else {
        this.room3d.enterPCView();
      }
    };

    document.getElementById('btnCopyInvite').onclick = () => {
      sound.click();
      const url = new URL(window.location.href);
      url.searchParams.set('room', this.net.roomCode || '');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url.toString()).then(() => {
          this.pushToast(`✅ 已复制联机邀请链接（房间号 ${this.net.roomCode}）！发给好友即可双人同步破案`, 'cyan');
        }).catch(() => {
          this.pushToast(`房间号：${this.net.roomCode} — 让搭档在首页输入此房间号即可加入！`, 'cyan');
        });
      } else {
        this.pushToast(`房间号：${this.net.roomCode} — 让搭档在首页输入此房间号即可加入！`, 'cyan');
      }
    };

    document.getElementById('btnOpenTwinTab').onclick = () => {
      sound.click();
      const url = new URL(window.location.href);
      url.searchParams.set('room', this.net.roomCode || '');
      url.searchParams.set('partner', '1');
      window.open(url.toString(), '_blank');
    };

    document.getElementById('btnMuteAudio').onclick = (e) => {
      const muted = sound.toggleMute();
      e.currentTarget.textContent = muted ? '🔇 静音' : '🔊 音效';
    };

    // Toggle Virtual Touch Controls
    document.getElementById('btnToggleTouchUI').onclick = () => {
      sound.click();
      this.userToggledTouchUI = true;
      this.setTouchUIVisible(!this.touchUIEnabled);
    };

    window.addEventListener('touchstart', () => {
      if (!this.isTouchDevice) this.isTouchDevice = true;
      if (!this.userToggledTouchUI && !this.touchUIEnabled) {
        this.setTouchUIVisible(true);
      }
    }, { passive: true, once: true });

    document.getElementById('btnFoldQuest').onclick = () => {
      sound.click();
      const tracker = document.getElementById('hudQuestTracker');
      const ico = document.getElementById('questFoldIco');
      const collapsed = tracker.classList.toggle('hidden');
      if (ico) ico.textContent = collapsed ? '▸' : '▾';
    };

    // Bind Bottom-Left & Bottom-Right Touch Controls
    this.bindVirtualTouchControls();

    // Bind Live Hacker Counter-Attack Keypad (Duel / Master Mode)
    this.bindHackerAttackControls();

    // Prop Inspection Modal
    document.getElementById('btnClosePropModal').onclick = () => this.closePropModal();
    document.getElementById('propModalBackdrop').onclick = (e) => {
      if (e.target.id === 'propModalBackdrop') this.closePropModal();
    };

    // Hint Modal
    document.getElementById('btnCloseHintModal').onclick = () => {
      document.getElementById('hintModalBackdrop').classList.add('hidden');
      this.room3d.modalOpen = false;
      this.syncTouchLayerVisibility();
    };

    // Chat Box & Collapse Button
    const chatBox = document.getElementById('hudChatBox');
    document.getElementById('btnCollapseChat').onclick = () => {
      sound.click();
      chatBox.classList.add('chat-collapsed');
    };

    const chatInput = document.getElementById('chatInput');
    const sendChat = () => {
      const txt = chatInput.value.trim();
      if (!txt) return;
      chatInput.value = '';
      const ok = this.net.sendChat(txt);
      if (!ok) {
        this.appendChatMessage(this.getPlayerName(), txt, true);
      }
    };
    document.getElementById('btnSendChat').onclick = sendChat;
    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.stopPropagation();
        sendChat();
      }
    });

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (!this.inGame) return;
      if (e.key === 'Escape') {
        const propModal = document.getElementById('propModalBackdrop');
        const hintModal = document.getElementById('hintModalBackdrop');
        if (!propModal.classList.contains('hidden')) {
          this.closePropModal();
        } else if (!hintModal.classList.contains('hidden')) {
          hintModal.classList.add('hidden');
          this.room3d.modalOpen = false;
          this.syncTouchLayerVisibility();
        } else if (this.inPC) {
          this.hideDesktopOverlay();
        }
      } else if (e.key === 'Tab') {
        const tag = document.activeElement ? document.activeElement.tagName : '';
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          sound.click();
          document.getElementById('evidenceDrawer').classList.toggle('open');
        }
      }
    });

    document.getElementById('btnPlayAgain').onclick = () => {
      window.location.href = window.location.pathname;
    };
  }

  bindHackerAttackControls() {
    const inp = document.getElementById('haCodeInput');
    const tryDefend = () => {
      const atk = this.localSharedState.activeAttack;
      if (!atk) return;
      if (inp.value.trim() === String(atk.code)) {
        sound.unlock();
        inp.value = '';
        const sent = this.net.sendSyncEvent('defend_attack', { code: atk.code });
        if (!sent) {
          this.applyLocalAction('defend_attack', { code: atk.code });
        }
      } else {
        sound.error();
        inp.value = '';
        this.pushToast('❌ 反制校验码错误，请核对红色弹窗上的 4 位数字！', 'rose');
      }
    };

    document.getElementById('btnDefendAttack').onclick = tryDefend;
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') tryDefend();
    });

    document.querySelectorAll('#haTouchPad [data-hakey]').forEach((btn) => {
      btn.onclick = () => {
        sound.click();
        const k = btn.dataset.hakey;
        if (k === 'CLR') inp.value = '';
        else if (k === 'DEL') inp.value = inp.value.slice(0, -1);
        else if (inp.value.length < 4) {
          inp.value += k;
          if (inp.value.length === 4) tryDefend();
        }
      };
    });
  }

  syncHackerAttackUI() {
    const banner = document.getElementById('hackerAttackBanner');
    const atk = this.localSharedState.activeAttack;
    if (!atk) {
      banner.classList.add('hidden');
      this.room3d.setBlackoutMode(false);
      return;
    }

    banner.classList.remove('hidden');
    this.room3d.setBlackoutMode(atk.kind === 'blackout');

    const titleMap = {
      blackout: '⚡ 远程拉闸：书房主电源遭「消名」切断（红光警戒）！',
      firewall_breach: '📡 逆向冲撞：「消名」正企图撕毁路由器出站防火墙！',
      lockdown: '🔥 内存洪泛：「消名」向终端注入高频干扰脉冲！'
    };
    document.getElementById('haAttackTitle').textContent = titleMap[atk.kind] || '☣️ 消名实时赛博入侵反扑！';
    document.getElementById('haTargetCode').textContent = atk.code;
  }

  maybeTriggerLiveAttack(elapsedSec) {
    if (!this.caseInst.modeConfig.liveAttacks) return;
    if (this.localSharedState.caseSolved) return;
    if (this.localSharedState.wiperKilled && this.localSharedState.vulnPatched) return;

    // Only Slot 1 (host / solo) schedules attacks so co-op never double-triggers
    if ((this.net.slot || 1) !== 1) return;

    const atk = this.localSharedState.activeAttack;
    if (atk) {
      const nowServer = Date.now() + (this.net.serverTimeOffset || 0);
      if (nowServer >= atk.expiresAt) {
        sound.glitchWarn();
        const sent = this.net.sendSyncEvent('expire_attack');
        if (!sent) this.applyLocalAction('expire_attack');
      }
      return;
    }

    if (elapsedSec >= this.nextAttackElapsedSec) {
      this.nextAttackElapsedSec = elapsedSec + (this.gameMode === 'master' ? 68 : 82);
      const kinds = ['blackout', 'lockdown', 'firewall_breach'];
      const kind = kinds[(this.localSharedState.attacksDefended + Math.floor(elapsedSec)) % kinds.length];
      const code = String(Math.floor(1000 + Math.random() * 8999));
      const newAtk = {
        kind,
        code,
        expiresAt: Date.now() + (this.net.serverTimeOffset || 0) + 28000
      };
      sound.glitchWarn();
      const sent = this.net.sendSyncEvent('trigger_attack', { attack: newAtk });
      if (!sent) this.applyLocalAction('trigger_attack', { attack: newAtk });
    }
  }

  bindVirtualTouchControls() {
    const vkeyButtons = Array.from(document.querySelectorAll('[data-vkey]'));

    const setBtnVisual = (code, active) => {
      vkeyButtons.forEach((b) => {
        if (b.dataset.vkey === code) {
          b.classList.toggle('pressed', active);
        }
      });
    };

    const refreshTouchKeys = () => {
      const heldCodes = new Set(this.activeTouchKeyMap.values());
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].forEach((code) => {
        const active = heldCodes.has(code);
        this.room3d.setVirtualKey(code, active);
        setBtnVisual(code, active);
      });
    };

    const handlePadTouch = (e) => {
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      sound.init();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const el = document.elementFromPoint(t.clientX, t.clientY);
        const keyBtn = el ? el.closest('[data-vkey]') : null;
        if (keyBtn && keyBtn.dataset.vkey) {
          this.activeTouchKeyMap.set(t.identifier, keyBtn.dataset.vkey);
        } else {
          this.activeTouchKeyMap.delete(t.identifier);
        }
      }
      refreshTouchKeys();
    };

    const handlePadTouchEnd = (e) => {
      e.stopPropagation();
      for (let i = 0; i < e.changedTouches.length; i++) {
        this.activeTouchKeyMap.delete(e.changedTouches[i].identifier);
      }
      refreshTouchKeys();
    };

    ['touchMovePad', 'touchLookPad'].forEach((padId) => {
      const pad = document.getElementById(padId);
      if (!pad) return;
      pad.addEventListener('touchstart', handlePadTouch, { passive: false });
      pad.addEventListener('touchmove', handlePadTouch, { passive: false });
      pad.addEventListener('touchend', handlePadTouchEnd, { passive: true });
      pad.addEventListener('touchcancel', handlePadTouchEnd, { passive: true });
    });

    vkeyButtons.forEach((btn) => {
      const code = btn.dataset.vkey;
      const pressMouse = (e) => {
        e.stopPropagation();
        e.preventDefault();
        sound.init();
        this.activeTouchKeyMap.set('mouse', code);
        refreshTouchKeys();
      };
      const releaseMouse = () => {
        if (this.activeTouchKeyMap.get('mouse') === code) {
          this.activeTouchKeyMap.delete('mouse');
          refreshTouchKeys();
        }
      };
      btn.addEventListener('mousedown', pressMouse);
      btn.addEventListener('mouseleave', releaseMouse);
      btn.addEventListener('mouseup', releaseMouse);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    window.addEventListener('mouseup', () => {
      if (this.activeTouchKeyMap.has('mouse')) {
        this.activeTouchKeyMap.delete('mouse');
        refreshTouchKeys();
      }
    });

    const sprintBtn = document.getElementById('btnTouchSprint');
    if (sprintBtn) {
      sprintBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sound.init();
        const fast = this.room3d.toggleSprint();
        sprintBtn.classList.toggle('pressed', fast);
        const lbl = document.getElementById('sprintKeyLbl');
        if (lbl) lbl.textContent = fast ? '快走' : '常速';
      });
    }

    document.getElementById('btnTouchInteract').addEventListener('click', (e) => {
      e.stopPropagation();
      sound.init();
      const ok = this.room3d.triggerPrimaryAction();
      if (!ok) {
        sound.click();
        this.pushToast('💡 请用左下方向键靠近发光物证后再点「调查」（或点右下「💻电脑」）', 'cyan');
      }
    });

    const openPcBtn = document.getElementById('btnTouchOpenPC');
    if (openPcBtn) {
      openPcBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        sound.init();
        this.room3d.enterPCView();
      });
    }

    document.getElementById('btnTouchFlashlight').addEventListener('click', (e) => {
      e.stopPropagation();
      sound.init();
      const on = this.room3d.toggleFlashlight();
      e.currentTarget.classList.toggle('active', on);
    });

    document.getElementById('btnTouchPing').addEventListener('click', (e) => {
      e.stopPropagation();
      sound.init();
      this.room3d.sendAimPing();
    });

    document.getElementById('btnTouchChatToggle').addEventListener('click', (e) => {
      e.stopPropagation();
      sound.click();
      const chatBox = document.getElementById('hudChatBox');
      chatBox.classList.toggle('chat-collapsed');
      e.currentTarget.classList.remove('has-unread');
    });
  }

  setTouchUIVisible(enabled) {
    this.touchUIEnabled = Boolean(enabled);
    const btn = document.getElementById('btnToggleTouchUI');
    if (btn) {
      btn.textContent = this.touchUIEnabled ? '🎮 触控键:开' : '🎮 触控键:关';
      btn.classList.toggle('touch-on', this.touchUIEnabled);
    }
    const chatBox = document.getElementById('hudChatBox');
    if (chatBox) {
      chatBox.classList.toggle('chat-collapsed', this.touchUIEnabled);
    }
    const tip = document.getElementById('hudControlMode');
    if (tip) {
      tip.textContent = this.touchUIEnabled
        ? '📱 左下方向键走动 · 右下视角键(或滑屏)转头 · 点 [🔍调查] 勘查 11 处房间物证或进 [💻电脑]'
        : '🖱️ 按住左键拖拽转视角 · WASD 移动 · 点击发光线索或按 [E] 调查';
    }
    this.syncTouchLayerVisibility();
  }

  syncTouchLayerVisibility() {
    const layer = document.getElementById('touchControlsLayer');
    if (!layer) return;
    const shouldShow = this.inGame && this.touchUIEnabled && !this.inPC && !this.room3d.modalOpen;
    layer.classList.toggle('hidden', !shouldShow);
    if (!shouldShow) {
      this.activeTouchKeyMap.clear();
      this.room3d.clearAllVirtualKeys();
      document.querySelectorAll('[data-vkey].pressed').forEach((b) => b.classList.remove('pressed'));
    }
  }

  async loadLobbyStatus() {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      if (!data.ok) return;

      const lbEl = document.getElementById('lobbyLeaderboard');
      if (lbEl && data.leaderboard) {
        lbEl.innerHTML = data.leaderboard.map((row, idx) => {
          const mm = String(Math.floor(row.timeSec / 60)).padStart(2, '0');
          const ss = String(row.timeSec % 60).padStart(2, '0');
          return `
            <div class="lb-row">
              <span class="lb-idx">#${idx + 1}</span>
              <span class="lb-team">${this.escapeHtml(row.team)} <small>(${this.escapeHtml(row.mode)})</small></span>
              <span class="lb-time">${mm}:${ss}</span>
              <span class="lb-rank rank-${row.rank.replace('+', 'p')}">${row.rank}</span>
            </div>
          `;
        }).join('');
      }

      const openEl = document.getElementById('openRoomsList');
      if (openEl) {
        if (!data.openRooms || data.openRooms.length === 0) {
          openEl.innerHTML = '<div class="empty-rooms">暂无等待中的公开房间 — 选择上方任一模式点击【创建双人联机房】即可！</div>';
        } else {
          openEl.innerHTML = data.openRooms.map((r) => `
            <div class="open-room-item">
              <span><strong>${r.code}</strong> [${this.escapeHtml(r.modeName || '深度探案')}] · 房主：${this.escapeHtml(r.hostName)}</span>
              <button class="mini-join-btn" data-join="${r.code}">加入</button>
            </div>
          `).join('');
          openEl.querySelectorAll('[data-join]').forEach((b) => {
            b.onclick = () => {
              document.getElementById('roomCodeInput').value = b.dataset.join;
              document.getElementById('btnJoinCoop').click();
            };
          });
        }
      }
    } catch {
      // Ignore network status errors in offline fallback
    }
  }

  checkAutoJoinFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    const isPartner = params.get('partner') === '1';
    if (room && room.length === 4) {
      document.getElementById('roomCodeInput').value = room.toUpperCase();
      if (isPartner) {
        document.getElementById('playerNameInput').value = '搭档 Jiba-B';
        setTimeout(() => {
          this.net.joinRoom(room.toUpperCase(), '搭档 Jiba-B');
        }, 250);
      }
    }
  }

  showLobbyError(msg) {
    sound.error();
    const el = document.getElementById('lobbyErrorMsg');
    if (el) {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  handleRoomJoined(msg) {
    document.getElementById('lobbyOverlay').classList.add('hidden');
    document.getElementById('gameHUD').classList.remove('hidden');

    this.inGame = true;
    this.room3d.enabled = true;
    this.room3d.setSpawnSlot(msg.slot || 1);

    this.applyCaseInstance(msg.seed || 100000, msg.gameMode || this.selectedMode);
    this.nextAttackElapsedSec = this.gameMode === 'master' ? 50 : 65;

    if (window.innerWidth <= 680 || window.innerHeight <= 500) {
      const tracker = document.getElementById('hudQuestTracker');
      const ico = document.getElementById('questFoldIco');
      if (tracker) tracker.classList.add('hidden');
      if (ico) ico.textContent = '▸';
    }

    this.setTouchUIVisible(this.touchUIEnabled);

    document.getElementById('hudRoomCode').textContent = msg.code || 'LOCAL';
    this.updatePartnerPresence(msg.players || []);

    if (msg.sharedState) {
      this.localSharedState = {
        ...this.makeBlankSharedState(),
        ...msg.sharedState
      };
      this.desktop.updateSharedState(this.localSharedState);
    }

    this.syncHackerAttackUI();
    this.renderClueBoard();
    this.updateObjectiveProgress();
    this.startSpeedrunClock();

    this.pushToast(
      `🕵️ 已进入【${this.caseInst.modeConfig.name}】！${this.caseInst.modeConfig.shortDesc}`,
      'cyan'
    );
  }

  updatePartnerPresence(players) {
    const others = (players || []).filter((p) => p.id !== this.net.selfId);
    const badge = document.getElementById('hudPartnerStatus');
    if (others.length > 0) {
      this.partnerInfo = others[0];
      badge.textContent = `🟢 双人联机中：搭档「${this.partnerInfo.name}」在线`;
      badge.className = 'partner-pill online';
      if (this.partnerInfo.pose) {
        this.room3d.setPartnerState(true, this.partnerInfo.name, this.partnerInfo.pose);
      }
    } else {
      this.partnerInfo = null;
      badge.textContent = '👤 当前 1/2 探员（可随时复制房号邀请第2人）';
      badge.className = 'partner-pill waiting';
      this.room3d.setPartnerState(false);
    }
  }

  startSpeedrunClock() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    const tick = () => {
      if (this.localSharedState.caseSolved) return;
      const rawElapsed = this.net.getElapsedSeconds();
      const penalty = this.localSharedState.penaltySec || 0;
      const effectiveElapsed = rawElapsed + penalty;
      const limitSec = this.caseInst.modeConfig.timeLimitSec;
      const remain = Math.max(0, limitSec - effectiveElapsed);

      const remMin = String(Math.floor(remain / 60)).padStart(2, '0');
      const remSec = String(remain % 60).padStart(2, '0');
      const elMin = String(Math.floor(rawElapsed / 60)).padStart(2, '0');
      const elSec = String(rawElapsed % 60).padStart(2, '0');

      const cdEl = document.getElementById('hudCountdown');
      const spEl = document.getElementById('hudElapsed');
      if (cdEl) {
        cdEl.textContent = `${remMin}:${remSec}`;
        cdEl.classList.toggle('urgent', remain <= 300);
      }
      if (spEl) {
        spEl.textContent = penalty > 0
          ? `用时 ${elMin}:${elSec} (罚+${penalty}s)`
          : `已用时 ${elMin}:${elSec}`;
      }

      this.room3d.updateMonitorCanvas(`${remMin}:${remSec}`, false);

      // Update active hacker counter-attack countdown
      if (this.localSharedState.activeAttack) {
        const nowServer = Date.now() + (this.net.serverTimeOffset || 0);
        const atkLeft = Math.max(0, Math.ceil((this.localSharedState.activeAttack.expiresAt - nowServer) / 1000));
        const haRemEl = document.getElementById('haRemainSec');
        if (haRemEl) haRemEl.textContent = `${atkLeft}s`;
      }

      this.maybeTriggerLiveAttack(rawElapsed);

      if (remain === 600 && !this.warnedMilestones.has(600)) {
        this.warnedMilestones.add(600);
        sound.glitchWarn();
        this.pushToast('🚨 警告：距离木马全盘覆写仅剩最后 10 分钟！', 'rose');
      }
    };
    tick();
    this.timerInterval = setInterval(tick, 1000);
  }

  updateCrosshairPrompt(propId, label) {
    const promptEl = document.getElementById('interactPrompt');
    const crossEl = document.getElementById('crosshairDot');
    const touchBtn = document.getElementById('btnTouchInteract');
    const touchLbl = document.getElementById('touchInteractLabel');

    if (propId && label) {
      promptEl.textContent = this.touchUIEnabled ? `${label}  [轻点调查]` : `${label}  [点击 或 按 E]`;
      promptEl.classList.remove('hidden');
      crossEl.classList.add('active');
      if (touchBtn && touchLbl) {
        touchBtn.classList.add('ready-pulse');
        touchLbl.textContent = propId === 'pc_desk' ? '进入电脑' : '查看物证';
      }
    } else {
      promptEl.classList.add('hidden');
      crossEl.classList.remove('active');
      if (touchBtn && touchLbl) {
        touchBtn.classList.remove('ready-pulse');
        touchLbl.textContent = '调查附近';
      }
    }
  }

  openPropModal(propId) {
    const data = this.caseInst.roomClues[propId];
    if (!data) return;

    this.room3d.modalOpen = true;
    this.syncTouchLayerVisibility();
    const modal = document.getElementById('propModalBackdrop');
    const bodyEl = document.getElementById('propModalBody');
    const syncBtn = document.getElementById('btnSavePropClue');

    document.getElementById('propModalTitle').textContent = data.title;

    // Special Interactive 3D Safe Drawer Lock (`desk_safe`)
    if (data.isInteractiveSafe && !this.localSharedState.drawerUnlocked) {
      syncBtn.classList.add('hidden');
      bodyEl.innerHTML = `
        <div class="prop-card badge-style">
          <div class="prop-tag">物证 #E-08 · 书桌下三位密码铁皮抽屉（已上锁）</div>
          <h3>🔐 请输入 3 位数字机械密码打开抽屉</h3>
          <p>💡 线索提示：去房间白板左下角翻看<strong>【碎纸机残纸桶】</strong>拼合出的 3 位紧急冻结分机号！</p>
          <div class="lock-form">
            <input type="text" maxlength="3" inputmode="numeric" id="safeDrawerInput" class="pin-input" placeholder="•••" />
            <button type="button" class="os-primary-btn" id="btnUnlockSafeDrawer">拧开抽屉锁</button>
          </div>
          <div class="touch-numpad compact-pad" id="safeDrawerPad">
            ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '⌫'].map((k) => `
              <button type="button" class="pin-pad-key" data-skey="${k}">${k}</button>
            `).join('')}
          </div>
          <div class="lock-error" id="safeDrawerErr"></div>
        </div>
      `;

      const sInp = bodyEl.querySelector('#safeDrawerInput');
      const sErr = bodyEl.querySelector('#safeDrawerErr');
      const trySafe = () => {
        if (sInp.value.trim() === data.safeCode) {
          sound.unlock();
          this.localSharedState.drawerUnlocked = true;
          this.desktop.updateSharedState(this.localSharedState);
          const sent = this.net.sendSyncEvent('unlock_drawer');
          if (!sent) this.applyLocalAction('unlock_drawer');
          const cluePayload = {
            id: data.id,
            title: '铁皮抽屉口令卡（已开锁）',
            detail: data.clueSummary,
            category: data.category
          };
          const cSent = this.net.sendSyncEvent('add_clue', { clue: cluePayload });
          if (!cSent) this.applyLocalAction('add_clue', { clue: cluePayload });
          this.openPropModal(propId); // Immediately jump to unlocked contents!
        } else {
          sErr.textContent = '❌ 3 位密码不对！请去白板下方翻看【碎纸机残纸桶】拼合纸条。';
          this.handleMistakePenalty('铁皮密码抽屉密码错误');
        }
      };

      bodyEl.querySelector('#btnUnlockSafeDrawer').onclick = trySafe;
      sInp.onkeydown = (e) => { if (e.key === 'Enter') trySafe(); };
      bodyEl.querySelectorAll('#safeDrawerPad [data-skey]').forEach((b) => {
        b.onclick = () => {
          sound.click();
          const k = b.dataset.skey;
          if (k === '清空') sInp.value = '';
          else if (k === '⌫') sInp.value = sInp.value.slice(0, -1);
          else if (sInp.value.length < 3) {
            sInp.value += k;
            if (sInp.value.length === 3) trySafe();
          }
        };
      });

      modal.classList.remove('hidden');
      return;
    }

    syncBtn.classList.remove('hidden');
    bodyEl.innerHTML = data.isInteractiveSafe ? data.unlockedHtml : data.body;

    syncBtn.onclick = () => {
      sound.clueFound();
      const cluePayload = {
        id: data.id,
        title: data.title,
        detail: data.clueSummary,
        category: data.category || '3D房间物证'
      };
      const sent = this.net.sendSyncEvent('add_clue', { clue: cluePayload });
      if (!sent) {
        this.applyLocalAction('add_clue', { clue: cluePayload });
      }
      this.closePropModal();
    };

    modal.classList.remove('hidden');
  }

  closePropModal() {
    sound.click();
    document.getElementById('propModalBackdrop').classList.add('hidden');
    this.room3d.modalOpen = false;
    this.syncTouchLayerVisibility();
  }

  showDesktopOverlay() {
    this.inPC = true;
    this.syncTouchLayerVisibility();
    this.currentActiveApp = this.desktop.getAppLabel(this.desktop.activeApp);
    document.getElementById('desktopOverlay').classList.remove('hidden');
    document.getElementById('btnQuickEnterPC').textContent = '🚶 返回3D房间';
    document.getElementById('interactPrompt').classList.add('hidden');
  }

  hideDesktopOverlay() {
    this.inPC = false;
    this.room3d.exitPCView();
    this.syncTouchLayerVisibility();
    document.getElementById('desktopOverlay').classList.add('hidden');
    document.getElementById('btnQuickEnterPC').textContent = '💻 坐到小华电脑前';
  }

  applyLocalAction(action, extra = {}) {
    const st = this.localSharedState;
    if (action === 'unlock_drawer') st.drawerUnlocked = true;
    if (action === 'unlock_mailbox') st.mailboxUnlocked = true;
    if (action === 'unlock_archive') st.archiveUnlocked = true;
    if (action === 'restore_trash') st.trashRestored = true;
    if (action === 'restore_trash_reg') st.trashRegRestored = true;
    if (action === 'restore_trash_router') st.trashRouterRestored = true;
    if (action === 'scan_sandbox') st.sandboxScanned = true;
    if (action === 'router_login') st.routerLoggedIn = true;
    if (action === 'block_firewall') st.firewallBlocked = true;
    if (action === 'audit_code_diff') st.codeDiffAudited = true;
    if (action === 'clean_registry') st.registryCleaned = true;
    if (action === 'crack_darknet') st.darknetCracked = true;
    if (action === 'unlock_vault') st.vaultUnlocked = true;
    if (action === 'kill_wiper') st.wiperKilled = true;
    if (action === 'patch_vuln') st.vulnPatched = true;
    if (action === 'traceroute_done') st.tracerouteDone = true;

    if (action === 'add_penalty') {
      const sec = Number(extra.seconds) || 30;
      st.penaltySec = (st.penaltySec || 0) + sec;
      this.pushToast(`⚠️ 操作失误（${extra.reason || '校验失败'}）：罚扣 -${sec} 秒！`, 'rose');
    }
    if (action === 'trigger_attack' && extra.attack) {
      st.activeAttack = extra.attack;
      this.pushToast('🚨 警报：黑客「消名」发动了实时赛博反扑！快输入反制校验码！', 'rose');
    }
    if (action === 'defend_attack') {
      st.activeAttack = null;
      st.attacksDefended = (st.attacksDefended || 0) + 1;
      this.pushToast('🛡️ 成功击退「消名」的实时反扑！电源与系统恢复正常！', 'cyan');
    }
    if (action === 'expire_attack') {
      if (st.activeAttack && st.activeAttack.kind === 'firewall_breach') {
        st.firewallBlocked = false;
      }
      st.activeAttack = null;
      st.penaltySec = (st.penaltySec || 0) + 90;
      this.pushToast('💥 未能及时拦截「消名」反扑！遭受 90 秒罚时！', 'rose');
    }

    if (action === 'add_clue' && extra.clue) {
      if (!st.clues.some((c) => c.id === extra.clue.id)) {
        st.clues.push({ ...extra.clue, finder: this.getPlayerName() });
        this.pushToast(`📌 已记入线索板：「${extra.clue.title}」`, 'cyan');
      }
    }
    if ((action === 'star_email' || action === 'toggle_star_email') && extra.emailId) {
      const idx = st.starredEmails.indexOf(extra.emailId);
      if (idx === -1) st.starredEmails.push(extra.emailId);
      else st.starredEmails.splice(idx, 1);
    }
    if (action === 'update_deduction' && extra.draft) {
      st.deductionDraft = { ...st.deductionDraft, ...extra.draft };
    }

    this.desktop.updateSharedState(st);
    this.syncHackerAttackUI();
    this.renderClueBoard();
    this.updateObjectiveProgress();
  }

  renderClueBoard() {
    const clues = this.localSharedState.clues || [];
    document.getElementById('clueCountBadge').textContent = clues.length;
    const listEl = document.getElementById('evidenceList');
    if (clues.length === 0) {
      listEl.innerHTML = `<div class="empty-clues">暂未收录物证。<br>在 3D 房间调查 11 处发光物证，或在电脑各取证工具中同步线索，双人将实时共享！</div>`;
      return;
    }
    listEl.innerHTML = clues.slice().reverse().map((c) => `
      <div class="clue-card">
        <div class="clue-card-top">
          <span class="clue-cat">${this.escapeHtml(c.category)}</span>
          <span class="clue-finder">🕵️ ${this.escapeHtml(c.finder || 'Jiba')}</span>
        </div>
        <h4>${this.escapeHtml(c.title)}</h4>
        <p>${this.escapeHtml(c.detail)}</p>
      </div>
    `).join('');
  }

  updateObjectiveProgress() {
    const st = this.localSharedState;
    const steps = [
      { done: st.mailboxUnlocked, text: '1. 勘查房间物证，解锁【华信邮箱】' },
      { done: st.drawerUnlocked, text: '2. 拼碎纸机分机号，开【桌下密码抽屉】' },
      { done: st.sandboxScanned, text: '3. 查收件箱钓鱼邮件并执行【沙盒解包】' },
      { done: st.trashRestored && st.archiveUnlocked, text: '4. 修回收站残片，解开【加密归档箱】' },
      { done: st.firewallBlocked && st.codeDiffAudited, text: '5. 【内网浏览器】封堵网关并审计源码' },
      { done: st.darknetCracked && st.vaultUnlocked, text: '6. 【解码台】破凯撒密文开 .vault 证据箱' },
      { done: st.registryCleaned, text: '7. 【注册表与启动项】清剿 2 处木马钩子' },
      { done: st.wiperKilled && st.vulnPatched, text: '8. 【安全终端】粉碎木马并热修补漏洞' }
    ];
    if (this.caseInst.modeConfig.requireTraceroute) {
      steps.push({ done: st.tracerouteDone, text: '9. ⚡ 大师必做：终端暗网反向溯源消名' });
      steps.push({ done: st.caseSolved, text: '10. 【结案系统】提交 7 项终极真相' });
    } else {
      steps.push({ done: st.caseSolved, text: '9. 【结案系统】提交 7 项终极真相' });
    }

    const bar = document.getElementById('hudQuestTracker');
    if (bar) {
      bar.innerHTML = steps.map((s) => `
        <div class="quest-line ${s.done ? 'done' : ''}">
          <span>${s.done ? '✅' : '▫️'}</span>
          <span>${s.text}</span>
        </div>
      `).join('');
    }
  }

  showSmartHint() {
    this.room3d.modalOpen = true;
    this.syncTouchLayerVisibility();

    if (!this.caseInst.modeConfig.allowHints) {
      document.getElementById('hintStageTitle').textContent = '🔒 绝命高压大师模式 · 提示已锁定';
      document.getElementById('hintStageBody').textContent =
        '当前处于【⚡ 绝命高压大师模式】，系统免费提示已禁用！请仔细结合 3D 房间的 11 处物证、邮箱 6 大分区的往来信件与密码解码工作台独立侦破全案！';
      document.getElementById('hintModalBackdrop').classList.remove('hidden');
      return;
    }

    const st = this.localSharedState;
    const hints = this.caseInst.progressiveHints;
    const matched = hints.find((h) => h.check(st)) || hints[hints.length - 1];
    document.getElementById('hintStageTitle').textContent = matched.title;
    document.getElementById('hintStageBody').textContent = matched.hint;
    document.getElementById('hintModalBackdrop').classList.remove('hidden');
  }

  appendChatMessage(sender, text, isSelf) {
    const box = document.getElementById('chatMessages');
    if (!box) return;
    const div = document.createElement('div');
    div.className = 'chat-msg ' + (isSelf ? 'self' : 'partner');
    div.innerHTML = `<strong>${this.escapeHtml(sender)}：</strong>${this.escapeHtml(text)}`;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;

    const chatBox = document.getElementById('hudChatBox');
    if (!isSelf && chatBox && chatBox.classList.contains('chat-collapsed')) {
      const chatBtn = document.getElementById('btnTouchChatToggle');
      if (chatBtn) chatBtn.classList.add('has-unread');
      this.pushToast(`💬 ${sender}：${text.slice(0, 36)}`, 'amber');
    }
  }

  pushToast(text, theme = 'cyan') {
    const wrap = document.getElementById('toastContainer');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = `game-toast toast-${theme}`;
    el.textContent = text;
    wrap.appendChild(el);
    setTimeout(() => {
      el.classList.add('fade-out');
      setTimeout(() => el.remove(), 400);
    }, 5200);
  }

  showVictoryScreen(elapsedSec) {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.room3d.setBlackoutMode(false);
    document.getElementById('hackerAttackBanner').classList.add('hidden');
    this.room3d.updateMonitorCanvas('SECURED', true);
    sound.victory();

    const p = this.caseInst.params;
    const limitSec = this.caseInst.modeConfig.timeLimitSec;
    const trueEnding = Boolean(this.localSharedState.tracerouteDone);

    const mm = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const ss = String(elapsedSec % 60).padStart(2, '0');
    let rank = 'B · 见习探员';
    if (elapsedSec <= Math.floor(limitSec * 0.55)) rank = trueEnding ? 'SSS · 传奇缉凶神探 Jiba' : 'S+ · 传奇神探 Jiba';
    else if (elapsedSec <= Math.floor(limitSec * 0.8)) rank = 'S · 王牌网络侦探';
    else if (elapsedSec <= limitSec) rank = 'A · 时限内完美结案';

    document.getElementById('vicBadgeTxt').textContent = trueEnding
      ? `TRUE SECRET ENDING // ${this.caseInst.modeConfig.name} · 消名本尊落网！`
      : `CASE CLOSED // ${this.caseInst.modeConfig.name} · 完美结案`;
    document.getElementById('vicMainTitle').textContent = trueEnding
      ? '🏆 传奇真结局：千里缉凶 · 消名落网！'
      : '🎉 真相大白 · 完美破案！';

    document.getElementById('vicTime').textContent = `${mm}分${ss}秒`;
    document.getElementById('vicRank').textContent = rank;
    document.getElementById('vicTargetTag').textContent =
      elapsedSec <= limitSec
        ? `🏆 恭喜在【${this.caseInst.modeConfig.name}】时限内完成全部十幕技术取证与真相闭环！`
        : `✅ 案件水落石出！（可再次挑战冲击时限内更高评级或尝试其他新模式！）`;
    document.getElementById('vicClueCount').textContent = `${(this.localSharedState.clues || []).length} 项核心证据`;

    document.getElementById('vicStoryBody').innerHTML = `
      <h4>📜 结案卷宗摘要（模式：${this.escapeHtml(this.caseInst.modeConfig.name)}）</h4>
      <p>
        在侦探 <strong>Jiba</strong> 的十幕全链路勘查下，警方查明黑客<strong>「消名」</strong>通过伪造域名钓鱼脚本 <code>SyncPatch_241.hta</code> 利用本机 <code>FileSyncd (端口 ${p.vulnPort})</code> 的 <strong>${p.vulnCve}</strong> 漏洞植入木马 <code>PID ${p.wiperPid}</code> 及双自启钩子，并连接主控 <code>${p.c2Ip}</code> 与隧道 <code>${p.dnsTunnel}</code>。
      </p>
      <p>
        企图掩盖供应链远控后门罪行、支付 12.5 BTC 雇凶灭迹的幕后内鬼——<strong>NovaSec ${this.escapeHtml(p.culprit.title)}${this.escapeHtml(p.culprit.name)}</strong>已被依法逮捕；林小华亦从城南7号安全屋平安归来！
      </p>
      ${trueEnding ? `
        <p style="color:#34d399;font-weight:700;margin-top:8px;">
          🌟【隐藏真结局达成】：凭借终端暗网多跳时序剥离，网警突击队直扑北郊废弃冷链园 B-17 机房，将潜逃多年的幽灵黑客「消名」本尊人赃并获！
        </p>
      ` : `
        <p style="color:#fbbf24;font-size:0.86rem;margin-top:8px;">
          💡 彩蛋提示：若在结案前于终端执行 <code>traceroute --deanonymize ${p.c2Ip}</code>（或挑战【⚡ 绝命高压大师模式】），还可解锁抓捕「消名」本尊的隐藏真结局！
        </p>
      `}
    `;

    document.getElementById('victoryOverlay').classList.remove('hidden');
  }

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new DetectiveGameApp();
});
