// 《消名档案：小华的终端》— 完整十幕长流程剧本生成器 & 四大游戏模式定义

export const GAME_MODES = {
  story: {
    id: 'story',
    badge: '经典长流程',
    name: '🕵️ 深度探案模式',
    timeLimitSec: 30 * 60,
    allowHints: true,
    mistakePenaltySec: 0,
    liveAttacks: false,
    requireTraceroute: false,
    shortDesc: '30分钟完整十幕推理解谜：勘查11处3D物证、深挖6大邮箱分区、网关防火墙、源码审计、注册表清剿与终端修补。'
  },
  duel: {
    id: 'duel',
    badge: '新增模式 1',
    name: '🔥 消名在线·攻防对抗',
    timeLimitSec: 30 * 60,
    allowHints: true,
    mistakePenaltySec: 30,
    liveAttacks: true,
    requireTraceroute: false,
    shortDesc: '黑客「消名」实时在线反扑！调查途中将遭遇远程拉闸断电、锁屏干扰与防火墙冲撞，需双人配合输入动态反制码拦截！'
  },
  random: {
    id: 'random',
    badge: '新增模式 2',
    name: '🎲 动态随机·无限迷局',
    timeLimitSec: 30 * 60,
    allowHints: true,
    mistakePenaltySec: 20,
    liveAttacks: false,
    requireTraceroute: false,
    shortDesc: '拒绝背板！每局动态随机生成工牌PIN码、抽屉密码、归档密钥、木马PID、攻击端口、CVE编号乃至幕后买凶真凶身份！'
  },
  master: {
    id: 'master',
    badge: '新增模式 3',
    name: '⚡ 绝命盲盒·高压大师',
    timeLimitSec: 20 * 60,
    allowHints: false,
    mistakePenaltySec: 60,
    liveAttacks: true,
    requireTraceroute: true,
    shortDesc: '20分钟极限沙漏 + 禁用思路提示 + 失误罚扣60秒 + 消名实时反扑 + 必须额外执行暗网反向溯源揪出「消名」本尊真结局！'
  }
};

