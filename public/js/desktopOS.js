import { buildCaseInstance } from './caseData.js?v=8';
import { sound } from './audio.js?v=8';

export class XiaohuaDesktopOS {
  constructor(rootEl, callbacks = {}) {
    this.root = rootEl;
    this.cb = callbacks;
    this.caseInst = buildCaseInstance(100000, 'story');

    this.activeApp = '';
    this.currentMailFolder = 'inbox';
    this.selectedEmailId = 'em_01';
    this.showRawHeader = false;
    this.mobileMailReading = false;

    // Intranet Browser internal state
    this.browserTab = 'gateway'; // 'gateway' | 'code' | 'darknet'
    this.fwBlockedC2 = false;
    this.fwBlockedDns = false;
    this.codeMarkedVuln = false;
    this.codeMarkedBackdoor = false;

    // CipherLab internal state
    this.hexInput = '';
    this.hexOutput = '';
    this.caesarInput = '';
    this.caesarShift = -3;
    this.b64Input = '';
    this.b64Output = '';

    // RegForensics internal selection
    this.selectedRegIds = new Set();

    this.isTouchPrimary = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    this.terminalLogs = [
      'XiaohuaOS Forensic Shell v4.5.0 [侦探 Jiba 十幕深度取证终端]',
      '提示：输入 help 查看所有支持命令，或直接点按下方【触控快捷指令芯片】。',
      '--------------------------------------------------------------------'
    ];
    this.lastCursorSent = 0;

    this.sharedState = {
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
      caseSolved: false,
      clues: [],
      starredEmails: [],
      deductionDraft: { q1: '', q2: '', q3: '', q4: '', q5: '', q6: '', q7: '' }
    };

    this.renderShell();
    this.bindDesktopEvents();
  }

  setCaseInstance(caseInst) {
    this.caseInst = caseInst;
    this.fwBlockedC2 = Boolean(this.sharedState.firewallBlocked);
    this.fwBlockedDns = Boolean(this.sharedState.firewallBlocked);
    this.codeMarkedVuln = Boolean(this.sharedState.codeDiffAudited);
    this.codeMarkedBackdoor = Boolean(this.sharedState.codeDiffAudited);
    this.selectedRegIds.clear();
    this.hexInput = '';
    this.hexOutput = '';
    this.caesarInput = '';
    this.b64Input = '';
    this.b64Output = '';
    this.terminalLogs = [
      `XiaohuaOS Forensic Shell v4.5.0 [${caseInst.modeConfig.name}]`,
      '提示：输入 help 查看所有支持命令，或直接点按下方【触控快捷指令芯片】。',
      '--------------------------------------------------------------------'
    ];
    this.refreshBadges();
    if (this.activeApp) {
      this.renderAppContent(this.activeApp, false);
    }
  }

  triggerMistake(reason) {
    sound.error();
    if (this.cb.onMistake) {
      this.cb.onMistake(reason);
    }
  }

  updateSharedState(newState) {
    this.sharedState = {
      ...this.sharedState,
      ...newState,
      deductionDraft: {
        ...this.sharedState.deductionDraft,
        ...(newState.deductionDraft || {})
      }
    };
    if (this.sharedState.firewallBlocked) {
      this.fwBlockedC2 = true;
      this.fwBlockedDns = true;
    }
    if (this.sharedState.codeDiffAudited) {
      this.codeMarkedVuln = true;
      this.codeMarkedBackdoor = true;
    }
    this.refreshBadges();
    if (this.activeApp) {
      this.renderAppContent(this.activeApp, true);
    }
  }

  renderShell() {
    this.root.innerHTML = `
      <div class="os-wallpaper">
        <div class="os-hacker-watermark">
          <div class="wm-sigil">⊘ XIAO-MING // ERASER</div>
          <div class="wm-sub" id="osWatermarkStatus">警告：全盘擦除木马与注册表守护钩子正在后台运行</div>
        </div>

        <!-- Desktop Icon Grid (11 Full Forensic Apps) -->
        <div class="os-icon-grid">
          <button class="os-icon-btn primary-mail-icon" data-app="mailbox">
            <span class="os-ico">📧</span>
            <span class="os-lbl">华信邮箱 MailBox</span>
            <span class="os-badge" id="badgeMailbox">🔒 PIN锁</span>
          </button>

          <button class="os-icon-btn" data-app="hacker_letter">
            <span class="os-ico">💀</span>
            <span class="os-lbl">给侦探Jiba的战书.txt</span>
          </button>

          <button class="os-icon-btn" data-app="work_diary">
            <span class="os-ico">📄</span>
            <span class="os-lbl">小华的工作日志.txt</span>
          </button>

          <button class="os-icon-btn" data-app="trash">
            <span class="os-ico">🗑️</span>
            <span class="os-lbl">回收站 (3残片)</span>
            <span class="os-badge warn" id="badgeTrash">待修复</span>
          </button>

          <button class="os-icon-btn" data-app="browser">
            <span class="os-ico">🌐</span>
            <span class="os-lbl">内网取证浏览器</span>
            <span class="os-badge warn" id="badgeBrowser">网关/审计</span>
          </button>

          <button class="os-icon-btn" data-app="cipherlab">
            <span class="os-ico">🔓</span>
            <span class="os-lbl">密码解码工作台</span>
            <span class="os-badge" id="badgeCipher">Hex/凯撒</span>
          </button>

          <button class="os-icon-btn" data-app="regedit">
            <span class="os-ico">🧬</span>
            <span class="os-lbl">注册表与启动项</span>
            <span class="os-badge danger" id="badgeRegedit">含木马钩子</span>
          </button>

          <button class="os-icon-btn" data-app="vault">
            <span class="os-ico">🔐</span>
            <span class="os-lbl">真相备份_LOCKED.vault</span>
            <span class="os-badge" id="badgeVault">未解密</span>
          </button>

          <button class="os-icon-btn" data-app="sysmon">
            <span class="os-ico">📊</span>
            <span class="os-lbl">系统与端口监控</span>
            <span class="os-badge danger" id="badgeSysmon">高危!</span>
          </button>

          <button class="os-icon-btn" data-app="terminal">
            <span class="os-ico">💻</span>
            <span class="os-lbl">安全取证终端</span>
            <span class="os-badge warn" id="badgeTerminal">待处置</span>
          </button>

          <button class="os-icon-btn solver-icon" data-app="solver">
            <span class="os-ico">🕵️</span>
            <span class="os-lbl">侦探Jiba结案系统</span>
            <span class="os-badge accent" id="badgeSolver">7项真相</span>
          </button>
        </div>

        <!-- Active Application Window -->
        <div class="os-window hidden" id="osMainWindow">
          <div class="os-win-header">
            <div class="os-win-title" id="osWinTitle">应用窗口</div>
            <div class="os-win-actions">
              <button class="os-win-back" id="osWinBackBtn" title="返回电脑桌面图标">⬅ 桌面</button>
              <button class="os-win-close" id="osWinCloseBtn" title="关闭窗口">✕</button>
            </div>
          </div>
          <div class="os-win-body" id="osWinBody"></div>
        </div>

        <!-- Partner Live Co-op Cursor inside Desktop -->
        <div class="os-partner-cursor hidden" id="osPartnerCursor">
          <span class="cursor-arrow">↖</span>
          <span class="cursor-tag" id="osPartnerCursorTag">搭档 Jiba-B</span>
        </div>

        <!-- Bottom Taskbar -->
        <div class="os-taskbar">
          <button class="os-exit-pc-btn" id="osExitPcBtn">
            ⬅ 离开电脑回房间
          </button>
          <div class="os-taskbar-shortcuts">
            <button class="tb-btn" data-app="mailbox">📧 邮箱</button>
            <button class="tb-btn" data-app="browser">🌐 浏览器</button>
            <button class="tb-btn" data-app="cipherlab">🔓 解码台</button>
            <button class="tb-btn" data-app="regedit">🧬 注册表</button>
            <button class="tb-btn" data-app="terminal">💻 终端</button>
            <button class="tb-btn tb-highlight" data-app="solver">🕵️ 结案报告</button>
          </div>
          <div class="os-taskbar-right">
            <span class="net-pill">🔌 WAN已拔除</span>
            <span class="host-pill">192.168.50.14</span>
          </div>
        </div>
      </div>
    `;
    this.refreshBadges();
  }