// Deterministic PRNG so solo & 2-player co-op share identical randomized puzzles
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toHex(str) {
  return Array.from(str)
    .map((c) => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

function caesarShift(str, shift) {
  return str.replace(/[A-Z0-9]/g, (ch) => {
    if (ch >= 'A' && ch <= 'Z') {
      return String.fromCharCode(((ch.charCodeAt(0) - 65 + shift + 26) % 26) + 65);
    }
    if (ch >= '0' && ch <= '9') {
      return String.fromCharCode(((ch.charCodeAt(0) - 48 + shift + 10) % 10) + 48);
    }
    return ch;
  });
}

const CULPRIT_PROFILES = [
  {
    key: 'vp_zhaoming',
    name: '赵铭',
    title: '研发副总裁',
    empId: 'NS-0002',
    alias: 'ZM_Director',
    vaultPrefix: 'ZHAO',
    motiveText: '研发副总裁赵铭 —— 为掩盖自己在金融供应链更新包植入静默远控后门的罪行，重金雇佣「消名」销毁小华电脑铁证'
  },
  {
    key: 'sec_zhouhai',
    name: '周海',
    title: '首席安全官(CSO)',
    empId: 'NS-0005',
    alias: 'ZH_Sentinel',
    vaultPrefix: 'ZHOU',
    motiveText: '首席安全官周海 —— 暗中向境外灰产倒卖企业客户私钥并在组件留后门，雇佣「消名」灭迹嫁祸研发组'
  },
  {
    key: 'arch_luyuan',
    name: '陆远',
    title: '核心架构师',
    empId: 'NS-0009',
    alias: 'LY_Architect',
    vaultPrefix: 'LUYN',
    motiveText: '核心架构师陆远 —— 私自篡改底层构建签名窃取交易所接口权限，察觉被小华发现后雇佣「消名」全盘擦除证据'
  }
];

export function buildCaseInstance(seed = 100000, gameMode = 'story') {
  const isRandom = gameMode === 'random';
  const rng = mulberry32(Number(seed) || 100000);
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];

  // Core Parameters (Canonical in story/duel/master; Dynamic in random mode!)
  const empSuffix = isRandom ? String(Math.floor(rng() * 80) + 15) : '73';
  const catMonthNum = isRandom ? Math.floor(rng() * 11) + 1 : 8;
  const catMonthStr = String(catMonthNum).padStart(2, '0');
  const mailPin = `${empSuffix}${catMonthStr}`;

  const drawerCode = isRandom ? pick(['318', '527', '642', '839', '715']) : '419';
  const routerPass = isRandom ? `GW-${Math.floor(rng() * 8000) + 1200}` : 'GW-7390';

  const archivePrefix = isRandom ? pick(['XM49', 'ER82', 'GH37', 'VD64']) : 'XM49';
  const verDigits = isRandom ? String(Math.floor(rng() * 7000) + 1200) : '2615';
  const verFormatted = `v${verDigits.split('').join('.')}`;
  const archiveKey = `${archivePrefix}${verDigits}`;

  const wiperPid = isRandom ? String(pick([3812, 4096, 5520, 6144, 7280])) : '4096';
  const vulnPort = isRandom ? pick(['7443', '8443', '9443']) : '9443';
  const vulnCve = isRandom
    ? pick(['CVE-2026-4419', 'CVE-2026-5107', 'CVE-2026-7392'])
    : 'CVE-2026-4419';
  const c2Ip = isRandom
    ? pick(['185.220.101.47', '91.134.208.19', '45.155.205.88'])
    : '185.220.101.47';
  const dnsTunnel = 'tunnel.xm-void.net';

  const killToken = isRandom ? pick(['VK_7709', 'ER_5512', 'XM_9034', 'KL_3381']) : 'VK_7709';
  const killTokenB64 = typeof btoa === 'function'
    ? btoa(killToken)
    : Buffer.from(killToken).toString('base64');

  const culprit = isRandom ? pick(CULPRIT_PROFILES) : CULPRIT_PROFILES[0];
  const vaultSuffix = isRandom ? String(Math.floor(rng() * 8000) + 1100) : '0412';
  const vaultPass = `${culprit.vaultPrefix}-${vaultSuffix}`;

  // Darknet Caesar challenge: shift +3 on alphanumeric
  const darknetPlain = `KEY${vaultSuffix}`;
  const darknetCipher = caesarShift(darknetPlain, 3);

  // Hex payload in Darknet Intercept Email #12
  const hexSecretPlain = `DNS=${dnsTunnel}|REG=NvDisplaySync_xm.dll`;
  const hexSecretEncoded = toHex(hexSecretPlain);

  const cveCatalog = [
    {
      id: 'CVE-2026-1082',
      desc: '家用路由器 WAN 口 8080 弱口令远程溢出（需 WAN 口暴露公网且未拔网线）'
    },
    {
      id: 'CVE-2026-2904',
      desc: 'BlueTooth 近场蓝牙音频协议栈内核提权（需台式机具备蓝牙硬件）'
    },
    {
      id: vulnCve,
      isTarget: true,
      desc: `NovaSec FileSyncd (<= v2.4.1) 本地端口 ${vulnPort} 未授权 "../" 路径遍历与命令注入提权漏洞`
    },
    {
      id: 'CVE-2026-8831',
      desc: 'MySQL 公网 Web 数据库后台 3306 端口 SQL 盲注漏洞'
    }
  ];

  const roomClues = {
    pc_desk: {
      id: 'pc_desk',
      name: '小华的双屏电脑工作站',
      subtitle: '进入电脑桌面 (XiaohuaOS v4.5)',
      action: 'enter_pc'
    },
    sticky_note: {
      id: 'clue_sticky_pin',
      name: '显示器边框上的黄色便利贴',
      category: '书桌物证 #01',
      title: '显示器便利贴：邮箱 PIN 锁规则',
      body: `
        <div class="prop-card sticky-style">
          <div class="prop-tag">物证 #E-01 · 手写便利贴</div>
          <h3>📝 林小华的防忘备忘贴</h3>
          <p class="handwriting">
            “记一下电脑里<strong>【华信邮箱 MailBox】</strong>的 4 位安全锁 PIN 码：<br>
            <span class="hl-amber">【我的公司工号最后两位】</span> + <span class="hl-amber">【我家橘猫‘团子’的出生月份（两位数）】</span>。<br>
            另外，网关口令卡我锁进<strong>书桌右下角的铁皮密码抽屉</strong>了！”
          </p>
        </div>
      `,
      clueSummary: '邮箱4位PIN码 = 工号后两位 + 橘猫出生月份(两位数)；路由器口令锁在桌下铁皮抽屉。'
    },
    id_badge: {
      id: 'clue_id_badge',
      name: '桌角的 NovaSec 员工工牌',
      category: '身份物证 #02',
      title: `林小华员工工牌 (NS-20${empSuffix})`,
      body: `
        <div class="prop-card badge-style">
          <div class="prop-tag">物证 #E-02 · NovaSec 门禁工牌</div>
          <div class="id-card-layout">
            <div class="id-avatar">👨‍💻</div>
            <div class="id-details">
              <h4>NOVA-SEC 安全实验室 · 正式员工卡</h4>
              <p><strong>姓名：</strong>林小华 (Lin Xiaohua)</p>
              <p><strong>部门：</strong>终端同步组件研发组</p>
              <p><strong>工号：</strong><span class="hl-cyan">NS-20${empSuffix}</span></p>
              <p><strong>企业官方域名：</strong><code>@novasec.cn</code></p>
            </div>
          </div>
          <p class="prop-note">💡 侦探批注：工号最后两位为 <strong>${empSuffix}</strong>；公司唯一真实邮箱域名为 <code>novasec.cn</code>。</p>
        </div>
      `,
      clueSummary: `林小华工号 NS-20${empSuffix}（后两位 ${empSuffix}）；公司真实官方域名为 @novasec.cn。`
    },
    wall_calendar: {
      id: 'clue_cat_calendar',
      name: '墙上的橘猫照片与2026年挂历',
      category: '墙面物证 #03',
      title: '拍立得照片：橘猫“团子”与日程标记',
      body: `
        <div class="prop-card photo-style">
          <div class="prop-tag">物证 #E-03 · 照片墙与挂历</div>
          <h3>🐱 拍立得照片背面手写字迹</h3>
          <p class="handwriting">
            “我家小橘猫<strong>『团子』</strong>周岁留念！它是 <span class="hl-cyan">${catMonthNum}月 (${catMonthStr}月)</span> 出生的小家伙~”
          </p>
          <hr class="subtle-hr">
          <h4>📅 2026年11月挂历红笔圈注：</h4>
          <ul>
            <li><strong>11月20日：</strong>私下向安全审计组苏晴提交供应链异常代码比对</li>
            <li><strong>11月24日（案发夜）：</strong>严查本机调试组件 <code>FileSyncd</code> 权限，警惕外部伪造邮件！</li>
          </ul>
        </div>
      `,
      clueSummary: `橘猫“团子”是 ${catMonthStr} 月出生！结合工号后两位(${empSuffix})，华信邮箱 PIN 码为 ${mailPin}。`
    },
    whiteboard: {
      id: 'clue_whiteboard',
      name: '墙面研发战术白板',
      category: '墙面物证 #04',
      title: '白板草图：本地同步服务架构与应急留言',
      body: `
        <div class="prop-card board-style">
          <div class="prop-tag">物证 #E-04 · 研发排查白板</div>
          <h3>📋 小华失联前画下的排查草图</h3>
          <pre class="mono-diagram">
[钓鱼诱饵脚本] ---> 攻击本机服务 FileSyncd (v2.4.1)
                         │
                 本地监听端口: ${vulnPort} (HTTPS API)
                         │
         高危代码缺陷: 未过滤 "../" 目录跨越拼接！
          </pre>
          <p class="handwriting">
            “黑客<strong>『消名』</strong>不仅启动了擦除进程，还在<strong>注册表和计划任务</strong>埋了守护钩子，并在网关开了隐蔽 DNS 隧道！<br>
            侦探若看到此板：请依次排查<strong>【华信邮箱】->【内网浏览器(网关与代码台)】->【注册表取证器】->【安全终端】</strong>！”
          </p>
        </div>
      `,
      clueSummary: `本地服务 FileSyncd 监听端口 ${vulnPort} 存在 "../" 路径遍历缺陷；清除木马前需先清理注册表持久化并封堵网关防火墙。`
    },
    router_box: {
      id: 'clue_router',
      name: '角落闪烁红灯的千兆路由器',
      category: '硬件物证 #05',
      title: '千兆边界路由器硬件面板',
      body: `
        <div class="prop-card router-style">
          <div class="prop-tag">物证 #E-05 · 边界路由器诊断</div>
          <h3>📡 硬件状态（WAN 网线已于 23:47 物理拔除）</h3>
          <ul class="mono-list">
            <li><strong>内网网关后台地址：</strong><code>http://192.168.50.1</code>（可在电脑【内网浏览器】打开）</li>
            <li><strong>外部主动入站拦截：</strong>100% 阻断（外网无法直接扫描入站，主机亦无蓝牙模块）</li>
            <li><strong>断网前异常出站连接：</strong><code>192.168.50.14 -> ${c2Ip}:443</code></li>
            <li><strong>网关管理员密码：</strong>贴纸已撕毁（小华备注：锁在书桌下方的三位密码铁皮抽屉里）</li>
          </ul>
        </div>
      `,
      clueSummary: `网关后台为 192.168.50.1（口令在桌下密码抽屉）；主机拦截入站且无蓝牙，断网前外连黑客 C2：${c2Ip}。`
    },
    cipher_book: {
      id: 'clue_vuln_book',
      name: '书架上的《安全漏洞编号与密码学手册》',
      category: '书架物证 #06',
      title: '权威图鉴：2026 CVE 漏洞特征与密码学速查',
      body: `
        <div class="prop-card book-style">
          <div class="prop-tag">物证 #E-06 · 侦探工具书</div>
          <h3>📖 第一章：2026 终端高危 CVE 漏洞编号核对表</h3>
          <div class="cve-table">
            ${cveCatalog.map((c) => `
              <div class="cve-row ${c.isTarget ? 'highlight-row' : ''}">
                <strong>${c.id}</strong>
                <span>${c.desc}</span>
              </div>
            `).join('')}
          </div>
          <hr class="subtle-hr">
          <h4>📖 第二章：凯撒移位密码 (Caesar Shift)</h4>
          <p>若黑客提示偏移量 <code>Shift = +3</code>，代表密文中每个字母/数字均向后顺移了 3 位，在电脑<strong>【密码解码工作台】</strong>将滑块调至 <code>-3</code> 即可还原明文！</p>
        </div>
      `,
      clueSummary: `漏洞手册确认：FileSyncd 本地端口 ${vulnPort} 路径遍历命令注入漏洞编号为 ${vulnCve}；凯撒 +3 加密可用 -3 还原。`
    },
    shredder_bin: {
      id: 'clue_shredder',
      name: '白板下方的碎纸机残纸桶',
      category: '角落物证 #07',
      title: '碎纸机拼接复原纸条：应急冻结分机号',
      body: `
        <div class="prop-card sticky-style">
          <div class="prop-tag">物证 #E-07 · 碎纸条手工拼接</div>
          <h3>🗑️ 拼合后的内部保密纸条</h3>
          <p class="handwriting">
            “NovaSec 源码库紧急冻结内线分机号：<span class="hl-cyan">${drawerCode}</span><br>
            （注：我已经把这个 3 位分机号设成了<strong>书桌下方铁皮密码抽屉</strong>的开锁密码，避免外人乱翻我的网关口令卡！）”
          </p>
        </div>
      `,
      clueSummary: `碎纸机纸条复原：书桌下方三位密码铁皮抽屉的开锁密码为 ${drawerCode}！`
    },
    desk_safe: {
      id: 'clue_desk_safe',
      name: '书桌下方的三位密码铁皮抽屉',
      category: '书桌物证 #08',
      title: '三位机械密码铁皮抽屉',
      isInteractiveSafe: true,
      safeCode: drawerCode,
      unlockedHtml: `
        <div class="prop-card badge-style">
          <div class="prop-tag">物证 #E-08 · 铁皮抽屉内部物品（已开锁）</div>
          <h3>🔓 抽屉内发现两件关键证物：</h3>
          <ul class="mono-list">
            <li><strong>证物 1（路由器网关管理员口令卡）：</strong>账号 <code>admin</code> / 密码 <span class="hl-cyan">${routerPass}</span>（用于登录电脑浏览器内的 <code>192.168.50.1</code> 封禁黑客 C2 与 DNS 隧道！）</li>
            <li><strong>证物 2（物理报案备忘卡）：</strong>“如果我今晚发现情况失控，我会拔掉网线，带着移动硬盘去市网安支队找侦探 Jiba，随后躲进城南7号安全屋等待结案！”</li>
          </ul>
        </div>
      `,
      clueSummary: `铁皮抽屉已打开：192.168.50.1 路由器后台管理密码为 ${routerPass}；小华拔网线后携备份前往网安支队并躲入安全屋。`
    },
    smart_phone: {
      id: 'clue_smartphone',
      name: '书桌左侧充电中的林小华备用手机',
      category: '电子物证 #09',
      title: '林小华备用手机锁屏通知预览',
      body: `
        <div class="prop-card router-style">
          <div class="prop-tag">物证 #E-09 · 手机锁屏消息快照</div>
          <h3>📱 最近 3 条锁屏通知记录</h3>
          <ul class="mono-list">
            <li><strong>[23:09 苏晴-闪信]：</strong>“小华快看内部 Git 代码平台！我刚抓到了内鬼往 <code>FileSyncd</code> 塞后门的那笔特权提交，你千万去电脑【内网浏览器 -> 代码审计台】核对行号！”</li>
            <li><strong>[23:38 本机安全卫士]：</strong>“警告：检测到注册表启动项新增可疑伪装模块，请勿误删微软签名驱动，仔细比对无签名异常项！”</li>
            <li><strong>[23:44 语音备忘录自动转写]：</strong>“消名把桌面保险箱密码的后4位藏进了他留在本机的暗网测试页 <code>onion://xm-dropzone</code>……”</li>
          </ul>
        </div>
      `,
      clueSummary: '备用手机提示：需在电脑【内网浏览器】核查 Git 代码审计台与暗网页 onion://xm-dropzone（藏有桌面保险箱密码后4位）。'
    },
    voice_recorder: {
      id: 'clue_recorder',
      name: '窗台上的数码录音笔（指示灯闪烁）',
      category: '窗台物证 #10',
      title: '数码录音笔：林小华 23:46 临走前的口述录音',
      body: `
        <div class="prop-card photo-style">
          <div class="prop-tag">物证 #E-10 · 现场音频回放转写</div>
          <h3>🎙️ 音频文件 <code>REC_2346.WAV</code></h3>
          <p class="handwriting">
            “呼……侦探 Jiba，如果你听到这段录音，说明你已经进了我家！<br>
            千万注意！黑客『消名』非常狡猾，他给木马进程 <code>xm_eraser_d (PID ${wiperPid})</code> 加了<strong>注册表与计划任务双重自启保护</strong>！<br>
            你必须<strong>先在电脑【注册表与启动项】里清掉他的 2 个伪装自启钩子</strong>，再去【安全终端】执行 <code>kill</code>，否则木马会瞬间复活！”
          </p>
        </div>
      `,
      clueSummary: `录音笔关键警告：必须先在【注册表与启动项】清除消名的 2 个伪装自启钩子，才能在终端彻底 kill 掉 PID ${wiperPid} 木马！`
    }
  };

  const desktopFiles = {
    hacker_letter: {
      id: 'file_hacker_letter',
      title: '给侦探Jiba的战书_消名.txt',
      icon: '💀',
      content: `======================================================
  FROM: 幽灵黑客 · 消名 (XIAO-MING // ERASER)
  TO:   网络重案科 · 侦探 Jiba
  MODE: ${GAME_MODES[gameMode]?.name || '深度探案'}
======================================================

致大名鼎鼎的侦探 Jiba（以及你的搭档）：

欢迎来到林小华的终端现场。我是「消名」。
受一位大人物重金委托，我今晚给这台电脑布下了天罗地网：

1. 【初始之门】去翻翻他的【华信邮箱】吧，看看 23:04 他是怎么被
   一封“运维紧急补丁”骗开大门的。邮箱有 4 位 PIN 码，去房间找找？

2. 【双重持久化】别妄想直接去终端杀掉我的守护进程 (PID: ${wiperPid})！
   我在系统【注册表与计划任务】里埋了 2 枚伪装钩子，还在路由器里
   留了 C2 回连 (${c2Ip}) 与隐蔽 DNS 隧道。不清干净，你永远杀不死它。

3. 【拆分之锁】邮箱里的【加密归档箱】8 位密码被拆成了两半：
   - 前 4 位：藏在桌面【回收站】碎片 #1 的残损截图里；
   - 后 4 位：藏在《小华的工作日志》提到的那次“得意版本号”里。

4. 【终极保险箱】就算你打开归档箱拿到了内鬼姓氏前缀，桌面那个
   《真相备份_LOCKED.vault》的后 4 位数字也被我搬到了【内网浏览器】
   的暗网挑战页 (onion://xm-dropzone) 里做了凯撒加密。

沙漏正在流逝，祝你们好运。
                                           —— 消名 [ERASER]`
    },
    work_diary: {
      id: 'file_work_diary',
      title: '小华的工作日志.txt',
      icon: '📄',
      content: `【林小华的研发与暗查笔记 · 2026年11月】

■ 2026-11-12
今天独立完成了核心签名校验模块的重构！陈主管专门在收件箱周报邮件里点名表扬了我那次提交——那是我入职以来最得意的安全版本号（4位纯数字，去掉版本号里的字母v和三个小数点），我把它设成了邮箱【加密归档箱】8位密码的后半段！

■ 2026-11-21
天哪……我在内网 Git 代码审计平台比对即将发布的企业金融包时，发现有人利用高层特权账号强行绕过双人代码评审（Code Review），往底层同步模块塞了一段静默远控后门！我已经联系了安全审计组的苏晴学姐。

■ 2026-11-24 23:42
电脑中招了！「消名」不仅通过钓鱼脚本打穿了我本地调试的 FileSyncd 服务，还劫持了我的桌面保险箱密码后半段！还好我的本地入侵嗅探器在邮箱【🕵️ 暗网拦截箱】里抓到了他的一串十六进制(Hex)通讯包，用桌面的【密码解码工作台】就能解出他的隐藏隧道域名和注册表木马文件名！`
    }
  };

  const emails = [
    // 收件箱 (5)
    {
      id: 'em_01',
      folder: 'inbox',
      senderName: '陈志伟 (研发主管)',
      senderEmail: 'chen.zw@novasec.cn',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-23 16:20',
      subject: '研发周报表彰 & 警惕伪装运维的鱼叉式钓鱼邮件！',
      hasAttachment: false,
      headers: `Return-Path: <chen.zw@novasec.cn>\nSPF: PASS (novasec.cn permitted)\nDKIM: PASS`,
      body: `小华：\n\n干得漂亮！上周你独立交付的核心签名校验模块 **${verFormatted}** 零缺陷通过压力测试，全组通报表扬！\n\n另外安全部紧急通知：近期黑客「消名 (Eraser)」频繁针对研发工程师发送伪造域名的钓鱼补丁邮件。请认准公司唯一官方域名 \`@novasec.cn\`，严禁运行任何 \`.hta\` 脚本附件！`
    },
    {
      id: 'em_02',
      folder: 'inbox',
      senderName: 'NovaSec 运维安全中心',
      senderEmail: 'security@n0vasec-it.com',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-24 23:04',
      subject: '【紧急必装】23:15前必须运行 FileSyncd 证书热补丁！',
      suspicious: true,
      hasAttachment: true,
      attachment: {
        filename: 'SyncPatch_241.hta',
        size: '48.2 KB',
        type: 'Windows HTML Application Dropper'
      },
      headers: `Return-Path: <dropper@xm-shadow-relay.org>\nReceived: from relay-node ([${c2Ip}]) by mx-ext.huamail.gw\nFrom: "NovaSec 运维安全中心" <security@n0vasec-it.com>\nSPF: FAIL (domain n0vasec-it.com [${c2Ip}] NOT authorized)\nX-Originating-IP: ${c2Ip}\nX-Mailer: XiaoMing-SpearPhish-Kit/3.4`,
      body: `研发工程师 林小华：\n\n监测到您本机运行的 \`FileSyncd v2.4.1\` 调试证书即将失效。请在 **23:15** 前立即下载并双击运行下方附件 \`SyncPatch_241.hta\`，否则内网研发权限将被冻结！`
    },
    {
      id: 'em_03',
      folder: 'inbox',
      senderName: '苏晴 (安全审计组)',
      senderEmail: 'su.qing@novasec.cn',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-24 21:42',
      subject: 'Re: 紧急！关于供应链发版包里的特权后门提交',
      hasAttachment: false,
      headers: `Return-Path: <su.qing@novasec.cn>\nSPF: PASS`,
      body: `小华，你发我的对比记录太惊人了！能在发版前绕过双人评审强行合入远控后门的人，绝对是公司手握特权密钥的核心高层！\n\n我已经把那段问题源码同步到了你本机缓存的【内网浏览器 -> NovaSec 代码审计台】里。你一定要把完整铁证锁进邮箱【加密归档箱】和桌面保险箱，明早我们直接交给网警侦探 Jiba！`
    },
    {
      id: 'em_04',
      folder: 'inbox',
      senderName: '老妈',
      senderEmail: 'lin_mama@huamail.cn',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-22 19:15',
      subject: '天冷加衣，给你家团子买的猫罐头到驿站啦',
      hasAttachment: false,
      headers: `Return-Path: <lin_mama@huamail.cn>\nSPF: PASS`,
      body: `小华呀：别总熬夜改代码！给你家 **${catMonthNum}月份 (${catMonthStr}月)** 出生的小橘猫「团子」买的营养罐头寄到楼下驿站了，记得去拿！`
    },
    {
      id: 'em_05',
      folder: 'inbox',
      senderName: '主机入侵检测告警 (HIDS)',
      senderEmail: 'alert@git.novasec.cn',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-24 23:07',
      subject: `[CRITICAL] 本地端口 ${vulnPort} 遭目录跨越注入并创建 SYSTEM 进程`,
      hasAttachment: false,
      headers: `Return-Path: <alert@git.novasec.cn>\nSPF: PASS`,
      body: `[主机高危告警]\n时间：2026-11-24 23:06:48\n检测到本地服务 \`FileSyncd.exe (Port ${vulnPort})\` 收到未授权 \`../../\` 路径遍历命令注入，随后以 SYSTEM 权限启动恶意擦除木马：\n- 进程：\`xm_eraser_d.exe\` (PID: **${wiperPid}**)\n- 外部控制端 C2：\`${c2Ip}:443\``
    },

    // 已发送 (2)
    {
      id: 'em_06',
      folder: 'sent',
      senderName: '林小华',
      senderEmail: 'lin.xh@novasec.cn',
      to: 'security@n0vasec-it.com',
      time: '2026-11-24 23:06',
      subject: 'Re: 【紧急必装】23:15前必须运行 FileSyncd 证书热补丁！',
      hasAttachment: false,
      headers: `From: <lin.xh@novasec.cn>\nTo: <security@n0vasec-it.com>`,
      body: `你好，我刚双击运行了附件 \`SyncPatch_241.hta\`，黑框闪了一下就消失了……等等，你们发件域名怎么是数字0的 \`n0vasec-it.com\`？！糟了，是钓鱼木马！！`
    },
    {
      id: 'em_07',
      folder: 'sent',
      senderName: '林小华',
      senderEmail: 'lin.xh@novasec.cn',
      to: 'su.qing@novasec.cn',
      time: '2026-11-24 22:18',
      subject: '证据已双保险加密备份！',
      hasAttachment: false,
      headers: `From: <lin.xh@novasec.cn>\nTo: <su.qing@novasec.cn>`,
      body: `苏晴学姐：放心，我已经把内鬼买凶与后门铁证存进了邮箱【加密归档箱】。归档箱8位密码前4位我截了张图放在桌面（万一被删去回收站恢复），后4位用了陈主管夸我的那个4位模块版本号！`
    },

    // 隔离区 (3)
    {
      id: 'em_08',
      folder: 'quarantine',
      senderName: 'XIAO-MING [消名]',
      senderEmail: 'void@eraser.onion.gw',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-24 23:41',
      subject: '想杀掉我的木马进程？先解开这串 Base64 掩码吧 :)',
      suspicious: true,
      hasAttachment: false,
      headers: `Return-Path: <void@eraser.onion.gw>\nReceived: from [${c2Ip}]`,
      body: `小华，别白费力气点结束进程了。\n我的守护进程 \`xm_eraser_d.exe (PID: ${wiperPid})\` 绑定了注册表自启钩子与内核锁。清掉注册表后，你还必须在【安全取证终端】输入我的专属根除掩码：\n\n    ${killTokenB64}\n\n（可在【密码解码工作台】或终端用 \`decode ${killTokenB64}\` 解出明文掩码！）\n—— 消名`
    },
    {
      id: 'em_09',
      folder: 'quarantine',
      senderName: '暗网托管合约机器人',
      senderEmail: 'escrow-bot@darkmarket.onion.gw',
      to: 'void@eraser.onion.gw (内存残留)',
      time: '2026-11-24 22:30',
      subject: '[暗网悬赏单 #DM-992] 雇主预付 12.5 BTC 确认函',
      suspicious: true,
      hasAttachment: false,
      headers: `X-Memory-Carve: Recovered by local AV`,
      body: `[暗网托管智能合约]\n雇主代号：\`${culprit.alias}\` (来自 NovaSec 高管特权内网跳板)\n接单黑客：消名 (XIAO-MING)\n赏金：12.5 BTC\n目标：今夜24:00前彻底覆写林小华电脑与邮箱中关于供应链远控后门的全部取证记录。`
    },
    {
      id: 'em_14',
      folder: 'quarantine',
      senderName: '系统计划任务守卫告警',
      senderEmail: 'watchdog@localhost',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-24 23:12',
      subject: '[告警] 检测到新增恶意定时覆写任务 Task_AutoWipe_30m',
      suspicious: true,
      hasAttachment: false,
      headers: `X-Local-Audit: TaskScheduler Hook`,
      body: `警告：外部脚本在系统计划任务中注册了高危持久化条目 \`Task_AutoWipe_30m\`，并与一个伪装成显卡同步组件的恶意无签名 DLL 启动项联动。请前往桌面【🧬 注册表与启动项】甄别清除！`
    },

    // 暗网拦截箱 (2) — NEW FOLDER!
    {
      id: 'em_12',
      folder: 'darknet',
      senderName: 'Wireshark 本地抓包嗅探器',
      senderEmail: 'sniffer@127.0.0.1',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-24 23:25',
      subject: '[截获密文] 捕获「消名」木马初始化十六进制 (Hex) 配置载荷',
      suspicious: true,
      hasAttachment: false,
      headers: `Capture-Interface: eth0 (Before cable unplug)`,
      body: `林小华预设的抓包规则在断网前成功截获一段木马配置载荷（十六进制 Hex 编码）：\n\n\`${hexSecretEncoded}\`\n\n💡 **取证提示**：请复制上方十六进制字符串（或点击桌面**【🔓 密码解码工作台】**中的一键载入按钮）将其转换为 ASCII 明文，即可获知消名的 **隐蔽 DNS 隧道域名** 与 **伪装注册表 DLL 名称**！`
    },
    {
      id: 'em_13',
      folder: 'darknet',
      senderName: 'Tor 本地隐藏服务探针',
      senderEmail: 'tor-probe@127.0.0.1',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-24 23:39',
      subject: '[截获信标] 消名在本机留下的暗网挑战页与凯撒偏移参数',
      suspicious: true,
      hasAttachment: false,
      headers: `Local-Onion-Cache: onion://xm-dropzone`,
      body: `监测到黑客「消名」篡改桌面 \`.vault\` 保险箱后，在本机浏览器缓存中挂载了暗网挑衅页 \`onion://xm-dropzone\`。\n\n截获加密参数头：\`Algorithm = Caesar-Cipher (字母与数字统一向后偏移 +3 位)\`。\n可在【内网取证浏览器】查看密文，并用【密码解码工作台】将凯撒偏移调至 \`-3\` 还原出保险箱后 4 位数字密钥！`
    },

    // 草稿箱 (2)
    {
      id: 'em_10',
      folder: 'drafts',
      senderName: '林小华 (未发出草稿)',
      senderEmail: 'lin.xh@novasec.cn',
      to: 'jiba@cybercrime-police.gov.cn',
      time: '2026-11-24 23:45',
      subject: '【十万火急】侦探 Jiba！请按这五步彻底粉碎消名的入侵！',
      hasAttachment: false,
      headers: `Draft-Status: Saved Offline`,
      body: `侦探 Jiba 您好：\n\n我现在拔掉网线带着物理冷备赶往市网安支队报案，随后会躲进城南7号安全屋。如果您和搭档来到我房间，请务必完成全部技术取证闭环：\n1. 在【内网浏览器 -> 192.168.50.1】登录网关（口令在书桌下密码抽屉），封禁消名的 C2 IP 与 DNS 隧道域名；\n2. 在【内网浏览器 -> 代码审计台】点选确认 \`FileSyncd\` 漏洞代码行与内鬼后门提交；\n3. 在【注册表与启动项】精准清除 2 个木马持久化钩子（切勿误删正常签名系统项）；\n4. 在【安全终端】执行 \`kill\` 终止木马并用 \`patch\` 修补漏洞；\n5. 打开【加密归档箱】与桌面【真相备份.vault】锁定幕后买凶高管！`
    },
    {
      id: 'em_15',
      folder: 'drafts',
      senderName: '林小华 (技术备忘草稿)',
      senderEmail: 'lin.xh@novasec.cn',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-20 20:10',
      subject: '备忘：正常系统启动项白名单核对',
      hasAttachment: false,
      headers: `Draft-Status: Note`,
      body: `本机合法启动项备忘（排查病毒时切勿误删）：\n- \`SecurityHealthSystray.exe\` (Microsoft 官方安全托盘)\n- \`RealtekAudioSvc.exe\` (声卡驱动服务)\n- \`NovaGitHelper.exe\` (公司内部正版数字签名辅助工具)\n- \`Task_DailyLogRotate\` (系统每日正常日志轮转计划任务)\n\n凡是带有 \`_xm\` 后缀或未签名覆写任务（如 \`AutoWipe\`）必属恶意木马钩子！`
    },

    // 加密归档箱 (1)
    {
      id: 'em_11',
      folder: 'archive',
      senderName: '林小华 [绝密司法留档]',
      senderEmail: 'lin.xh@novasec.cn',
      to: 'lin.xh@novasec.cn',
      time: '2026-11-24 22:40',
      subject: `【铁证归档】${culprit.title}“${culprit.name}”供应链植入后门并雇佣“消名”全记录`,
      hasAttachment: false,
      isTruthEmail: true,
      headers: `X-Encrypted-Vault: AES-256-GCM Verified\nIntegrity-Hash: SHA256-9f8bc20144a8e7c2`,
      body: `【绝密司法取证汇总 —— 直接提交网安重案科 侦探 Jiba】\n\n一、幕后真凶身份确认：\n经交叉比对特权密钥日志与暗网雇主代号 \`${culprit.alias}\` 的内网跳板，确认绕过双人代码审查、在金融企业供应链更新包中植入静默远控后门的内鬼，正是公司 **${culprit.title} —— ${culprit.name} (工号 ${culprit.empId})**！\n\n二、买凶灭迹链条：\n${culprit.name}察觉我在审计该笔异常提交后，于11月24日晚支付 12.5 BTC 雇佣幽灵黑客**「消名 (XIAO-MING)」**对我发起鱼叉式钓鱼入侵，企图将证据全盘覆写。\n\n三、桌面《真相备份_LOCKED.vault》解锁密钥格式：\n完整密钥格式为：**\`${culprit.vaultPrefix}-XXXX\`**（前半段为 \`${culprit.vaultPrefix}-\`，后4位数字 \`XXXX\` 已被消名劫持加密到了【内网浏览器】的 \`onion://xm-dropzone\` 页面中，用凯撒 \`-3\` 解码即可拼出完整密钥 **\`${vaultPass}\`**）！`
    }
  ];

  // Registry & Startup entries for RegForensics App
  const registryItems = [
    {
      id: 'reg_ms_sec',
      name: 'SecurityHealthSystray.exe',
      location: 'HKLM\\...\\Run',
      signer: 'Microsoft Windows Publisher (已验证签名)',
      desc: '系统安全中心状态托盘服务',
      malicious: false
    },
    {
      id: 'reg_xm_dll',
      name: 'NvDisplaySync_xm.dll (rundll32 加载)',
      location: 'HKCU\\...\\Run',
      signer: '未知发布者 (无数字签名 · 异常隐藏目录)',
      desc: `伪装显卡同步模块，实为拉起 PID ${wiperPid} 木马的守护钩子`,
      malicious: true
    },
    {
      id: 'reg_realtek',
      name: 'RealtekAudioSvc.exe',
      location: 'HKLM\\...\\Run',
      signer: 'Realtek Semiconductor Corp. (已验证签名)',
      desc: '主板高保真音频后台控制服务',
      malicious: false
    },
    {
      id: 'reg_novagit',
      name: 'NovaGitHelper.exe',
      location: 'HKCU\\...\\Run',
      signer: 'NovaSec Lab Internal CA (已验证签名)',
      desc: '研发代码仓库本地凭证助手',
      malicious: false
    },
    {
      id: 'task_wipe',
      name: 'Task_AutoWipe_30m',
      location: 'System32\\Tasks',
      signer: '无签名脚本触发器 (SYSTEM 特权)',
      desc: '每60秒检测擦除木马存活并在倒计时归零时覆写磁盘扇区',
      malicious: true
    },
    {
      id: 'task_log',
      name: 'Task_DailyLogRotate',
      location: 'System32\\Tasks',
      signer: 'XiaohuaOS Core System (已验证签名)',
      desc: '每日凌晨系统日志压缩归档计划任务',
      malicious: false
    }
  ];

  // Code Audit Snippets for Browser Tab 2
  const codeSnippets = [
    {
      id: 'snip_auth',
      file: 'src/auth/signatureVerify.js (' + verFormatted + ')',
      author: `lin.xh (林小华 · 工号 NS-20${empSuffix})`,
      code: `export function verifyPackageHmac(payload, sig, pubKey) {\n  return crypto.verify('sha256', Buffer.from(payload), pubKey, sig);\n}`,
      isVuln: false,
      isBackdoor: false
    },
    {
      id: 'snip_traversal',
      file: `src/daemon/FileSyncd_server.js (Port ${vulnPort})`,
      author: 'legacy_dev (历史遗留未修复接口)',
      code: `app.post('/api/v2/sync/*', (req, res) => {\n  // [缺陷点] 直接拼接用户输入路径且未过滤 "../" 目录跨越，并以 SYSTEM 权限调用 exec!\n  const target = '/var/novasec/sync/' + req.params[0];\n  execSystemSyncCommand(target, req.body.cmd);\n});`,
      isVuln: true,
      isBackdoor: false
    },
    {
      id: 'snip_backdoor',
      file: 'src/supplychain/enterpriseUpdater.js [绕过双人评审强行合入]',
      author: `${culprit.alias} (${culprit.title} · ${culprit.name} ${culprit.empId})`,
      code: `if (header['x-shadow-trigger'] === '0x9F2A') {\n  // 静默导出金融客户私钥至暗网中继\n  exfiltrateClientVaultKeys(process.env.MASTER_KEY);\n}`,
      isVuln: false,
      isBackdoor: true
    }
  ];

  // 7 Comprehensive Final Deduction Questions
  const deductionOptions = {
    q1: {
      label: '1. 【初始入侵入口】黑客「消名」是如何突破物理隔离前的电脑边界的？',
      correct: 'phish_hta',
      options: [
        { value: '', text: '-- 请根据邮箱原始邮件头与路由器日志选择 --' },
        { value: 'wan_exploit', text: '利用路由器 WAN 口 8080 弱口令从外网主动扫描直接攻入' },
        { value: 'phish_hta', text: '发送伪造数字0域名 n0vasec-it.com 的钓鱼邮件，诱导小华双击运行 SyncPatch_241.hta' },
        { value: 'bt_hack', text: '在公寓窗外通过蓝牙近场协议栈溢出漏洞无感植入木马' },
        { value: 'cat_usb', text: '在网购的橘猫罐头快递盒里夹带自动执行的硬件木马' }
      ]
    },
    q2: {
      label: '2. 【本地提权漏洞】钓鱼脚本运行后，攻击了本机哪个服务端口与 CVE 漏洞获取 SYSTEM 权限？',
      correct: 'target_cve',
      options: [
        { value: '', text: '-- 请结合沙盒报告、代码审计台与书架漏洞手册选择 --' },
        { value: 'wrong_1082', text: '端口 8080 · CVE-2026-1082（家用路由器固件缓冲区溢出）' },
        { value: 'wrong_2904', text: '端口 5353 · CVE-2026-2904（蓝牙音频服务内核提权）' },
        { value: 'target_cve', text: `端口 ${vulnPort} · ${vulnCve}（本地服务 FileSyncd 未过滤 "../" 路径遍历与命令注入）` },
        { value: 'wrong_8831', text: '端口 3306 · CVE-2026-8831（MySQL 数据库 SQL 盲注漏洞）' }
      ]
    },
    q3: {
      label: '3. 【黑客网络基础设施】消名植入木马后使用的主控 C2 IP 与隐蔽 DNS 隧道域名分别是？',
      correct: 'c2_correct',
      options: [
        { value: '', text: '-- 请核对抓包十六进制解码结果与网关日志 --' },
        { value: 'c2_wrong1', text: '10.12.0.8 与 mail.novasec.cn' },
        { value: 'c2_correct', text: `${c2Ip} 与 ${dnsTunnel}` },
        { value: 'c2_wrong2', text: '192.168.50.1 与 localhost.localdomain' },
        { value: 'c2_wrong3', text: '127.0.0.1 与 git.novasec.cn' }
      ]
    },
    q4: {
      label: '4. 【潜伏持久化机制】消名为了防止木马进程被直接杀死，在系统中埋下了哪两处自启钩子？',
      correct: 'pers_correct',
      options: [
        { value: '', text: '-- 请根据注册表取证器与Hex配置载荷选择 --' },
        { value: 'pers_wrong1', text: 'RealtekAudioSvc.exe 与 Task_DailyLogRotate' },
        { value: 'pers_wrong2', text: 'SecurityHealthSystray.exe 与 NovaGitHelper.exe' },
        { value: 'pers_correct', text: '伪装启动项 NvDisplaySync_xm.dll 与定时覆写任务 Task_AutoWipe_30m' },
        { value: 'pers_wrong3', text: '主板 BIOS 硬件芯片刷写与显卡固件木马' }
      ]
    },
    q5: {
      label: '5. 【供应链投毒真相】小华在内部代码审计平台发现了什么惊天秘密才招致灭口？',
      correct: 'sc_backdoor',
      options: [
        { value: '', text: '-- 请根据内网浏览器代码审计台记录选择 --' },
        { value: 'sc_backdoor', text: '公司高层利用特权账号绕过双人评审，在企业金融更新包植入窃取私钥的静默远控后门' },
        { value: 'sc_mining', text: '实习生在测试服务器偷偷部署显卡挖矿脚本赚取电费差价' },
        { value: 'sc_ui_bug', text: '前端界面配色方案未通过无障碍测试导致发版延期' },
        { value: 'sc_salary', text: '人事部门年终奖核算表格存在公式计算误差' }
      ]
    },
    q6: {
      label: '6. 【幕后买凶真凶】支付 12.5 BTC 雇佣黑客「消名」入侵小华电脑的真正内鬼是谁？',
      correct: culprit.key,
      options: [
        { value: '', text: '-- 请解锁邮箱加密归档箱与桌面 .vault 保险箱后选择 --' },
        { value: 'vp_zhaoming', text: CULPRIT_PROFILES[0].motiveText },
        { value: 'sec_zhouhai', text: CULPRIT_PROFILES[1].motiveText },
        { value: 'arch_luyuan', text: CULPRIT_PROFILES[2].motiveText },
        { value: 'innocent_su', text: '安全审计组苏晴 —— 自导自演安全事故骗取实验室研发经费' }
      ]
    },
    q7: {
      label: '7. 【失联当事人去向】案发当晚林小华拔掉网线后究竟去了哪里？',
      correct: 'safe_house',
      options: [
        { value: '', text: '-- 请结合桌下铁皮抽屉备忘卡与邮箱草稿箱选择 --' },
        { value: 'kidnapped', text: '已被黑客「消名」线下绑架带往境外' },
        { value: 'safe_house', text: '携带物理冷备前往市网安支队报案，并暂避于城南7号安全屋等待结案' },
        { value: 'fled_abroad', text: '畏罪潜逃前往机场准备离境' },
        { value: 'sleeping', text: '只是去楼下便利店买猫粮忘记带钥匙' }
      ]
    }
  };

  const progressiveHints = [
    {
      check: (st) => !st.mailboxUnlocked,
      title: '第 1 幕提示：如何解开【华信邮箱】4位 PIN 码？',
      hint: `调查 3D 房间书桌显示器旁的【黄色便利贴】、桌角的【员工工牌 (NS-20${empSuffix})】和右墙的【橘猫照片 (${catMonthStr}月出生)】。邮箱 PIN 码为：${mailPin}！`
    },
    {
      check: (st) => !st.drawerUnlocked,
      title: '第 2 幕提示：如何打开书桌下方的【三位密码铁皮抽屉】？',
      hint: `去白板左下方查看【碎纸机残纸桶】，拼合纸条可知内部冻结分机号为 ${drawerCode}。点击书桌右下方发光的铁皮抽屉输入 ${drawerCode} 即可拿到路由器后台密码 (${routerPass})！`
    },
    {
      check: (st) => !st.sandboxScanned,
      title: '第 3 幕提示：排查邮箱收件箱中的钓鱼邮件！',
      hint: '打开【华信邮箱 -> 收件箱】，点开 security@n0vasec-it.com 发来的紧急补丁信，点击【查看原始邮件头】并点击底部附件的【沙盒静态解包分析】！'
    },
    {
      check: (st) => !st.trashRestored || !st.trashRegRestored,
      title: '第 4 幕提示：修复桌面【回收站】里的全部残损扇区！',
      hint: `打开电脑桌面【🗑️ 回收站】，依次点击修复里面的残损文件，可获得加密归档箱密码前 4 位 (${archivePrefix}) 及注册表木马线索！`
    },
    {
      check: (st) => !st.archiveUnlocked,
      title: '第 5 幕提示：如何解开邮箱【加密归档箱】8位密钥？',
      hint: `前 4 位来自回收站截图 (${archivePrefix})，后 4 位来自收件箱陈主管周报里表扬的版本号 ${verFormatted}（去掉v和点号即 ${verDigits}）。完整 8 位密码为：${archiveKey}！`
    },
    {
      check: (st) => !st.firewallBlocked || !st.codeDiffAudited,
      title: '第 6 幕提示：使用【🌐 内网取证浏览器】封堵网关并审计代码！',
      hint: `先去邮箱【暗网拦截箱】复制 Hex 密文到【🔓 密码解码工作台】解出隧道域名 ${dnsTunnel}；再打开【🌐 内网取证浏览器】：(1) 用密码 ${routerPass} 登录 192.168.50.1 封禁 ${c2Ip} 与 ${dnsTunnel}；(2) 切换到【代码审计台】标记两处问题源码！`
    },
    {
      check: (st) => !st.vaultUnlocked,
      title: '第 7 幕提示：如何破译暗网挑战并打开桌面【真相备份.vault】？',
      hint: `打开【内网浏览器 -> onion://xm-dropzone】看到凯撒密文 ${darknetCipher}，去【密码解码工作台】用凯撒 -3 解出后4位数字 ${vaultSuffix}；结合归档箱给出的内鬼前缀，打开桌面 .vault 输入 ${vaultPass}！`
    },
    {
      check: (st) => !st.registryCleaned,
      title: '第 8 幕提示：清除【🧬 注册表与启动项】中的木马持久化钩子！',
      hint: '打开桌面【🧬 注册表与启动项】，对照邮箱草稿箱里的白名单，仅勾选无签名的 NvDisplaySync_xm.dll 和 Task_AutoWipe_30m 点击清除！'
    },
    {
      check: (st) => !st.wiperKilled || !st.vulnPatched,
      title: '第 9 幕提示：在【💻 安全取证终端】粉碎木马并修补漏洞！',
      hint: `打开【安全取证终端】：(1) 点 decode 解出根除掩码 ${killToken}；(2) 执行 kill ${wiperPid} ${killToken}；(3) 对照书架漏洞手册执行 patch --port ${vulnPort} --cve ${vulnCve}！`
    },
    {
      check: (st) => gameMode === 'master' && !st.tracerouteDone,
      title: '大师模式第 10 幕：执行暗网反向溯源！',
      hint: `在【安全取证终端】输入或点触执行：traceroute --deanonymize ${c2Ip} 即可锁定消名真实坐标！`
    },
    {
      check: (st) => !st.caseSolved,
      title: '最终幕：前往【侦探Jiba结案系统】提交 7 项真相！',
      hint: '所有技术处置已就绪！打开桌面【🕵️ 侦探Jiba结案系统】，核对 7 道核心案情推理题并点击提交即可完美破案！'
    }
  ];

  return {
    seed,
    gameMode,
    modeConfig: GAME_MODES[gameMode] || GAME_MODES.story,
    params: {
      empSuffix,
      catMonthStr,
      mailPin,
      drawerCode,
      routerPass,
      archivePrefix,
      verDigits,
      verFormatted,
      archiveKey,
      wiperPid,
      vulnPort,
      vulnCve,
      c2Ip,
      dnsTunnel,
      killToken,
      killTokenB64,
      culprit,
      vaultSuffix,
      vaultPass,
      darknetPlain,
      darknetCipher,
      hexSecretEncoded,
      hexSecretPlain
    },
    roomClues,
    desktopFiles,
    emails,
    registryItems,
    codeSnippets,
    cveCatalog,
    deductionOptions,
    progressiveHints
  };
}