  bindDesktopEvents() {
    const sendCursor = (clientX, clientY) => {
      const now = performance.now();
      if (now - this.lastCursorSent > 70 && this.cb.onDesktopCursor) {
        this.lastCursorSent = now;
        const rect = this.root.getBoundingClientRect();
        const nx = (clientX - rect.left) / Math.max(1, rect.width);
        const ny = (clientY - rect.top) / Math.max(1, rect.height);
        this.cb.onDesktopCursor(Number(nx.toFixed(3)), Number(ny.toFixed(3)), this.getAppLabel(this.activeApp));
      }
    };

    this.root.addEventListener('mousemove', (e) => sendCursor(e.clientX, e.clientY));
    this.root.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches[0]) {
        sendCursor(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    this.root.querySelectorAll('[data-app]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.click();
        this.openApp(btn.dataset.app);
      });
    });

    this.root.querySelector('#osWinCloseBtn').addEventListener('click', () => {
      sound.click();
      this.closeWindow();
    });

    this.root.querySelector('#osWinBackBtn').addEventListener('click', () => {
      sound.click();
      this.closeWindow();
    });

    this.root.querySelector('#osExitPcBtn').addEventListener('click', () => {
      sound.click();
      if (this.cb.onExitPC) this.cb.onExitPC();
    });
  }

  getAppLabel(app) {
    const map = {
      mailbox: '华信邮箱',
      hacker_letter: '消名战书',
      work_diary: '工作日志',
      trash: '回收站',
      browser: '内网浏览器',
      cipherlab: '解码工作台',
      regedit: '注册表取证',
      vault: '真相保险箱',
      sysmon: '系统监控',
      terminal: '安全终端',
      solver: '结案系统'
    };
    return map[app] || '电脑桌面';
  }

  refreshBadges() {
    const st = this.sharedState;
    const p = this.caseInst.params;

    const setBadge = (id, text, cls) => {
      const el = this.root.querySelector(id);
      if (el) {
        el.textContent = text;
        el.className = 'os-badge ' + (cls || '');
      }
    };

    setBadge(
      '#badgeMailbox',
      st.mailboxUnlocked ? (st.archiveUnlocked ? '全部解锁' : '已开锁') : '🔒 PIN锁',
      st.mailboxUnlocked ? 'ok' : ''
    );

    const allTrash = st.trashRestored && st.trashRegRestored && st.trashRouterRestored;
    setBadge('#badgeTrash', allTrash ? '3/3已修复' : '含残片', allTrash ? 'ok' : 'warn');

    const allBrowser = st.firewallBlocked && st.codeDiffAudited;
    setBadge('#badgeBrowser', allBrowser ? '已封堵/审计' : '网关/审计', allBrowser ? 'ok' : 'warn');

    setBadge('#badgeCipher', st.darknetCracked ? '已破译' : 'Hex/凯撒', st.darknetCracked ? 'ok' : '');
    setBadge('#badgeRegedit', st.registryCleaned ? '已净化' : '含木马钩子', st.registryCleaned ? 'ok' : 'danger');
    setBadge('#badgeVault', st.vaultUnlocked ? '已解密' : '未解密', st.vaultUnlocked ? 'ok' : '');

    const safe = st.wiperKilled && st.vulnPatched && st.firewallBlocked && st.registryCleaned;
    setBadge('#badgeSysmon', safe ? '已全面加固' : '高危!', safe ? 'ok' : 'danger');

    const termDone = st.wiperKilled && st.vulnPatched && (!this.caseInst.modeConfig.requireTraceroute || st.tracerouteDone);
    setBadge('#badgeTerminal', termDone ? '处置完毕' : '待处置', termDone ? 'ok' : 'warn');

    const wm = this.root.querySelector('#osWatermarkStatus');
    if (wm) {
      if (safe) {
        wm.textContent = `✅ 木马、注册表钩子、网关后门与端口 ${p.vulnPort} 漏洞已全部清除！请前往【结案系统】提交 7 项真相`;
        wm.style.color = '#34d399';
      } else {
        wm.textContent = `⚠️ 警告：木马 PID ${p.wiperPid} / 端口 ${p.vulnPort} / 网关隧道尚未彻底闭环清除`;
        wm.style.color = '';
      }
    }
  }

  setPartnerCursor(visible, name, x, y, app) {
    const el = this.root.querySelector('#osPartnerCursor');
    const tag = this.root.querySelector('#osPartnerCursorTag');
    if (!el || !tag) return;
    if (!visible) {
      el.classList.add('hidden');
      return;
    }
    el.classList.remove('hidden');
    el.style.left = `${Math.max(2, Math.min(95, x * 100))}%`;
    el.style.top = `${Math.max(2, Math.min(92, y * 100))}%`;
    tag.textContent = `${name}${app ? ' · ' + app : ''}`;
  }

  openApp(appId) {
    this.activeApp = appId;
    const win = this.root.querySelector('#osMainWindow');
    win.classList.remove('hidden');
    if (this.cb.onAppChange) this.cb.onAppChange(this.getAppLabel(appId));
    this.renderAppContent(appId, false);
  }

  closeWindow() {
    this.activeApp = '';
    this.root.querySelector('#osMainWindow').classList.add('hidden');
    if (this.cb.onAppChange) this.cb.onAppChange('电脑桌面');
  }

  emitClue(id, title, detail, category = '电脑取证') {
    if (this.cb.onSyncEvent) {
      this.cb.onSyncEvent('add_clue', {
        clue: { id, title, detail, category }
      });
    }
  }

  renderAppContent(appId, preserveInput = false) {
    const titleEl = this.root.querySelector('#osWinTitle');
    const bodyEl = this.root.querySelector('#osWinBody');

    if (appId === 'hacker_letter' || appId === 'work_diary') {
      const file = this.caseInst.desktopFiles[appId];
      titleEl.textContent = `${file.icon} 记事本 — ${file.title}`;
      bodyEl.innerHTML = `
        <div class="notepad-view">
          <pre class="notepad-pre">${this.escapeHtml(file.content)}</pre>
          <div class="notepad-bar">
            <button class="os-action-btn" id="btnRecordFileClue">📌 将关键线索同步至双人线索板</button>
          </div>
        </div>
      `;
      bodyEl.querySelector('#btnRecordFileClue').onclick = () => {
        sound.clueFound();
        if (appId === 'hacker_letter') {
          this.emitClue(
            'clue_hacker_note',
            '消名战书：全链路设防结构',
            '需解开邮箱PIN锁、修复回收站、清理注册表双钩子、封堵网关、破译暗网凯撒密文并修补终端漏洞。',
            '桌面文件'
          );
        } else {
          this.emitClue(
            'clue_work_diary',
            '工作日志：归档密码后4位与嗅探提示',
            '加密归档箱密码后4位 = 陈主管周报点名表扬的4位模块版本号；邮箱【暗网拦截箱】含Hex密文载荷。',
            '桌面文件'
          );
        }
      };
      return;
    }

    if (appId === 'trash') {
      this.renderTrashApp(titleEl, bodyEl);
      return;
    }

    if (appId === 'mailbox') {
      this.renderMailApp(titleEl, bodyEl, preserveInput);
      return;
    }

    if (appId === 'browser') {
      this.renderBrowserApp(titleEl, bodyEl, preserveInput);
      return;
    }

    if (appId === 'cipherlab') {
      this.renderCipherLabApp(titleEl, bodyEl, preserveInput);
      return;
    }

    if (appId === 'regedit') {
      this.renderRegEditApp(titleEl, bodyEl);
      return;
    }

    if (appId === 'vault') {
      this.renderVaultApp(titleEl, bodyEl, preserveInput);
      return;
    }

    if (appId === 'sysmon') {
      this.renderSysMonApp(titleEl, bodyEl);
      return;
    }

    if (appId === 'terminal') {
      this.renderTerminalApp(titleEl, bodyEl, preserveInput);
      return;
    }

    if (appId === 'solver') {
      this.renderSolverApp(titleEl, bodyEl, preserveInput);
    }
  }

  // ==================== RECYCLE BIN (3 FRAGMENTS) ====================
  renderTrashApp(titleEl, bodyEl) {
    titleEl.textContent = '🗑️ 回收站 — 遭黑客破坏的扇区碎片修复';
    const st = this.sharedState;
    const p = this.caseInst.params;

    bodyEl.innerHTML = `
      <div class="os-scroll-page">
        <p class="os-section-intro">检测到黑客「消名」删除了 3 份关键本地文件，点击下方按钮执行扇区重组修复：</p>

        <div class="trash-grid">
          <div class="trash-card ${st.trashRestored ? 'restored' : ''}">
            <div class="trash-icon">${st.trashRestored ? '🖼️' : '🧩'}</div>
            <div class="trash-info">
              <h4>残片 #1：桌面备忘截图_残损.png.bak</h4>
              ${st.trashRestored ? `
                <div class="restored-preview">
                  <div class="rp-line">✅ 图像扇区已重组：</div>
                  <div class="rp-secret">邮箱【加密归档箱】8位密码前4位：<span class="code-big">${p.archivePrefix}</span></div>
                  <div class="rp-sub">异常外部回连 C2 IP：<code>${p.c2Ip}:443</code></div>
                </div>
              ` : `<p>状态：头部索引损坏，点击右侧修复。</p>`}
            </div>
            ${!st.trashRestored ? `<button class="os-primary-btn" id="btnTrash1">🔧 修复残片 #1</button>` : `<span class="badge-pill ok">已修复</span>`}
          </div>

          <div class="trash-card ${st.trashRegRestored ? 'restored' : ''}">
            <div class="trash-icon">${st.trashRegRestored ? '🧬' : '🧩'}</div>
            <div class="trash-info">
              <h4>残片 #2：注册表异常对比快照.reg.bak</h4>
              ${st.trashRegRestored ? `
                <div class="restored-preview">
                  <div class="rp-line">✅ 注册表取证快照已还原：</div>
                  <div class="rp-sub">木马植入了 2 处无数字签名的自启持久化钩子：<code>NvDisplaySync_xm.dll</code> 与计划任务 <code>Task_AutoWipe_30m</code>！请勿误删微软/Realtek/NovaSec官方签名项。</div>
                </div>
              ` : `<p>状态：扇区校验缺失，点击右侧修复。</p>`}
            </div>
            ${!st.trashRegRestored ? `<button class="os-primary-btn" id="btnTrash2">🔧 修复残片 #2</button>` : `<span class="badge-pill ok">已修复</span>`}
          </div>

          <div class="trash-card ${st.trashRouterRestored ? 'restored' : ''}">
            <div class="trash-icon">${st.trashRouterRestored ? '📡' : '🧩'}</div>
            <div class="trash-info">
              <h4>残片 #3：内网网关出站封堵SOP.txt.bak</h4>
              ${st.trashRouterRestored ? `
                <div class="restored-preview">
                  <div class="rp-line">✅ 应急响应手册已还原：</div>
                  <div class="rp-sub">打开【🌐 内网取证浏览器】登录 <code>192.168.50.1</code>（密码锁在房间书桌下铁皮抽屉），同时开启对黑客 C2 IP 与隐藏 DNS 隧道域名（见邮箱暗网拦截箱 Hex 解码）的出站阻断开关！</div>
                </div>
              ` : `<p>状态：文本块碎片化，点击右侧修复。</p>`}
            </div>
            ${!st.trashRouterRestored ? `<button class="os-primary-btn" id="btnTrash3">🔧 修复残片 #3</button>` : `<span class="badge-pill ok">已修复</span>`}
          </div>
        </div>
      </div>
    `;

    const b1 = bodyEl.querySelector('#btnTrash1');
    if (b1) {
      b1.onclick = () => {
        sound.unlock();
        this.sharedState.trashRestored = true;
        this.refreshBadges();
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('restore_trash');
        this.emitClue('clue_trash_prefix', `回收站残片#1：归档密码前4位 ${p.archivePrefix}`, `加密归档箱密码前4位为 ${p.archivePrefix}；黑客C2 IP为 ${p.c2Ip}。`, '回收站恢复');
        this.renderTrashApp(titleEl, bodyEl);
      };
    }
    const b2 = bodyEl.querySelector('#btnTrash2');
    if (b2) {
      b2.onclick = () => {
        sound.unlock();
        this.sharedState.trashRegRestored = true;
        this.refreshBadges();
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('restore_trash_reg');
        this.emitClue('clue_trash_reg', '回收站残片#2：双持久化木马特征', '需在【注册表与启动项】中精准勾选清除 NvDisplaySync_xm.dll 与 Task_AutoWipe_30m。', '回收站恢复');
        this.renderTrashApp(titleEl, bodyEl);
      };
    }
    const b3 = bodyEl.querySelector('#btnTrash3');
    if (b3) {
      b3.onclick = () => {
        sound.unlock();
        this.sharedState.trashRouterRestored = true;
        this.refreshBadges();
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('restore_trash_router');
        this.renderTrashApp(titleEl, bodyEl);
      };
    }
  }

  // ==================== MAILBOX CLIENT (6 FOLDERS, 15 EMAILS) ====================
  renderMailApp(titleEl, bodyEl, preserveInput = false) {
    titleEl.textContent = '📧 华信企业安全邮箱 (HuaMail Enterprise v6.4) — lin.xh@novasec.cn';
    const p = this.caseInst.params;

    if (!this.sharedState.mailboxUnlocked) {
      const prevVal = preserveInput ? (bodyEl.querySelector('#mailPinInput')?.value || '') : '';
      bodyEl.innerHTML = `
        <div class="os-scroll-page center-scroll">
          <div class="lock-panel">
            <div class="lock-icon">🔐</div>
            <h3>华信邮箱本地数据库已启用 PIN 保护</h3>
            <p class="lock-hint">请输入林小华设置的 <strong>4 位数字安全 PIN 码</strong> 解锁全部往来邮件</p>
            <p class="lock-subhint">（线索提示：去 3D 房间查看显示器便利贴、桌角员工工牌和墙上橘猫挂历！）</p>
            <div class="lock-form">
              <input type="text" maxlength="4" inputmode="numeric" id="mailPinInput" class="pin-input" placeholder="••••" value="${this.escapeHtml(prevVal)}" />
              <button class="os-primary-btn" id="btnUnlockMail">解锁邮箱</button>
            </div>
            <div class="touch-numpad" id="mailTouchPad">
              ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '⌫'].map((k) => `
                <button type="button" class="pin-pad-key" data-key="${k}">${k}</button>
              `).join('')}
            </div>
            <div class="lock-error" id="mailPinErr"></div>
          </div>
        </div>
      `;

      const inp = bodyEl.querySelector('#mailPinInput');
      const err = bodyEl.querySelector('#mailPinErr');
      const tryUnlock = () => {
        if (inp.value.trim() === p.mailPin) {
          sound.unlock();
          this.sharedState.mailboxUnlocked = true;
          this.refreshBadges();
          if (this.cb.onSyncEvent) this.cb.onSyncEvent('unlock_mailbox');
          this.emitClue('clue_mail_open', `华信邮箱已解锁 (PIN ${p.mailPin})`, '已进入林小华企业邮箱，可排查收件箱、隔离区、暗网拦截箱与加密归档箱。', '邮箱突破');
          this.renderMailApp(titleEl, bodyEl, false);
        } else {
          err.textContent = '❌ PIN 码错误！请核对房间【工牌后两位】+【橘猫出生月份(两位数)】。';
          this.triggerMistake('邮箱 PIN 码输入错误');
        }
      };
      bodyEl.querySelector('#btnUnlockMail').onclick = tryUnlock;
      inp.onkeydown = (e) => { if (e.key === 'Enter') tryUnlock(); };

      bodyEl.querySelectorAll('#mailTouchPad .pin-pad-key').forEach((btn) => {
        btn.onclick = () => {
          sound.click();
          const k = btn.dataset.key;
          if (k === '清空') inp.value = '';
          else if (k === '⌫') inp.value = inp.value.slice(0, -1);
          else if (inp.value.length < 4) {
            inp.value += k;
            if (inp.value.length === 4) tryUnlock();
          }
        };
      });
      return;
    }

    const folders = [
      { id: 'inbox', name: '📥 收件箱', count: 5 },
      { id: 'sent', name: '📤 已发送', count: 2 },
      { id: 'quarantine', name: '☣️ 隔离区', count: 3 },
      { id: 'darknet', name: '🕵️ 暗网拦截箱', count: 2 },
      { id: 'drafts', name: '📝 草稿箱', count: 2 },
      { id: 'archive', name: '🔒 加密归档箱', count: 1, locked: !this.sharedState.archiveUnlocked }
    ];

    const folderLocked = this.currentMailFolder === 'archive' && !this.sharedState.archiveUnlocked;
    const listEmails = this.caseInst.emails.filter((e) => e.folder === this.currentMailFolder);
    if (!listEmails.find((e) => e.id === this.selectedEmailId) && listEmails[0]) {
      this.selectedEmailId = listEmails[0].id;
    }
    const activeEmail = listEmails.find((e) => e.id === this.selectedEmailId) || null;
    const prevArchVal = preserveInput ? (bodyEl.querySelector('#archivePassInput')?.value || '') : '';

    bodyEl.innerHTML = `
      <div class="mail-client ${this.mobileMailReading && !folderLocked ? 'mobile-reading-detail' : ''}">
        <div class="mail-sidebar">
          ${folders.map((f) => `
            <button class="mail-folder-btn ${this.currentMailFolder === f.id ? 'active' : ''}" data-folder="${f.id}">
              <span>${f.name}</span>
              <span class="folder-cnt">${f.locked ? '🔒' : f.count}</span>
            </button>
          `).join('')}
          <div class="mail-sidebar-tip">
            💡 提示：点击可疑邮件里的【原始邮件头】与【暗网拦截箱】可捕获关键入侵证据！
          </div>
        </div>

        ${folderLocked ? `
          <div class="mail-archive-pane">
            <div class="mail-archive-lock">
              <div class="lock-icon">🛡️</div>
              <h3>【绝密司法归档箱】双重拆分密码锁</h3>
              <p>请输入林小华设定的 <strong>8 位归档密钥（前4位字母数字 + 后4位数字）</strong>：</p>
              <ul class="archive-clue-tips">
                <li>🔹 <strong>前 4 位：</strong>来自桌面【🗑️ 回收站】修复的残片 #1 截图 ${this.sharedState.trashRestored ? `(已获知: <code>${p.archivePrefix}</code>)` : '(尚未修复)'}</li>
                <li>🔹 <strong>后 4 位：</strong>来自收件箱陈主管周报里表扬的小华核心模块版本号（去掉v和小数点，共4位数字）</li>
              </ul>
              <div class="lock-form">
                <input type="text" maxlength="8" id="archivePassInput" class="pin-input wide" placeholder="例如 ABCD1234" value="${this.escapeHtml(prevArchVal)}" />
                <button class="os-primary-btn" id="btnUnlockArchive">解密归档箱</button>
              </div>
              ${this.sharedState.trashRestored ? `
                <div class="quick-chip-row">
                  <button type="button" class="cmd-chip" id="btnFillArchPrefix">⚡ 一键填入前4位 (${p.archivePrefix})</button>
                </div>
              ` : ''}
              <div class="touch-numpad archive-pad" id="archiveTouchPad">
                ${['X', 'M', 'E', 'R', 'G', 'H', 'V', 'D', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '⌫'].map((k) => `
                  <button type="button" class="pin-pad-key" data-key="${k}">${k}</button>
                `).join('')}
              </div>
              <div class="lock-error" id="archiveErr"></div>
            </div>
          </div>
        ` : `
          <div class="mail-list-pane">
            ${listEmails.map((em) => {
              const starred = this.sharedState.starredEmails.includes(em.id);
              return `
                <div class="mail-item ${em.id === this.selectedEmailId ? 'selected' : ''} ${em.suspicious ? 'suspicious-item' : ''}" data-emid="${em.id}">
                  <div class="mail-item-top">
                    <span class="mail-sender">${this.escapeHtml(em.senderName)}</span>
                    <span class="mail-time">${em.time.slice(11)}</span>
                  </div>
                  <div class="mail-subject">
                    ${starred ? '⭐ ' : ''}${em.hasAttachment ? '📎 ' : ''}${this.escapeHtml(em.subject)}
                  </div>
                  <div class="mail-addr-mini">${this.escapeHtml(em.senderEmail)}</div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="mail-detail-pane">
            ${activeEmail ? `
              <button type="button" class="mail-mobile-back-btn" id="btnMobileBackList">⬅ 返回邮件列表 (${folders.find((f) => f.id === this.currentMailFolder)?.name || ''})</button>
              <div class="mail-detail-header">
                <h4>${this.escapeHtml(activeEmail.subject)}</h4>
                <div class="mail-meta-row">
                  <div>
                    <strong>发件人：</strong>${this.escapeHtml(activeEmail.senderName)}
                    <code class="${activeEmail.suspicious ? 'danger-code' : ''}">&lt;${this.escapeHtml(activeEmail.senderEmail)}&gt;</code>
                  </div>
                  <span>${activeEmail.time}</span>
                </div>
                <div class="mail-toolbar">
                  <button class="os-mini-btn" id="btnToggleHeader">
                    ${this.showRawHeader ? '🔼 收起原始邮件头' : '🔍 查看原始邮件头 (SPF/真实源IP)'}
                  </button>
                  <button class="os-mini-btn" id="btnStarEmail">
                    ${this.sharedState.starredEmails.includes(activeEmail.id) ? '⭐ 已标星同步给搭档' : '☆ 标星同步给搭档'}
                  </button>
                </div>
                ${this.showRawHeader ? `<pre class="raw-header-box">${this.escapeHtml(activeEmail.headers)}</pre>` : ''}
              </div>

              <div class="mail-body-text">${this.formatEmailBody(activeEmail.body)}</div>

              ${activeEmail.hasAttachment ? `
                <div class="mail-attachment-box">
                  <div class="att-info">
                    <span class="att-ico">📦</span>
                    <div>
                      <strong>附件：${this.escapeHtml(activeEmail.attachment.filename)}</strong>
                      <div class="att-sub">${this.escapeHtml(activeEmail.attachment.type)} · ${activeEmail.attachment.size}</div>
                    </div>
                  </div>
                  <button class="os-danger-btn" id="btnSandboxScan">
                    🧪 沙盒静态解包分析 (安全取证)
                  </button>
                </div>
                ${this.sharedState.sandboxScanned ? `
                  <div class="sandbox-report">
                    <h5>✅ 隔离沙盒静态逆向报告 — <code>SyncPatch_241.hta</code></h5>
                    <ul>
                      <li><strong>诱饵行为：</strong>伪造数字 <code>0</code> 的钓鱼域名 <code>n0vasec-it.com</code> 诱导双击运行</li>
                      <li><strong>本地提权行为：</strong>向 <code>https://127.0.0.1:${p.vulnPort}/api/v2/sync/../../</code> 发送目录跨越命令注入请求（攻击 <code>FileSyncd v2.4.1</code>）</li>
                      <li><strong>植入持久化载荷：</strong>释放擦除木马 <code>xm_eraser_d.exe (PID: ${p.wiperPid})</code>，注册双自启钩子，并回连 C2 <code>${p.c2Ip}:443</code></li>
                    </ul>
                  </div>
                ` : ''}
              ` : ''}

              ${activeEmail.isTruthEmail ? `
                <div class="truth-banner">
                  🎯 <strong>核心铁证已锁定！</strong>幕后买凶内鬼为 <strong>${p.culprit.title}${p.culprit.name}</strong>！快去【内网浏览器 -> onion://xm-dropzone】结合【密码解码工作台】解出桌面 <code>.vault</code> 密钥后4位！
                </div>
              ` : ''}
            ` : '<div class="empty-tip">请选择一封邮件查看</div>'}
          </div>
        `}
      </div>
    `;

    bodyEl.querySelectorAll('.mail-folder-btn').forEach((btn) => {
      btn.onclick = () => {
        sound.click();
        this.currentMailFolder = btn.dataset.folder;
        this.showRawHeader = false;
        this.mobileMailReading = false;
        this.renderMailApp(titleEl, bodyEl, false);
      };
    });

    if (folderLocked) {
      const inp = bodyEl.querySelector('#archivePassInput');
      const err = bodyEl.querySelector('#archiveErr');
      const tryArchive = () => {
        if (inp.value.trim().toUpperCase() === p.archiveKey.toUpperCase()) {
          sound.unlock();
          this.selectedEmailId = 'em_11';
          this.sharedState.archiveUnlocked = true;
          this.refreshBadges();
          if (this.cb.onSyncEvent) this.cb.onSyncEvent('unlock_archive');
          this.emitClue(
            'clue_truth_archive',
            `加密归档铁证：真凶为${p.culprit.title}${p.culprit.name}！`,
            `${p.culprit.name}在供应链植入远控后门，并支付 12.5 BTC 雇佣「消名」灭迹；桌面保险箱密码格式为 ${p.culprit.vaultPrefix}-XXXX。`,
            '核心铁证'
          );
          this.renderMailApp(titleEl, bodyEl, false);
        } else {
          err.textContent = '❌ 8位密钥不正确！前4位在【回收站】残片#1，后4位在陈主管周报邮件里表扬的模块版本号。';
          this.triggerMistake('加密归档箱密码输入错误');
        }
      };
      bodyEl.querySelector('#btnUnlockArchive').onclick = tryArchive;
      inp.onkeydown = (e) => { if (e.key === 'Enter') tryArchive(); };

      const fillBtn = bodyEl.querySelector('#btnFillArchPrefix');
      if (fillBtn) {
        fillBtn.onclick = () => {
          sound.click();
          inp.value = p.archivePrefix;
        };
      }

      bodyEl.querySelectorAll('#archiveTouchPad .pin-pad-key').forEach((btn) => {
        btn.onclick = () => {
          sound.click();
          const k = btn.dataset.key;
          if (k === '清空') inp.value = '';
          else if (k === '⌫') inp.value = inp.value.slice(0, -1);
          else if (inp.value.length < 8) inp.value += k;
        };
      });
      return;
    }

    bodyEl.querySelectorAll('.mail-item').forEach((row) => {
      row.onclick = () => {
        sound.click();
        this.selectedEmailId = row.dataset.emid;
        this.showRawHeader = false;
        this.mobileMailReading = true;
        this.renderMailApp(titleEl, bodyEl, false);
      };
    });

    const backListBtn = bodyEl.querySelector('#btnMobileBackList');
    if (backListBtn) {
      backListBtn.onclick = () => {
        sound.click();
        this.mobileMailReading = false;
        this.renderMailApp(titleEl, bodyEl, false);
      };
    }

    const hdrBtn = bodyEl.querySelector('#btnToggleHeader');
    if (hdrBtn && activeEmail) {
      hdrBtn.onclick = () => {
        sound.click();
        this.showRawHeader = !this.showRawHeader;
        if (this.showRawHeader && activeEmail.id === 'em_02') {
          sound.clueFound();
          this.emitClue(
            'clue_phish_header',
            '钓鱼邮件头溯源',
            `伪造发件人 security@n0vasec-it.com 真实源 IP 为 ${p.c2Ip}，诱导运行 SyncPatch_241.hta。`,
            '邮件取证'
          );
        }
        this.renderMailApp(titleEl, bodyEl, false);
      };
    }

    const starBtn = bodyEl.querySelector('#btnStarEmail');
    if (starBtn && activeEmail) {
      starBtn.onclick = () => {
        sound.click();
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('star_email', { emailId: activeEmail.id });
      };
    }

    const scanBtn = bodyEl.querySelector('#btnSandboxScan');
    if (scanBtn) {
      scanBtn.onclick = () => {
        sound.unlock();
        this.sharedState.sandboxScanned = true;
        this.refreshBadges();
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('scan_sandbox');
        this.emitClue(
          'clue_sandbox_hta',
          '沙盒逆向报告：SyncPatch_241.hta',
          `钓鱼脚本利用本地端口 ${p.vulnPort} (FileSyncd) 的 "../" 路径遍历漏洞注入木马 PID ${p.wiperPid}。`,
          '沙盒分析'
        );
        this.renderMailApp(titleEl, bodyEl, false);
      };
    }
  }

  // ==================== INTRANET FORENSIC BROWSER (NEW APP!) ====================
  renderBrowserApp(titleEl, bodyEl, preserveInput = false) {
    titleEl.textContent = '🌐 内网取证浏览器 (NovaBrowser Intranet Edition)';
    const st = this.sharedState;
    const p = this.caseInst.params;
    const prevGwVal = preserveInput ? (bodyEl.querySelector('#gwPassInput')?.value || '') : '';

    const currentUrl =
      this.browserTab === 'gateway'
        ? (st.routerLoggedIn
            ? 'http://192.168.50.1/admin/firewall-ip-ban  (已登录 · 出站IP与隧道封禁控制台)'
            : 'http://192.168.50.1/login  (网关管理员登录页)')
        : this.browserTab === 'code'
          ? 'https://git.novasec.cn/audit/FileSyncd-diff'
          : 'onion://xm-dropzone/caesar-challenge';

    bodyEl.innerHTML = `
      <div class="browser-wrap">
        <div class="browser-tabs">
          <button class="browser-tab ${this.browserTab === 'gateway' ? 'active' : ''}" data-btab="gateway">
            📡 192.168.50.1 边界网关 ${st.firewallBlocked ? '✅已封禁' : (st.routerLoggedIn ? '🔓后台已进' : '🔒待登录')}
          </button>
          <button class="browser-tab ${this.browserTab === 'code' ? 'active' : ''}" data-btab="code">
            🔍 git.novasec.cn 代码审计台 ${st.codeDiffAudited ? '✅' : '⚠️'}
          </button>
          <button class="browser-tab ${this.browserTab === 'darknet' ? 'active' : ''}" data-btab="darknet">
            🕵️ onion://xm-dropzone 消名暗网页 ${st.darknetCracked ? '✅' : ''}
          </button>
        </div>

        <div class="browser-url-bar">
          <span class="url-badge">${st.routerLoggedIn && this.browserTab === 'gateway' ? '🛡️ 后台管理' : '🌐 地址栏'}</span>
          <code class="url-text">${this.escapeHtml(currentUrl)}</code>
        </div>

        <div class="browser-viewport">
          ${this.browserTab === 'gateway' ? (
            !st.routerLoggedIn ? `
              <div class="lock-panel compact-lock">
                <div class="lock-icon">📡</div>
                <h3>千兆路由器安全网关 · 登录认证 (第1/2页)</h3>
                <p class="lock-hint">输入管理员口令后将自动跳转至<strong>【出站 IP 与 DNS 隧道封禁控制台】</strong>（口令卡锁在 3D 房间书桌下方的三位密码铁皮抽屉内）</p>
                <div class="lock-form">
                  <input type="text" id="gwPassInput" class="pin-input wide" placeholder="如 ${this.escapeHtml(p.routerPass)}" value="${this.escapeHtml(prevGwVal)}" />
                  <button type="button" class="os-primary-btn" id="btnGwLogin">登录进入封禁后台 ➔</button>
                </div>
                ${st.drawerUnlocked ? `
                  <div class="quick-chip-row">
                    <button type="button" class="cmd-chip" id="btnQuickGwPass">⚡ 一键填入抽屉口令卡 (${p.routerPass}) 并跳转</button>
                  </div>
                ` : ''}
                <div class="touch-numpad compact-pad" id="gwTouchPad">
                  ${['GW-', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'].map((k) => `
                    <button type="button" class="pin-pad-key" data-gwkey="${k}">${k}</button>
                  `).join('')}
                </div>
                <div class="lock-error" id="gwErr"></div>
              </div>
            ` : `
              <div class="gw-dashboard">
                <div class="gw-page-head">
                  <div>
                    <span class="badge-pill ok">🔓 登录成功 · 第2/2页</span>
                    <strong style="margin-left:8px;color:#f8fafc;">192.168.50.1 出站防火墙 · 黑客 IP 与隐蔽隧道封禁控制台</strong>
                  </div>
                </div>
                <div class="gw-banner ${st.firewallBlocked ? 'ok' : 'warn'}">
                  ${st.firewallBlocked
                    ? `✅ 出站防火墙黑名单已生效！黑客主控 C2 IP (${p.c2Ip}) 与隐蔽 DNS 隧道 (${p.dnsTunnel}) 已被彻底阻断！`
                    : '⚠️ 已进入网关封禁后台！请同时勾选下方【黑客境外 C2 IP】与【异常 TXT 隧道域名】两条黑名单，点击底部【立即封禁选中 IP 与隧道】（切勿勾选公司正常内网服务器）！'}
                </div>
                <div class="gw-rule-list">
                  <label class="gw-rule-item">
                    <input type="checkbox" class="gw-chk" value="c2" ${this.fwBlockedC2 ? 'checked' : ''} ${st.firewallBlocked ? 'disabled' : ''} />
                    <div>
                      <strong>🚫 封禁异常外连 IP：<code>${p.c2Ip}:443</code></strong>
                      <div class="gw-sub">流量诊断：未知境外加密控制端心跳包 (黑客「消名」主控 C2 服务器)</div>
                    </div>
                  </label>
                  <label class="gw-rule-item">
                    <input type="checkbox" class="gw-chk" value="internal_git" ${st.firewallBlocked ? 'disabled' : ''} />
                    <div>
                      <strong>🏢 公司内网地址：<code>10.12.0.8:443 (git.novasec.cn)</code></strong>
                      <div class="gw-sub">流量诊断：NovaSec 研发内网代码仓库正常流量 (官方白名单，请勿封禁)</div>
                    </div>
                  </label>
                  <label class="gw-rule-item">
                    <input type="checkbox" class="gw-chk" value="dns_tunnel" ${this.fwBlockedDns ? 'checked' : ''} ${st.firewallBlocked ? 'disabled' : ''} />
                    <div>
                      <strong>🚫 封禁隐蔽 DNS 隧道：<code>${p.dnsTunnel}</code></strong>
                      <div class="gw-sub">流量诊断：高频异常十六进制 TXT 子域名隧道请求 (与抓包 Hex 载荷一致)</div>
                    </div>
                  </label>
                </div>
                ${!st.firewallBlocked ? `
                  <div class="gw-actions">
                    <button type="button" class="os-primary-btn" id="btnApplyFirewall">🛡️ 立即封禁选中 IP 与隧道</button>
                    <span class="lock-error" id="fwRuleErr"></span>
                  </div>
                ` : ''}
              </div>
            `
          ) : this.browserTab === 'code' ? `
            <div class="code-audit-view">
              <div class="gw-banner ${st.codeDiffAudited ? 'ok' : 'warn'}">
                ${st.codeDiffAudited
                  ? '✅ 源码取证审计已完成：成功固定【本地路径遍历漏洞】与【高层特权供应链后门】两份司法代码铁证！'
                  : '🔍 请审阅下方 3 段源码提交记录：分别点击标记出【被钓鱼脚本利用的本地漏洞】以及【内鬼强行合入的供应链后门】！'}
              </div>
              <div class="snippet-list">
                ${this.caseInst.codeSnippets.map((sn) => `
                  <div class="snippet-card">
                    <div class="snippet-head">
                      <strong>📄 ${this.escapeHtml(sn.file)}</strong>
                      <span>提交人：<code>${this.escapeHtml(sn.author)}</code></span>
                    </div>
                    <pre class="snippet-code">${this.escapeHtml(sn.code)}</pre>
                    <div class="snippet-actions">
                      <button class="os-mini-btn ${sn.isVuln && this.codeMarkedVuln ? 'active-ok' : ''}" data-mark="vuln" data-snid="${sn.id}" ${st.codeDiffAudited ? 'disabled' : ''}>
                        ${sn.isVuln && this.codeMarkedVuln ? '✅ 已确认：本地提权漏洞点' : '⚠️ 标记为本地服务漏洞'}
                      </button>
                      <button class="os-mini-btn ${sn.isBackdoor && this.codeMarkedBackdoor ? 'active-ok' : ''}" data-mark="backdoor" data-snid="${sn.id}" ${st.codeDiffAudited ? 'disabled' : ''}>
                        ${sn.isBackdoor && this.codeMarkedBackdoor ? '✅ 已确认：供应链内鬼后门' : '🕵️ 标记为供应链内鬼后门'}
                      </button>
                    </div>
                  </div>
                `).join('')}
              </div>
              <div class="lock-error" id="codeAuditMsg"></div>
            </div>
          ` : `
            <div class="darknet-page">
              <div class="dn-skull">☠️ XIAO-MING // ONION DROPZONE</div>
              <h3>「侦探 Jiba，想要桌面保险箱密钥的后 4 位数字？」</h3>
              <p>我把林小华原本的 4 位数字密码加上了 <code>KEY</code> 前缀，并用经典的<strong>凯撒移位密码 (偏移量 +3)</strong> 锁在了下面：</p>
              <div class="dn-cipher-box">${this.escapeHtml(p.darknetCipher)}</div>
              <p class="dn-tip">💡 提示：点击下方按钮将密文送入桌面<strong>【🔓 密码解码工作台】</strong>，把凯撒滑块调至 <code>-3</code> 即可还原出 4 位数字，再拼上【邮箱加密归档箱】里查到的内鬼前缀（格式如 <code>${p.culprit.vaultPrefix}-XXXX</code>）就能解开桌面保险箱！</p>
              <button class="os-primary-btn" id="btnSendToCipherLab">🔓 一键载入到【密码解码工作台】破译</button>
            </div>
          `}
        </div>
      </div>
    `;

    bodyEl.querySelectorAll('.browser-tab').forEach((btn) => {
      btn.onclick = () => {
        sound.click();
        this.browserTab = btn.dataset.btab;
        this.renderBrowserApp(titleEl, bodyEl, false);
      };
    });

    const gwLoginBtn = bodyEl.querySelector('#btnGwLogin');
    if (gwLoginBtn) {
      const gwInp = bodyEl.querySelector('#gwPassInput');
      const gwErr = bodyEl.querySelector('#gwErr');
      const normalizeGw = (s) => String(s || '').trim().toUpperCase().replace(/[\s_-]+/g, '');
      const expectedFull = normalizeGw(p.routerPass); // e.g. GW7390
      const expectedDigits = expectedFull.replace(/^GW/, ''); // e.g. 7390

      const doLogin = () => {
        const entered = normalizeGw(gwInp.value);
        if (entered && (entered === expectedFull || entered === expectedDigits)) {
          sound.unlock();
          this.sharedState.routerLoggedIn = true;
          this.refreshBadges();
          if (this.cb.onSyncEvent) this.cb.onSyncEvent('router_login');
          this.renderBrowserApp(titleEl, bodyEl, false);
          const vp = bodyEl.querySelector('.browser-viewport');
          if (vp) vp.scrollTop = 0;
        } else {
          gwErr.textContent = `❌ 网关密码错误！请先打开 3D 房间书桌下方的铁皮密码抽屉查看口令卡（格式如 ${p.routerPass}）。`;
          this.triggerMistake('路由器网关登录密码错误');
        }
      };
      gwLoginBtn.onclick = doLogin;
      gwInp.onkeydown = (e) => { if (e.key === 'Enter') doLogin(); };

      const qBtn = bodyEl.querySelector('#btnQuickGwPass');
      if (qBtn) {
        qBtn.onclick = () => {
          sound.click();
          gwInp.value = p.routerPass;
          doLogin();
        };
      }

      bodyEl.querySelectorAll('#gwTouchPad [data-gwkey]').forEach((btn) => {
        btn.onclick = () => {
          sound.click();
          const k = btn.dataset.gwkey;
          if (k === '⌫') {
            gwInp.value = gwInp.value.slice(0, -1);
          } else if (k === 'GW-') {
            if (!gwInp.value.toUpperCase().startsWith('GW-')) {
              gwInp.value = 'GW-' + gwInp.value.replace(/^GW-?/i, '');
            }
          } else if (gwInp.value.length < 10) {
            gwInp.value += k;
          }
        };
      });
    }

    const fwBtn = bodyEl.querySelector('#btnApplyFirewall');
    if (fwBtn) {
      fwBtn.onclick = () => {
        const checked = Array.from(bodyEl.querySelectorAll('.gw-chk:checked')).map((el) => el.value);
        const errEl = bodyEl.querySelector('#fwRuleErr');
        if (checked.includes('internal_git')) {
          errEl.textContent = '❌ 错误：不能封禁公司正常内网代码仓库 10.12.0.8！';
          this.triggerMistake('误封禁内网正常服务器');
          return;
        }
        if (checked.includes('c2') && checked.includes('dns_tunnel')) {
          sound.unlock();
          this.fwBlockedC2 = true;
          this.fwBlockedDns = true;
          this.sharedState.firewallBlocked = true;
          this.refreshBadges();
          if (this.cb.onSyncEvent) this.cb.onSyncEvent('block_firewall');
          this.emitClue('clue_fw_blocked', '路由器防火墙已封堵后门', `已阻断黑客 C2 (${p.c2Ip}) 与隐蔽 DNS 隧道 (${p.dnsTunnel})。`, '网络加固');
          this.renderBrowserApp(titleEl, bodyEl, false);
        } else {
          errEl.textContent = '⚠️ 请同时勾选黑客 C2 IP 与异常 TXT 隧道域名两条出站规则！';
          sound.error();
        }
      };
    }

    bodyEl.querySelectorAll('[data-mark]').forEach((btn) => {
      btn.onclick = () => {
        const markType = btn.dataset.mark;
        const sn = this.caseInst.codeSnippets.find((s) => s.id === btn.dataset.snid);
        const msgEl = bodyEl.querySelector('#codeAuditMsg');
        if (!sn) return;

        if (markType === 'vuln' && sn.isVuln) {
          sound.clueFound();
          this.codeMarkedVuln = true;
        } else if (markType === 'backdoor' && sn.isBackdoor) {
          sound.clueFound();
          this.codeMarkedBackdoor = true;
        } else {
          msgEl.textContent = '❌ 标记有误！请仔细阅读代码注释与作者身份（区分小华正常签名代码、FileSyncd路径拼接漏洞与高管特权后门）。';
          this.triggerMistake('源码审计标记错误');
          return;
        }

        if (this.codeMarkedVuln && this.codeMarkedBackdoor) {
          sound.unlock();
          this.sharedState.codeDiffAudited = true;
          this.refreshBadges();
          if (this.cb.onSyncEvent) this.cb.onSyncEvent('audit_code_diff');
          this.emitClue(
            'clue_code_audit',
            '源码审计双铁证已固定',
            `确认 FileSyncd 端口 ${p.vulnPort} 路径遍历缺陷，并锁定 ${p.culprit.title}${p.culprit.name} 绕过评审合入的私钥窃取后门！`,
            '代码审计'
          );
          this.renderBrowserApp(titleEl, bodyEl, false);
        } else {
          this.renderBrowserApp(titleEl, bodyEl, false);
        }
      };
    });

    const toLabBtn = bodyEl.querySelector('#btnSendToCipherLab');
    if (toLabBtn) {
      toLabBtn.onclick = () => {
        sound.click();
        this.caesarInput = p.darknetCipher;
        this.caesarShift = -3;
        this.openApp('cipherlab');
      };
    }
  }

  // ==================== CIPHER & DECODER WORKBENCH (NEW APP!) ====================
  renderCipherLabApp(titleEl, bodyEl) {
    titleEl.textContent = '🔓 密码解码工作台 (CipherLab v2.0 — Hex / 凯撒移位 / Base64)';
    const p = this.caseInst.params;

    const shiftConvert = (str, shift) =>
      String(str || '').toUpperCase().replace(/[A-Z0-9]/g, (ch) => {
        if (ch >= 'A' && ch <= 'Z') {
          return String.fromCharCode(((ch.charCodeAt(0) - 65 + shift + 260) % 26) + 65);
        }
        return String.fromCharCode(((ch.charCodeAt(0) - 48 + shift + 100) % 10) + 48);
      });

    const caesarPreview = this.caesarInput ? shiftConvert(this.caesarInput, this.caesarShift) : '（等待载入或输入密文）';

    bodyEl.innerHTML = `
      <div class="os-scroll-page">
        <div class="cipher-grid">
          <!-- Module 1: Hex Decoder -->
          <div class="cipher-card">
            <h4>🧪 模块一：十六进制 (Hex) 抓包载荷解码</h4>
            <p class="cipher-desc">用于解析邮箱【🕵️ 暗网拦截箱】中 Wireshark 截获的黑客配置载荷。</p>
            <div class="quick-chip-row">
              <button type="button" class="cmd-chip" id="btnLoadHex">⚡ 一键载入暗网拦截箱 Hex 密文</button>
            </div>
            <textarea id="hexTextIn" class="cipher-textarea" rows="2" placeholder="粘贴如 44 4E 53 3D ...">${this.escapeHtml(this.hexInput)}</textarea>
            <button class="os-action-btn" id="btnRunHex">🔍 执行 Hex 转 ASCII 明文</button>
            ${this.hexOutput ? `<div class="cipher-result">✅ 解码结果：<code>${this.escapeHtml(this.hexOutput)}</code></div>` : ''}
          </div>

          <!-- Module 2: Caesar Shift Cracker -->
          <div class="cipher-card">
            <h4>🔐 模块二：凯撒移位密码破译器 (Caesar Cipher)</h4>
            <p class="cipher-desc">用于破译【内网浏览器 -> onion://xm-dropzone】的暗网密文（提示：加密为 +3，还原请调至 -3）。</p>
            <div class="quick-chip-row">
              <button type="button" class="cmd-chip" id="btnLoadCaesar">⚡ 载入暗网密文 (${p.darknetCipher})</button>
              <button type="button" class="cmd-chip" id="btnSetMinus3">🎯 偏移调至 -3 并验证</button>
            </div>
            <div class="lock-form">
              <input type="text" id="caesarTextIn" class="pin-input wide" placeholder="输入密文" value="${this.escapeHtml(this.caesarInput)}" />
              <label class="shift-lbl">偏移量: <strong id="shiftValTxt">${this.caesarShift > 0 ? '+' + this.caesarShift : this.caesarShift}</strong></label>
            </div>
            <input type="range" min="-9" max="9" step="1" value="${this.caesarShift}" id="caesarSlider" class="caesar-slider" />
            <div class="cipher-result">实时还原预览：<strong class="hl-cyan">${this.escapeHtml(caesarPreview)}</strong></div>
          </div>

          <!-- Module 3: Base64 Decoder -->
          <div class="cipher-card">
            <h4>💻 模块三：Base64 根除掩码解码器</h4>
            <p class="cipher-desc">用于解码邮箱【☣️ 隔离区】中消名留下的木马进程根除掩码。</p>
            <div class="quick-chip-row">
              <button type="button" class="cmd-chip" id="btnLoadB64">⚡ 一键载入消名 Base64 掩码 (${p.killTokenB64})</button>
            </div>
            <div class="lock-form">
              <input type="text" id="b64TextIn" class="pin-input wide" placeholder="输入 Base64 字符串" value="${this.escapeHtml(this.b64Input)}" />
              <button class="os-action-btn" id="btnRunB64">解码 Base64</button>
            </div>
            ${this.b64Output ? `<div class="cipher-result">✅ 明文掩码：<code class="hl-cyan">${this.escapeHtml(this.b64Output)}</code></div>` : ''}
          </div>
        </div>
      </div>
    `;

    bodyEl.querySelector('#btnLoadHex').onclick = () => {
      sound.click();
      this.hexInput = p.hexSecretEncoded;
      this.btnDecodeHexHelper();
      this.renderCipherLabApp(titleEl, bodyEl);
    };

    bodyEl.querySelector('#btnRunHex').onclick = () => {
      sound.click();
      this.hexInput = bodyEl.querySelector('#hexTextIn').value.trim();
      this.btnDecodeHexHelper();
      this.renderCipherLabApp(titleEl, bodyEl);
    };

    bodyEl.querySelector('#btnLoadCaesar').onclick = () => {
      sound.click();
      this.caesarInput = p.darknetCipher;
      this.renderCipherLabApp(titleEl, bodyEl);
    };

    const checkCaesarUnlock = () => {
      const out = shiftConvert(this.caesarInput, this.caesarShift);
      if (out === p.darknetPlain && !this.sharedState.darknetCracked) {
        sound.unlock();
        this.sharedState.darknetCracked = true;
        this.refreshBadges();
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('crack_darknet');
        this.emitClue(
          'clue_darknet_suffix',
          `暗网密文已破译：保险箱密码后4位 ${p.vaultSuffix}`,
          `凯撒 -3 还原出 ${p.darknetPlain}！结合内鬼前缀可得桌面 .vault 完整密码：${p.vaultPass}。`,
          '密码破译'
        );
      }
    };

    bodyEl.querySelector('#btnSetMinus3').onclick = () => {
      sound.click();
      if (!this.caesarInput) this.caesarInput = p.darknetCipher;
      this.caesarShift = -3;
      checkCaesarUnlock();
      this.renderCipherLabApp(titleEl, bodyEl);
    };

    const cSlider = bodyEl.querySelector('#caesarSlider');
    const cInp = bodyEl.querySelector('#caesarTextIn');
    cSlider.oninput = () => {
      this.caesarInput = cInp.value.trim();
      this.caesarShift = Number(cSlider.value);
      checkCaesarUnlock();
      this.renderCipherLabApp(titleEl, bodyEl);
    };
    cInp.oninput = () => {
      this.caesarInput = cInp.value.trim();
      checkCaesarUnlock();
    };

    bodyEl.querySelector('#btnLoadB64').onclick = () => {
      sound.click();
      this.b64Input = p.killTokenB64;
      try {
        this.b64Output = atob(this.b64Input);
        sound.clueFound();
        this.emitClue('clue_b64_token', `木马根除掩码已解出：${this.b64Output}`, `终端清除木马指令：kill ${p.wiperPid} ${this.b64Output}`, '密码破译');
      } catch (_) {
        this.b64Output = '解码失败';
      }
      this.renderCipherLabApp(titleEl, bodyEl);
    };

    bodyEl.querySelector('#btnRunB64').onclick = () => {
      sound.click();
      this.b64Input = bodyEl.querySelector('#b64TextIn').value.trim();
      try {
        this.b64Output = atob(this.b64Input);
      } catch (_) {
        this.b64Output = '无效的 Base64 编码';
      }
      this.renderCipherLabApp(titleEl, bodyEl);
    };
  }

  btnDecodeHexHelper() {
    try {
      const bytes = this.hexInput.split(/[\s,]+/).filter(Boolean);
      this.hexOutput = bytes.map((b) => String.fromCharCode(parseInt(b, 16))).join('');
      if (this.hexOutput.includes('DNS=')) {
        sound.clueFound();
        this.emitClue('clue_hex_decoded', '抓包 Hex 载荷已解码', `发现隐藏隧道域名与恶意DLL：${this.hexOutput}`, '密码破译');
      }
    } catch (_) {
      this.hexOutput = 'Hex 格式解析失败';
    }
  }

  // ==================== REGISTRY & PERSISTENCE CLEANER (NEW APP!) ====================
  renderRegEditApp(titleEl, bodyEl) {
    titleEl.textContent = '🧬 注册表与计划任务取证器 (RegForensics — 持久化钩子清剿)';
    const st = this.sharedState;

    bodyEl.innerHTML = `
      <div class="os-scroll-page">
        <div class="gw-banner ${st.registryCleaned ? 'ok' : 'warn'}">
          ${st.registryCleaned
            ? '✅ 系统注册表与计划任务持久化木马钩子已全部净化！现在前往【💻 安全取证终端】执行 kill 不会再被守护复活！'
            : '⚠️ 警告：木马绑定了自启守护钩子！请对照邮箱草稿箱白名单与 Hex 解码线索，仅勾选【2 项恶意无签名持久化条目】点击清除（切勿误删合法签名系统项）！'}
        </div>

        <div class="reg-list">
          ${this.caseInst.registryItems.map((it) => `
            <label class="reg-item ${st.registryCleaned && it.malicious ? 'purged-item' : ''}">
              <input type="checkbox" class="reg-chk" value="${it.id}" ${this.selectedRegIds.has(it.id) ? 'checked' : ''} ${st.registryCleaned ? 'disabled' : ''} />
              <div class="reg-body">
                <div class="reg-top">
                  <strong>${this.escapeHtml(it.name)}</strong>
                  <span class="reg-loc">${this.escapeHtml(it.location)}</span>
                </div>
                <div class="reg-sig ${it.malicious ? 'sig-bad' : 'sig-ok'}">签名验证：${this.escapeHtml(it.signer)}</div>
                <div class="reg-desc">${this.escapeHtml(it.desc)}</div>
              </div>
            </label>
          `).join('')}
        </div>

        ${!st.registryCleaned ? `
          <div class="gw-actions">
            <button class="os-danger-btn" id="btnPurgeReg">🧹 彻底清除选中的持久化钩子</button>
            <span class="lock-error" id="regErr"></span>
          </div>
        ` : ''}
      </div>
    `;

    bodyEl.querySelectorAll('.reg-chk').forEach((chk) => {
      chk.onchange = () => {
        if (chk.checked) this.selectedRegIds.add(chk.value);
        else this.selectedRegIds.delete(chk.value);
      };
    });

    const purgeBtn = bodyEl.querySelector('#btnPurgeReg');
    if (purgeBtn) {
      purgeBtn.onclick = () => {
        const errEl = bodyEl.querySelector('#regErr');
        const picked = this.caseInst.registryItems.filter((it) => this.selectedRegIds.has(it.id));
        const hasInnocent = picked.some((it) => !it.malicious);
        const malCount = picked.filter((it) => it.malicious).length;

        if (hasInnocent) {
          errEl.textContent = '❌ 危险操作已拦截：你勾选了拥有官方数字签名的正常系统服务，误删会导致系统崩溃！';
          this.triggerMistake('误选删除正常签名注册表启动项');
          return;
        }
        if (malCount < 2) {
          errEl.textContent = '⚠️ 尚未选全！系统中共有 2 处无签名的恶意自启/计划任务钩子需要同时清除。';
          sound.error();
          return;
        }

        sound.unlock();
        this.sharedState.registryCleaned = true;
        this.refreshBadges();
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('clean_registry');
        this.emitClue('clue_reg_clean', '注册表与计划任务双钩子已清除', '已移除 NvDisplaySync_xm.dll 与 Task_AutoWipe_30m，现在可在终端彻底 kill 木马进程！', '主机加固');
        this.renderRegEditApp(titleEl, bodyEl);
      };
    }
  }

  // ==================== ENCRYPTED VAULT ====================
  renderVaultApp(titleEl, bodyEl, preserveInput = false) {
    titleEl.textContent = '🔐 加密证据包 — 真相备份_LOCKED.vault';
    const st = this.sharedState;
    const p = this.caseInst.params;

    if (!st.vaultUnlocked) {
      const prevVal = preserveInput ? (bodyEl.querySelector('#vaultInput')?.value || '') : '';
      bodyEl.innerHTML = `
        <div class="os-scroll-page center-scroll">
          <div class="lock-panel">
            <div class="lock-icon">🗄️</div>
            <h3>AES-256 司法取证证据箱</h3>
            <p class="lock-hint">请输入 9 位复合提取密钥（格式：<code>${p.culprit.vaultPrefix}-XXXX</code>）</p>
            <p class="lock-subhint">（前半段在邮箱【加密归档箱】，后4位数字需在【内网浏览器 -> onion://xm-dropzone】结合【密码解码工作台】凯撒 -3 破译！）</p>
            <div class="lock-form">
              <input type="text" id="vaultInput" class="pin-input wide" placeholder="如 ${p.culprit.vaultPrefix}-0000" value="${this.escapeHtml(prevVal)}" />
              <button class="os-primary-btn" id="btnUnlockVault">解密证据箱</button>
            </div>
            ${st.archiveUnlocked && st.darknetCracked ? `
              <div class="quick-chip-row">
                <button type="button" class="cmd-chip" id="btnQuickVault">⚡ 一键拼合填入已破译密钥 (${p.vaultPass})</button>
              </div>
            ` : ''}
            <div class="lock-error" id="vaultErr"></div>
          </div>
        </div>
      `;
      const inp = bodyEl.querySelector('#vaultInput');
      const err = bodyEl.querySelector('#vaultErr');
      const normVault = (s) => String(s || '').trim().toUpperCase().replace(/[\s_-]+/g, '');
      const tryOpen = () => {
        if (normVault(inp.value) === normVault(p.vaultPass)) {
          sound.unlock();
          this.sharedState.vaultUnlocked = true;
          this.refreshBadges();
          if (this.cb.onSyncEvent) this.cb.onSyncEvent('unlock_vault');
          this.emitClue('clue_vault_opened', `真相备份保险箱已解密 (${p.vaultPass})`, `已获取 ${p.culprit.title}${p.culprit.name} 12.5 BTC 链上转账哈希与供应链后门完整司法证据包！`, '终极铁证');
          this.renderVaultApp(titleEl, bodyEl, false);
        } else {
          err.textContent = '❌ 提取密钥错误！请确认已解锁邮箱【加密归档箱】并用凯撒 -3 破译暗网后4位密码。';
          this.triggerMistake('桌面 .vault 保险箱密码错误');
        }
      };
      bodyEl.querySelector('#btnUnlockVault').onclick = tryOpen;
      inp.onkeydown = (e) => { if (e.key === 'Enter') tryOpen(); };
      const qv = bodyEl.querySelector('#btnQuickVault');
      if (qv) {
        qv.onclick = () => {
          sound.click();
          inp.value = p.vaultPass;
          tryOpen();
        };
      }
      return;
    }

    bodyEl.innerHTML = `
      <div class="os-scroll-page">
        <div class="vault-unlocked">
          <div class="vault-badge">✅ 司法哈希校验通过 · 电子证据链完整有效</div>
          <h3>📂 林小华封存的三大核心罪证清单：</h3>
          <div class="evidence-grid">
            <div class="ev-box">
              <h4>1. Git 特权强行合入日志</h4>
              <p>提交账号：<code>${p.culprit.alias} (${p.culprit.title} · ${p.culprit.name} ${p.culprit.empId})</code><br>操作：绕过双人代码审核，向金融供应链更新包注入私钥外泄后门。</p>
            </div>
            <div class="ev-box">
              <h4>2. 暗网雇凶 BTC 链上流水</h4>
              <p>买凶内鬼 <strong>${p.culprit.name}</strong> 于 22:28 向黑客「消名」托管地址转入 <strong>12.5 BTC</strong>，要求销毁林小华终端证据。</p>
            </div>
            <div class="ev-box">
              <h4>3. 林小华安全屋联络口令</h4>
              <p>当事人林小华已携冷备份安全抵达市网安支队指定保护点：<strong>城南7号安全屋</strong>，等待侦探 Jiba 完成终端加固并提交 7 项结案报告！</p>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== SYSTEM & PORT MONITOR ====================
  renderSysMonApp(titleEl, bodyEl) {
    titleEl.textContent = '📊 系统进程、持久钩子与边界端口实时监控器';
    const st = this.sharedState;
    const p = this.caseInst.params;

    bodyEl.innerHTML = `
      <div class="os-scroll-page">
        <div class="sysmon-cards">
          <div class="sys-card ${st.wiperKilled ? 'ok' : 'danger'}">
            <div class="sys-card-lbl">木马进程状态</div>
            <div class="sys-card-val">${st.wiperKilled ? '已彻底粉碎' : `PID ${p.wiperPid} 运行中`}</div>
            <div class="sys-card-sub">进程：<code>xm_eraser_d.exe</code> (${st.registryCleaned ? '守护已解除' : '受注册表守护!'})</div>
          </div>
          <div class="sys-card ${st.vulnPatched ? 'ok' : 'warn'}">
            <div class="sys-card-lbl">本地高危端口</div>
            <div class="sys-card-val">${st.vulnPatched ? `端口 ${p.vulnPort} 已修补` : `端口 ${p.vulnPort} 暴露中`}</div>
            <div class="sys-card-sub">服务：<code>FileSyncd v2.4.1</code> (${p.vulnCve})</div>
          </div>
          <div class="sys-card ${st.firewallBlocked ? 'ok' : 'warn'}">
            <div class="sys-card-lbl">边界网关防火墙</div>
            <div class="sys-card-val">${st.firewallBlocked ? 'C2与隧道已阻断' : '出站未设防'}</div>
            <div class="sys-card-sub">目标：<code>${p.c2Ip}</code> / <code>${p.dnsTunnel}</code></div>
          </div>
        </div>

        <table class="sys-table">
          <thead>
            <tr>
              <th>PID</th>
              <th>映像名称</th>
              <th>监听/外连</th>
              <th>安全诊断</th>
            </tr>
          </thead>
          <tbody>
            <tr class="${st.wiperKilled ? 'row-safe' : 'row-danger'}">
              <td><code>${p.wiperPid}</code></td>
              <td><code>xm_eraser_d.exe</code></td>
              <td>外连 <code>${p.c2Ip}:443</code></td>
              <td>${st.wiperKilled ? '✅ 已终止' : '☣️ 擦除木马（清注册表后用 kill 清除）'}</td>
            </tr>
            <tr class="${st.vulnPatched ? 'row-safe' : 'row-warn'}">
              <td><code>1820</code></td>
              <td><code>FileSyncd.exe</code></td>
              <td>本地 <code>127.0.0.1:${p.vulnPort}</code></td>
              <td>${st.vulnPatched ? '✅ 已热修补' : `⚠️ 存在 "../" 路径遍历漏洞 (${p.vulnCve})`}</td>
            </tr>
            <tr>
              <td><code>0912</code></td>
              <td><code>HuaMailGuard.exe</code></td>
              <td>本地 <code>127.0.0.1:1143</code></td>
              <td>正常服务</td>
            </tr>
          </tbody>
        </table>

        <div class="sysmon-bottom">
          <span>💡 标准应急顺序：①【注册表与启动项】清双钩子 ➔ ②【内网浏览器】封网关 ➔ ③【安全终端】执行 kill 与 patch！</span>
          <button class="os-primary-btn" id="btnJumpTerminal">💻 打开安全取证终端</button>
        </div>
      </div>
    `;

    bodyEl.querySelector('#btnJumpTerminal').onclick = () => {
      sound.click();
      this.openApp('terminal');
    };
  }

  // ==================== SECURITY TERMINAL ====================
  renderTerminalApp(titleEl, bodyEl, preserveInput = false) {
    titleEl.textContent = '💻 安全取证终端 (XiaohuaOS Forensic CLI)';
    const st = this.sharedState;
    const p = this.caseInst.params;
    const prevCmd = preserveInput ? (bodyEl.querySelector('#termCmdInput')?.value || '') : '';

    bodyEl.innerHTML = `
      <div class="terminal-wrap">
        <div class="terminal-status-strip">
          <span class="t-pill ${st.registryCleaned ? 'done' : ''}">
            ${st.registryCleaned ? '✅ 注册表已净化' : '🧬 待清理注册表钩子'}
          </span>
          <span class="t-pill ${st.wiperKilled ? 'done' : ''}">
            ${st.wiperKilled ? `✅ 木马 PID ${p.wiperPid} 已清除` : `☣️ 待清除木马 PID ${p.wiperPid}`}
          </span>
          <span class="t-pill ${st.vulnPatched ? 'done' : ''}">
            ${st.vulnPatched ? `✅ 端口 ${p.vulnPort} 已修补` : `🛠️ 待修补端口 ${p.vulnPort}`}
          </span>
          <span class="t-pill ${st.tracerouteDone ? 'done' : ''}">
            ${st.tracerouteDone ? '✅ 暗网真实坐标已锁定' : (this.caseInst.modeConfig.requireTraceroute ? '⚡ 大师必做: 暗网反向溯源' : '🎯 进阶加分: 暗网溯源')}
          </span>
        </div>

        <div class="terminal-output" id="termOutBox">
          ${this.terminalLogs.map((l) => `<div class="term-line">${this.escapeHtml(l)}</div>`).join('')}
        </div>

        <div class="terminal-quick-chips">
          <span class="chip-lbl">触控快捷指令：</span>
          <button class="cmd-chip" data-cmd="help" data-auto="1">help</button>
          <button class="cmd-chip" data-cmd="ps" data-auto="1">ps</button>
          <button class="cmd-chip" data-cmd="decode ${p.killTokenB64}" data-auto="1">decode ${p.killTokenB64}</button>
          <button class="cmd-chip" data-cmd="kill ${p.wiperPid} ${p.killToken}" data-auto="1">⚡ kill ${p.wiperPid} ${p.killToken}</button>
          <button class="cmd-chip" data-cmd="patch --port ${p.vulnPort} --cve ${p.vulnCve}" data-auto="1">⚡ patch --port ${p.vulnPort} --cve ${p.vulnCve}</button>
          <button class="cmd-chip" data-cmd="traceroute --deanonymize ${p.c2Ip}" data-auto="1">🛰️ traceroute --deanonymize ${p.c2Ip}</button>
        </div>

        <div class="terminal-input-row">
          <span class="term-prompt">jiba@xiaohua-pc:~#</span>
          <input type="text" id="termCmdInput" class="term-input" placeholder="输入命令或直接点上方快捷芯片..." value="${this.escapeHtml(prevCmd)}" autocomplete="off" />
          <button class="os-primary-btn" id="btnRunCmd">执行</button>
        </div>
      </div>
    `;

    const outBox = bodyEl.querySelector('#termOutBox');
    outBox.scrollTop = outBox.scrollHeight;

    const inp = bodyEl.querySelector('#termCmdInput');
    const exec = () => {
      const raw = inp.value.trim();
      if (!raw) return;
      inp.value = '';
      this.handleTerminalCommand(raw);
      this.renderTerminalApp(titleEl, bodyEl, false);
    };

    bodyEl.querySelector('#btnRunCmd').onclick = exec;
    inp.onkeydown = (e) => { if (e.key === 'Enter') exec(); };

    bodyEl.querySelectorAll('.cmd-chip').forEach((chip) => {
      chip.onclick = () => {
        sound.click();
        inp.value = chip.dataset.cmd;
        if (chip.dataset.auto === '1') {
          exec();
        } else {
          inp.focus();
        }
      };
    });
  }

  handleTerminalCommand(raw) {
    const p = this.caseInst.params;
    this.terminalLogs.push(`jiba@xiaohua-pc:~# ${raw}`);
    const parts = raw.trim().split(/\s+/);
    const cmd = parts[0].toLowerCase();

    if (cmd === 'help') {
      sound.terminalBeep();
      this.terminalLogs.push(
        '支持的取证与加固命令：',
        '  ps                                        列出高危进程与端口状态',
        '  decode <Base64字符串>                      解码消名留下的 Base64 根除掩码',
        `  kill <PID> <根除掩码>                      终止木马进程 (需先清理注册表钩子!)`,
        `  patch --port <端口号> --cve <CVE编号>      热修补本地漏洞服务`,
        `  traceroute --deanonymize <黑客C2_IP>       暗网多跳剥离反向溯源消名真实窝点`,
        '  clear                                     清空屏幕'
      );
      return;
    }

    if (cmd === 'clear') {
      this.terminalLogs = ['终端日志已清空。'];
      return;
    }

    if (cmd === 'ps' || cmd === 'netstat') {
      sound.terminalBeep();
      this.terminalLogs.push(
        `PID ${p.wiperPid}  xm_eraser_d.exe   [${this.sharedState.wiperKilled ? 'KILLED' : 'RUNNING - SYSTEM'}] -> ${p.c2Ip}:443`,
        `PID 1820  FileSyncd.exe     [${this.sharedState.vulnPatched ? 'PATCHED' : `VULNERABLE (${p.vulnCve}) - PORT ${p.vulnPort}`}]`,
        `REGISTRY  PersistenceHooks  [${this.sharedState.registryCleaned ? 'CLEANED' : 'ACTIVE - NvDisplaySync_xm.dll & Task_AutoWipe_30m'}]`
      );
      return;
    }

    if (cmd === 'decode') {
      const b64 = parts[1] || '';
      try {
        const decoded = atob(b64);
        sound.clueFound();
        this.terminalLogs.push(`[DECODE SUCCESS] 明文根除掩码为: ${decoded}`);
      } catch (_) {
        sound.error();
        this.terminalLogs.push('[ERROR] Base64 解码失败，请检查字符串是否完整。');
      }
      return;
    }

    if (cmd === 'kill') {
      const pid = parts[1];
      const token = parts[2];
      if (!this.sharedState.registryCleaned) {
        this.terminalLogs.push(
          `[WATCHDOG BLOCKED] 警告：注册表与计划任务自启钩子仍在生效！进程 ${p.wiperPid} 被守护瞬间拉起！`,
          '👉 请先打开桌面【🧬 注册表与启动项】清除 2 个恶意持久化钩子后再执行 kill！'
        );
        this.triggerMistake('未清理注册表守护钩子前尝试强杀木马');
        return;
      }
      if (pid === p.wiperPid && token === p.killToken) {
        sound.unlock();
        this.sharedState.wiperKilled = true;
        this.refreshBadges();
        this.terminalLogs.push(
          `[SUCCESS] 根除掩码 ${p.killToken} 校验通过！`,
          `[SUCCESS] 恶意全盘擦除守护进程 xm_eraser_d.exe (PID ${p.wiperPid}) 已被永久粉碎！`
        );
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('kill_wiper');
        this.emitClue('clue_wiper_dead', `木马进程 PID ${p.wiperPid} 已粉碎`, '已通过掩码终止黑客消名的全盘擦除木马。', '终端加固');
      } else {
        this.terminalLogs.push(`[ACCESS DENIED] PID 或根除掩码不正确！正确用法: kill ${p.wiperPid} <解码后的掩码>`);
        this.triggerMistake('终端 kill 命令参数错误');
      }
      return;
    }

    if (cmd === 'patch') {
      const portIdx = parts.indexOf('--port');
      const cveIdx = parts.indexOf('--cve');
      const portVal = portIdx !== -1 ? parts[portIdx + 1] : '';
      const cveVal = (cveIdx !== -1 ? (parts[cveIdx + 1] || '') : '').toUpperCase();

      if (portVal === p.vulnPort && cveVal === p.vulnCve.toUpperCase()) {
        sound.unlock();
        this.sharedState.vulnPatched = true;
        this.refreshBadges();
        this.terminalLogs.push(
          `[HOTPATCH APPLIED] 正在为本地端口 ${p.vulnPort} (FileSyncd) 应用安全补丁 ${p.vulnCve}...`,
          '[SUCCESS] 目录跨越 "../" 过滤规则已生效，SYSTEM 命令注入通道已彻底封死！'
        );
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('patch_vuln');
        this.emitClue('clue_patched', `高危漏洞 ${p.vulnCve} 已热修补`, `本地端口 ${p.vulnPort} FileSyncd 提权漏洞已完成加固。`, '终端加固');
      } else {
        this.terminalLogs.push('[PATCH FAILED] 端口号或 CVE 编号不匹配！请核查白板端口与书架《CVE安全漏洞手册》。');
        this.triggerMistake('终端 patch 漏洞编号或端口错误');
      }
      return;
    }

    if (cmd === 'traceroute') {
      const flag = parts[1];
      const ip = parts[2];
      if (!this.sharedState.firewallBlocked || !this.sharedState.vulnPatched) {
        this.terminalLogs.push(
          '[TRACE ABORTED] 执行暗网反向剥离前，必须先完成【网关防火墙阻断】与【本地漏洞修补】！'
        );
        sound.error();
        return;
      }
      if (flag === '--deanonymize' && ip === p.c2Ip) {
        sound.unlock();
        this.sharedState.tracerouteDone = true;
        this.refreshBadges();
        this.terminalLogs.push(
          `[TOR DE-ANONYMIZER] 正在对黑客 C2 跳板 ${p.c2Ip} 发起时序指纹反向剥离...`,
          '  Hop #1: 185.220.101.47 (Tor Exit Relay) ... 剥离成功',
          '  Hop #2: 94.142.241.112 (Encrypted Bridge) ... 载荷关联匹配',
          '  Hop #3: 218.75.140.29  [实体窝点锁定：东海市北郊废弃冷链园 B-17 机房 — 黑客「消名」本尊终端！]',
          '🏆 [TRUE TRACE COMPLETE] 已成功锁定幽灵黑客「消名」线下物理坐标并同步网警抓捕组！'
        );
        if (this.cb.onSyncEvent) this.cb.onSyncEvent('traceroute_done');
        this.emitClue('clue_xiaoming_traced', '暗网溯源成功：锁定消名实体机房！', '通过时序剥离锁定消名藏身于北郊冷链园 B-17 机房，达成真结局条件！', '传奇溯源');
      } else {
        this.terminalLogs.push(`用法错误！示例: traceroute --deanonymize ${p.c2Ip}`);
        sound.error();
      }
      return;
    }

    sound.error();
    this.terminalLogs.push(`未知指令 "${cmd}"。输入 help 查看支持的命令。`);
  }

  // ==================== DETECTIVE JIBA 7-QUESTION CASE SOLVER ====================
  renderSolverApp(titleEl, bodyEl) {
    titleEl.textContent = '🕵️ 侦探 Jiba 终极结案报告系统 (十幕技术闭环 + 7项真相核验)';
    const st = this.sharedState;
    const draft = st.deductionDraft;
    const reqTrace = this.caseInst.modeConfig.requireTraceroute;

    const checks = [
      { ok: st.firewallBlocked, label: '网关防火墙封堵 (浏览器)' },
      { ok: st.codeDiffAudited, label: '源码双铁证审计 (浏览器)' },
      { ok: st.registryCleaned, label: '注册表双钩子清剿' },
      { ok: st.wiperKilled, label: `粉碎擦除木马 (PID ${this.caseInst.params.wiperPid})` },
      { ok: st.vulnPatched, label: `修补本地漏洞 (${this.caseInst.params.vulnCve})` },
      { ok: st.vaultUnlocked, label: '解密桌面 .vault 终极证据箱' }
    ];
    if (reqTrace) {
      checks.push({ ok: st.tracerouteDone, label: '⚡ 大师必做：终端暗网反向溯源' });
    }

    bodyEl.innerHTML = `
      <div class="solver-wrap">
        <div class="solver-prereq-grid">
          ${checks.map((c) => `
            <div class="prereq-item ${c.ok ? 'ok' : 'pending'}">
              ${c.ok ? '✅' : '⏳'} ${this.escapeHtml(c.label)}
            </div>
          `).join('')}
        </div>

        <div class="solver-questions">
          ${Object.entries(this.caseInst.deductionOptions).map(([key, cfg]) => `
            <div class="solver-q-block">
              <label>${this.escapeHtml(cfg.label)}</label>
              <select class="solver-select" data-qkey="${key}">
                ${cfg.options.map((opt) => `
                  <option value="${opt.value}" ${draft[key] === opt.value ? 'selected' : ''}>
                    ${this.escapeHtml(opt.text)}
                  </option>
                `).join('')}
              </select>
            </div>
          `).join('')}
        </div>

        <div class="solver-footer">
          <div class="solver-feedback" id="solverFeedback">
            💡 你和联机搭档的选择会实时同步。完成上方全部技术处置并选对 7 道核心真相即可完美结案！
          </div>
          <button class="os-primary-btn big-submit-btn" id="btnSubmitCase">🚨 提交终极结案报告 · 锁定全部真相</button>
        </div>
      </div>
    `;

    bodyEl.querySelectorAll('.solver-select').forEach((sel) => {
      sel.onchange = () => {
        sound.click();
        const key = sel.dataset.qkey;
        this.sharedState.deductionDraft[key] = sel.value;
        if (this.cb.onSyncEvent) {
          this.cb.onSyncEvent('update_deduction', { draft: this.sharedState.deductionDraft });
        }
      };
    });

    bodyEl.querySelector('#btnSubmitCase').onclick = () => {
      const fb = bodyEl.querySelector('#solverFeedback');
      const missingTech = checks.filter((c) => !c.ok);
      if (missingTech.length > 0) {
        this.triggerMistake('未完成全部技术加固前置项提交结案');
        fb.innerHTML = `<span class="danger-txt">❌ 尚有 ${missingTech.length} 项技术取证/加固未完成（上方黄色⏳项），请全部完成后再提交！</span>`;
        return;
      }

      const d = this.sharedState.deductionDraft;
      let wrongCount = 0;
      for (const [k, cfg] of Object.entries(this.caseInst.deductionOptions)) {
        if (d[k] !== cfg.correct) wrongCount++;
      }

      if (wrongCount > 0) {
        this.triggerMistake(`结案报告存在 ${wrongCount} 处错误推理`);
        fb.innerHTML = `<span class="danger-txt">❌ 司法核验未通过：当前有 <strong>${wrongCount}</strong> 道推理结论不准确，请结合证据再次核对！</span>`;
        return;
      }

      sound.victory();
      if (this.cb.onCaseSolved) this.cb.onCaseSolved();
    };
  }

  formatEmailBody(text) {
    return this.escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
  }

  escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
