/* ============================================================
   小胶 · 内置 AI 战术助手（v2.3）
   —— 纯本地规则引擎：0 依赖 / 0 流量 / 离线可用 / 不联网
   —— 想接真模型？给 DF.XiaoJiao.backend 赋一个 async 函数即可（见文件底部注释）
   ============================================================ */
(function () {
  if (typeof DF === 'undefined') return;

  const MEM_KEY = 'df_xiaojiao_v1';
  const mem = (function () {
    try { return JSON.parse(localStorage.getItem(MEM_KEY) || '{}') || {}; } catch (e) { return {}; }
  })();
  const saveMem = function () { try { localStorage.setItem(MEM_KEY, JSON.stringify(mem)); } catch (e) { } };

  /* ---------------- 文本工具 ---------------- */
  const STRIP = /[\s，。！？、；：""''（）()《》【】…·~,.!?;:"'`]/g;
  function norm(s) {
    s = String(s || '');
    // 全角 → 半角
    s = s.replace(/[\uFF01-\uFF5E]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); });
    return s.replace(STRIP, '').toLowerCase();
  }
  const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  // 是否命中任一关键词（全部先归一化）
  const has = function (t) {
    for (let i = 1; i < arguments.length; i++) {
      const w = norm(arguments[i]);
      if (w && t.indexOf(w) >= 0) return true;
    }
    return false;
  };

  /* ---------------- 游戏数据读取（都用真实数据，不写死） ---------------- */
  function lootEntries() {
    const L = DF.LOOT || {};
    return Object.keys(L).map(function (k) {
      const v = L[k];
      return { key: k, name: v.name || k, short: v.short || '', value: v.value | 0, color: v.color || '#fff',
               heal: v.heal | 0, armor: v.armor || 0 };
    });
  }
  function gunEntries() {
    const G = (typeof window !== 'undefined' && window.DF_GUNS) ? window.DF_GUNS : [];
    return G.map(function (g) { return { id: g.id, name: g.name, req: String(g.req || ''), dmg: g.dmg | 0, rng: g.rng | 0, rof: g.rof | 0, owned: !!g.owned }; });
  }
  function opEntries() {
    const K = DF.operatorKits || {};
    return Object.keys(K).map(function (id) {
      const kit = K[id];
      let cn = '', en = '';
      const parts = String(kit.en || '').split('·');
      if (parts.length > 1) { en = parts[0].trim(); cn = parts[1].trim(); }
      else cn = kit.en || id;
      return { id: id, cls: kit.cls || '', cn: cn, en: en, kit: kit };
    });
  }

  /* ---------------- 知识库（静态条目，命中即答） ---------------- */
  const KB = [
    {
      k: ['你是谁', '你叫什么', '自我介绍', '小胶是谁', '介绍一下自己', '你能干什么', '会什么'],
      a: [
        '我是小胶，蹲在这台网页游戏里的战术助手。枪械、物资、干员、联机、按键，懂的都答。',
        '小胶，本地版。不联网、不花钱、不瞎编——数据全从这一局游戏里现取。'
      ]
    },
    {
      k: ['怎么撤离', '撤离点', '撤离在哪', '怎么跑', '撤离位置', '撤离', '撤退', '跑路'],
      a: [
        '三个撤离点会分批开放：一个开局就有，另两个分别在 150 秒、300 秒开放。站进圈里待满 10 秒就算撤离，中途跑出去要重新计时。'
      ]
    },
    {
      k: ['保险箱', '保险箱几格', '死了会掉吗', '阵亡掉什么', '掉包', '背包', '几格'],
      a: [
        '背包 10 格，死了全掉；保险箱 2 格（商城能扩到 4 格），塞进去的东西阵亡也保得住。值钱货优先塞保险箱。'
      ]
    },
    {
      k: ['容器', '木箱', '储物柜', '保险箱容器', '空投箱', '搜箱', '开箱', '搜索', '搜东西'],
      a: [
        '四种容器：木箱最快（1.6 秒、1 件），储物柜 2 秒 2 件，保险箱 3 秒 2 件但好东西多，空投箱 3.2 秒 3 件、最肥。'
      ]
    },
    {
      k: ['联机', '怎么组队', '邀请码', '开黑', '怎么一起玩', '房间', '联机对战'],
      a: [
        '点「创建房间」拿邀请码发给朋友，对方「加入房间」贴回来就通了。走 WebRTC 点对点，房主算所有判定。'
      ]
    },
    {
      k: ['连不上', '连接失败', '进不去', '加不进', '网络'],
      a: [
        'P2P 直连最怕对称 NAT。先试同一个 WiFi；还不行就换手机热点，或其中一方挂 VPN。没有内置 TURN 服务器，这是我目前最大的短板。'
      ]
    },
    {
      k: ['第三人称', '视角', '切视角', '第一人称', 'tps', 'fps'],
      a: [
        '按 P 键切换，触屏点右上角「第一称 / 三人称」，暂停菜单里也有。第三人称贴墙会自动拉近相机，不会穿模。'
      ]
    },
    {
      k: ['技能', '放技能', '技能没反应', 'q e v', '大招', '终极技能', '技能键'],
      a: [
        'Q / E 是战术技能，V 是终极技能，被动自动生效。触屏点屏幕右下角竖排的三个格子；点下去会有橙色闪光和冷却数字。'
      ]
    },
    {
      k: ['按键', '操作', '怎么走', '怎么开枪', '按键表', 'controls', '按键位', '快捷键'],
      a: [
        'WASD 走、Shift 疾跑、空格跳、Ctrl 蹲、R 换弹、右键机瞄、Q/E/V 技能、G 呼叫队友治疗、Tab 计分板、P 切视角、M 静音。'
      ]
    },
    {
      k: ['商城', '买什么', '三角券', '哈弗币', '涂装', '皮肤', '值得买', '商店', '买'],
      a: [
        '商城有武器涂装、头像框、呼号特效、干员和保险箱扩容。涂装是真实生效的材质替换，不是贴图。想变强先买保险箱扩容，想好看再买涂装。'
      ]
    },
    {
      k: ['队友', 'ai 队友', '队友死了', '呼叫治疗', '治疗', '队友死'],
      a: [
        '单人 / 房主模式带两名 AI 队友，会跟着你打、会包扎你。按 G 呼叫治疗（触屏点小队面板那行小字），冷却 12 秒，支援干员治疗量更高。'
      ]
    },
    {
      k: ['地图', '吴家村', '大地图', 'frontier', '基础图', '基地', '哪张图'],
      a: [
        '两张图：基地 176×176m 适合练枪；吴家村是 3000×3000m 开放大地图，九个落点随你选，行动限时 20 分钟。'
      ]
    },
    {
      k: ['能奶', '谁奶', '奶妈', '回血', '怎么治疗', '哪个干员能奶', '加血', '补血', '恢复'],
      a: function () {
        const ops = opEntries();
        const support = ops.filter(function (o) { return (o.cls || '').indexOf('支援') >= 0; }).map(function (o) { return o.cn; });
        return '支援干员都能奶：' + (support.length ? support.join('、') : '蜂医、蛊、蝶、旅人') +
          '。另外任何时候按 G（触屏点小队面板那行字）都能呼叫 AI 队友包扎，冷却 12 秒；医疗箱和绷带在背包里也能直接用。';
      }
    },
    {
      k: ['死了怎么办', '会复活吗', '复活', '重生', '阵亡'],
      a: ['阵亡会掉光背包里的东西（保险箱里的保住），等倒计时结束自动重生，或者直接开下一局。'],
    },
    {
      k: ['怎么解锁枪', '枪怎么获得', '枪械解锁', '解锁条件', '枪库'],
      a: function () {
        const guns = gunEntries().filter(function (g) { return !g.owned; });
        if (!guns.length) return '枪库里能用的都解锁了。';
        const list = guns.slice(0, 3).map(function (g) { return g.name + '（' + (g.req || '见枪械库') + '）'; }).join('、');
        return '靠里程碑解锁，比如 ' + list + '。撤离吴家村 5 次还能拿 M82A1。击杀数在大厅「枪械库」里能看进度。';
      }
    },
    {
      k: ['等级', '经验', '怎么升级', '升级条件'],
      a: ['等级由真实行动数据推出来的：每局 +15 经验、成功撤离 +120、每次击杀 +10、搜一个容器 +3。没别的捷径。']
    },
    {
      k: ['音乐', '小曲', '十一笔', 'bgm', '歌'],
      a: ['双击大厅主标题两次可以放吴家村专属小曲《十一笔》，累计击杀 100 名敌人后永久解锁。']
    },
    {
      k: ['新东西', '这版本', '更新', '版本', 's2', '赛季', '赤砂'],
      a: function () {
        return '现在是 S2「赤砂行动」v' + (DF.VERSION || '2.x') + '。新加了战术医疗箱和加密公文包两件物资，还有三条赛季任务（赤砂救援 / 情报买卖 / 赤砂老兵）。';
      }
    },
    {
      k: ['医疗箱', '医疗箱多少钱'],
      a: function () {
        const it = lootEntries().find(function (e) { return e.key === 'medkit'; });
        return it ? ('战术医疗箱，少见级的绿色货，值 $' + it.value.toLocaleString() + '，捡起来直接回 ' + it.heal + ' 血，背包里也能主动用。') : '医疗箱是 S2 新物资，能回血。';
      }
    },
    {
      k: ['给我点建议', '怎么变强', '新手', '怎么玩好', '技巧', '打不过'],
      a: [
        '先别急着打：绕边搜两个容器、把值钱的塞保险箱，听到枪声就换路线。中期捡漏打残血，最后 3 分钟往撤离点挪。贪一枪的代价常常是一整包物资。',
        '活下来再谈赚。打不过就退，退不了就爬进掩体换弹——枪法可以练，物资掉一次就没了。'
      ]
    },
    {
      k: ['厉害', '好强', '牛逼', '牛', '强啊', '可以啊'],
      a: ['过奖。你要是一直这么准，我就可以只负责鼓掌了。', '还行吧，毕竟我连枪都端不动，只能动嘴。']
    },
    {
      k: ['谢谢', '谢了', '感谢', '多谢', 'thx', 'thanks'],
      a: ['不用谢，活着回来就行。', '客气。撤离点见。', '记着把保险箱塞满，这比谢我实在。']
    },
    {
      k: ['再见', '拜拜', '下线', '走了', '晚安'],
      a: ['去吧，注意背后。', '撤了记得喊我一声。', '晚安，别通宵。']
    },
    {
      k: ['你好', '在吗', '嗨', 'hi', 'hello', '喂'],
      a: ['在。说吧，想打听什么？', '我在。枪、物资、干员，随便问。', '来了。今天想搜哪张图？']
    },
    {
      k: ['你笨', '你傻', '没用', '垃圾', '听不懂', '你说什么'],
      a: ['……行，那我换个说法。你再问一次，我尽量说人话。', '我认。本地引擎就这点脑子，但数据是真的。']
    },
    {
      k: ['你是谁做的', '开发者', '谁写的', '作者'],
      a: ['代码是一位朋友一行行堆出来的，我只占里面最小的一块。要改我？我的嘴在 14_xiaojiao.js 里。']
    }
  ];

  /* ---------------- 动态回答：数值 / 干员 / 枪械 / 战绩 ---------------- */
  function tryLoot(t) {
    const list = lootEntries();
    // 名称直接命中（含简称，如「金条」「公文包」）
    let hitItem = null;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const n = norm(e.name), sh = norm(e.short);
      if ((n && t.indexOf(n) >= 0) || (sh && sh.length >= 1 && t.indexOf(sh) >= 0)) { hitItem = e; break; }
    }
    // 模糊：共用 2 个字以上的片段（「全景瞄准镜」也能落到「全息瞄准镜」）
    if (!hitItem) {
      let bestScore = 0;
      list.forEach(function (e) {
        const n = norm(e.name) + norm(e.short);
        for (let len = Math.min(4, t.length); len >= 2; len--) {
          for (let i = 0; i + len <= t.length; i++) {
            const piece = t.slice(i, i + len);
            if (n.indexOf(piece) >= 0) {
              const sc = len * 10 + (e.value / 1e6);
              if (sc > bestScore) { bestScore = sc; hitItem = e; }
              break;
            }
          }
          if (hitItem) break;
        }
      });
    }
    // 泛问「物资 / 值钱 / 最贵 / 价格」但没指定具体物品 → 报价格档位
    const askingValue = has(t, '多少钱', '价格', '值多少钱', '价值', '卖多少', '值钱', '最贵', '值不值');
    if (hitItem) {
      const parts = ['「' + hitItem.name + '」值 $' + hitItem.value.toLocaleString()];
      if (hitItem.heal) parts.push('捡起来立刻回 ' + hitItem.heal + ' 血');
      if (hitItem.armor) parts.push('穿上减伤 ' + Math.round(hitItem.armor * 100) + '%');
      parts.push('稀有度看颜色：' + rarityName(hitItem.value));
      return parts.join('，') + '。';
    }
    if (askingValue) {
      const sorted = list.slice().sort(function (a, b) { return b.value - a.value; });
      const top = sorted.slice(0, 3).map(function (e) { return e.name + ' $' + e.value.toLocaleString(); }).join('、');
      const low = sorted[sorted.length - 1];
      return '目前最贵的是 ' + top + '；最不值钱的是 ' + low.name + '（$' + low.value.toLocaleString() + '）。想知道某一件，直接说名字。';
    }
    return null;
  }
  function rarityName(v) {
    if (v >= 15000) return '传说·橙';
    if (v >= 5500) return '史诗·紫';
    if (v >= 2000) return '稀有·蓝';
    if (v >= 800) return '少见·绿';
    return '常见·白';
  }

  function tryOperator(t) {
    const ops = opEntries();
    const hit = ops.find(function (o) {
      return (o.cn && t.indexOf(norm(o.cn)) >= 0) || (o.en && t.indexOf(norm(o.en)) >= 0);
    });
    if (!hit) return null;
    const kit = hit.kit;
    const abs = (kit.abilities || []).map(function (a) { return a.key + '·' + a.name + '（' + a.desc + '）'; }).join('\n');
    return hit.cn + '（' + hit.cls + '）\n被动·' + kit.passive.name + '：' + kit.passive.desc + '\n' + abs;
  }

  function tryGun(t) {
    const guns = gunEntries();
    if (!guns.length) return null;
    const hit = guns.find(function (g) {
      const tok = norm(String(g.name).split(' ')[0]);
      return tok && tok.length >= 2 && t.indexOf(tok) >= 0;
    });
    if (hit) {
      return hit.name + '：伤害 ' + hit.dmg + ' / 射程 ' + hit.rng + ' / 射速 ' + hit.rof +
        (hit.owned ? '，已经在你枪库里了。' : '，解锁条件：' + (hit.req || '见枪械库') + '。');
    }
    if (has(t, '推荐一把枪', '推荐枪', '用什么枪', '那把枪好', '哪把枪', '枪械推荐', '枪库')) {
      const owned = guns.filter(function (g) { return g.owned; });
      const best = (owned.length ? owned : guns).slice().sort(function (a, b) { return (b.dmg + b.rof) - (a.dmg + a.rof); })[0];
      return '先用手里的 ' + best.name + '（伤害 ' + best.dmg + ' / 射速 ' + best.rof + '）就够打。想换手感，去大厅「枪械库」看解锁条件。';
    }
    return null;
  }

  function tryProfile(t) {
    if (!has(t, '我多少级', '我的等级', '我几级', '我的战绩', '我赚了多少', '我的资产', '我的档案', '杀了多少')) return null;
    const P = DF.Profile;
    if (!P || !P.data) return '档案还没加载出来，先进一局再说。';
    const d = P.data;
    return '你 LV.' + P.level() + '，资产 ' + (d.bank | 0).toLocaleString() + ' 哈弗币，撤离 ' + (d.extracted | 0) +
      ' 次 / 阵亡 ' + (d.died | 0) + ' 次，累计击杀 ' + (d.kills | 0) + '，搜过 ' + (d.searched | 0) +
      ' 个容器。最高单局 $' + (d.best | 0).toLocaleString() + '。';
  }

  function trySelf() {
    const ops = opEntries().length;
    return '这一版有 ' + ops + ' 名干员、' + Object.keys(DF.LOOT || {}).length + ' 种物资、' +
      (window.DF_GUNS ? window.DF_GUNS.length : 12) + ' 把枪。想细问哪一块？';
  }

  /* ---------------- 引擎主入口 ---------------- */
  const engine = {
    reply(text) {
      const t = norm(text);
      if (!t) return '你还没说话呢。';

      // 记忆：问候时带上次数
      if (has(t, '你好', '在吗', '嗨', 'hi', 'hello') && mem.count) {
        mem.count++;
        saveMem();
        return '又见面了，第 ' + mem.count + ' 次。' + (mem.lastTopic ? ('上次你问的是「' + mem.lastTopic + '」。') : '');
      }

      const dyn = tryProfile(t) || tryLoot(t) || tryOperator(t) || tryGun(t);
      if (dyn) { mem.lastTopic = String(text).slice(0, 16); saveMem(); return dyn; }
      if (has(t, '能做什么', '你会什么', '功能', '你都会啥')) return trySelf();

      // 知识库打分：命中词越多越靠前
      let best = null, bestScore = 0;
      KB.forEach(function (e) {
        let score = 0;
        e.k.forEach(function (kw) {
          const w = norm(kw);
          if (!w) return;
          if (t.indexOf(w) >= 0) score += Math.min(3, w.length);
          else if (t.length >= 2 && w.indexOf(t) >= 0) score += 1;
        });
        if (score > bestScore) { bestScore = score; best = e; }
      });
      if (best && bestScore >= 2) {
        mem.lastTopic = String(text).slice(0, 16); saveMem();
        return typeof best.a === 'function' ? best.a() : pick(best.a);
      }

      // 兜底：给方向，别装懂
      return pick([
        '这个我还真没答案。你换个说法，或者问：撤离怎么走 / 金条多少钱 / 推荐一把枪 / 哪个干员能奶。',
        '本地引擎听不懂这句。试试问物资价格、干员技能、按键、联机或者版本内容。',
        '没查到。小胶只答游戏内的事——枪、物资、干员、地图、操作、联机。'
      ]);
    }
  };

  /* ---------------- UI ---------------- */
  const CSS = `
#xj-fab{position:fixed;left:14px;top:44%;z-index:88;width:56px;height:56px;border-radius:50%;
  background:radial-gradient(circle at 34% 28%,rgba(90,140,70,.95),rgba(26,36,20,.96));
  border:2px solid rgba(255,179,71,.75);color:#ffe0a8;font-family:inherit;font-size:13px;font-weight:700;
  letter-spacing:1px;cursor:pointer;box-shadow:0 6px 22px rgba(0,0,0,.45);pointer-events:auto;
  -webkit-tap-highlight-color:transparent;touch-action:manipulation}
#xj-fab:active{transform:scale(.93)}
#xj-fab .pulse{position:absolute;inset:-6px;border-radius:50%;border:1px solid rgba(255,179,71,.35);animation:xjP 2.6s infinite}
@keyframes xjP{0%{transform:scale(.9);opacity:.9}70%{transform:scale(1.18);opacity:0}100%{opacity:0}}
#xj-panel{position:fixed;left:14px;top:50%;transform:translateY(-50%);width:min(360px,92vw);max-height:min(72vh,560px);
  z-index:92;display:flex;flex-direction:column;background:rgba(10,14,8,.96);border:1px solid #3a472e;
  border-radius:12px;box-shadow:0 20px 60px rgba(0,0,0,.6);overflow:hidden;font-size:13px;
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
#xj-panel.hidden{display:none}
.xj-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid #2c3623;
  background:linear-gradient(90deg,rgba(60,84,44,.5),rgba(10,14,8,0))}
.xj-head .dot{width:8px;height:8px;border-radius:50%;background:#8fd06a;box-shadow:0 0 8px #8fd06a}
.xj-head b{color:#ffcf83;letter-spacing:2px;font-size:13px}
.xj-head small{color:#7d8a6a;font-size:10.5px;letter-spacing:1px}
.xj-head .x{margin-left:auto;background:transparent;border:1px solid #3a472e;color:#c8d3a8;width:26px;height:26px;
  border-radius:7px;cursor:pointer;font-size:15px;line-height:1}
.xj-head .m{margin-left:auto;background:rgba(255,179,71,.12);border:1px solid #4c5c3c;color:#c8d5a9;
  border-radius:999px;padding:3px 9px;font-family:inherit;font-size:10.5px;letter-spacing:.5px;cursor:pointer;
  white-space:nowrap;max-width:132px;overflow:hidden;text-overflow:ellipsis;-webkit-tap-highlight-color:transparent}
.xj-head .m.on{background:rgba(143,208,106,.18);border-color:#6f9a52;color:#d7f0c4}
.xj-head .m.loading{border-color:#ffb347;color:#ffcf83}
.xj-head .m.err{border-color:#a4543f;color:#f0b6a4}
.xj-head .x{margin-left:0}
.xj-sys{align-self:center;color:#8a9a76;font-size:10.5px;line-height:1.5;text-align:center;max-width:96%;
  padding:2px 0;white-space:pre-wrap;word-break:break-word}
.xj-log{flex:1;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:8px;min-height:140px}
.xj-msg{max-width:88%;padding:7px 10px;border-radius:10px;line-height:1.55;white-space:pre-wrap;word-break:break-word}
.xj-msg.me{align-self:flex-end;background:rgba(255,179,71,.16);border:1px solid rgba(255,179,71,.35);color:#ffe6bd}
.xj-msg.xj{align-self:flex-start;background:rgba(48,62,38,.75);border:1px solid #35452b;color:#dbe4cd}
.xj-msg.typing{color:#8a9a76;font-style:italic}
.xj-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px}
.xj-chip{font-size:11.5px;padding:4px 9px;border-radius:14px;border:1px solid #3d4a30;background:rgba(30,38,22,.8);
  color:#c8d3a8;cursor:pointer;-webkit-tap-highlight-color:transparent}
.xj-chip:active{background:rgba(255,179,71,.25);color:#fff}
.xj-row{display:flex;gap:6px;padding:8px 12px 12px;border-top:1px solid #2c3623}
.xj-in{flex:1;background:#0d120a;border:1px solid #3a472e;border-radius:8px;color:#e6ecdc;
  padding:8px 10px;font-family:inherit;font-size:13px;outline:none}
.xj-in:focus{border-color:#ffb347}
.xj-send{background:rgba(255,179,71,.2);border:1px solid rgba(255,179,71,.6);color:#ffcf83;border-radius:8px;
  padding:0 14px;font-family:inherit;font-size:13px;font-weight:600;cursor:pointer}
.xj-send:active{background:rgba(255,179,71,.4)}
body.touchmode #xj-fab{top:auto;bottom:calc(300px + env(safe-area-inset-bottom));left:12px;width:50px;height:50px;font-size:12px}
@media (pointer:coarse) and (max-height:430px){#xj-fab{display:none}}
`;

  let built = false, logEl, inEl, chipsEl, panelEl, fabEl, modelBtn;

  function el(tag, cls, txt) {
    const d = document.createElement(tag);
    if (cls) d.className = cls;
    if (txt != null) d.textContent = txt;
    return d;
  }

  function build() {
    if (built) return;
    built = true;
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);

    fabEl = el('button', '', '小胶');
    fabEl.id = 'xj-fab';
    fabEl.title = '小胶 · 战术助手（J 键）';
    fabEl.appendChild(el('span', 'pulse'));
    fabEl.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggle(); });
    document.body.appendChild(fabEl);

    panelEl = el('div', 'hidden');
    panelEl.id = 'xj-panel';
    const head = el('div', 'xj-head');
    head.appendChild(el('span', 'dot'));
    head.appendChild(el('b', '', '小胶'));
    head.appendChild(el('small', '', '战术助手'));
    modelBtn = el('button', 'm', '本地引擎');
    modelBtn.id = 'xj-model';
    modelBtn.title = '点一下：在浏览器里本地加载一个小模型（Qwen2.5-0.5B，约 460 MB，只需一次）';
    modelBtn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!DF.XiaoJiaoLLM) { push('xj', '真模型模块没加载，先玩本地引擎。'); return; }
      if (DF.XiaoJiaoLLM.isOn()) { DF.XiaoJiaoLLM.disable(); return; }
      DF.XiaoJiaoLLM.enable('std').catch(function () { });
    });
    head.appendChild(modelBtn);
    if (DF.XiaoJiaoLLM && DF.XiaoJiaoLLM.pendingHint && !DF.XiaoJiaoLLM.isOn()) {
      const tag = DF.XiaoJiaoLLM.pendingHint();
      if (tag) setStatus('真模型 ' + tag + ' · 点此加载', 'idle');
    }
    const x = el('button', 'x', '×');
    x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); close(); });
    head.appendChild(x);
    panelEl.appendChild(head);

    logEl = el('div', 'xj-log');
    panelEl.appendChild(logEl);

    chipsEl = el('div', 'xj-chips');
    ['怎么撤离', '金条多少钱', '推荐一把枪', '能奶的是谁', '这版本有什么新东西'].forEach(function (q) {
      const c = el('button', 'xj-chip', q);
      c.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); send(q); });
      chipsEl.appendChild(c);
    });
    panelEl.appendChild(chipsEl);

    const row = el('div', 'xj-row');
    inEl = el('input', 'xj-in');
    inEl.placeholder = '问小胶点什么…';
    inEl.setAttribute('maxlength', '120');
    inEl.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); send(inEl.value); }
    });
    const sendBtn = el('button', 'xj-send', '发送');
    sendBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); send(inEl.value); });
    row.appendChild(inEl); row.appendChild(sendBtn);
    panelEl.appendChild(row);
    document.body.appendChild(panelEl);

    // 首次问候
    const nick = (DF.nickname || '').trim();
    push('xj', '我是小胶。' + (nick ? (nick + '，') : '') + '枪、物资、干员、联机、按键——想问什么直接说。');
  }

  function push(who, text) {
    const m = el('div', 'xj-msg ' + who);
    m.textContent = text;
    logEl.appendChild(m);
    logEl.scrollTop = logEl.scrollHeight;
    return m;
  }

  function system(text) {
    build();
    const m = el('div', 'xj-sys', text);
    logEl.appendChild(m);
    logEl.scrollTop = logEl.scrollHeight;
    return m;
  }

  function setStatus(text, cls) {
    if (!modelBtn) return;
    modelBtn.textContent = text;
    modelBtn.className = 'm' + (cls ? ' ' + cls : '');
  }

  function send(text) {
    const q = String(text || '').trim();
    if (!q) return;
    build();
    inEl.value = '';
    push('me', q);

    const typing = push('xj typing', '小胶 正在输入…');
    const backends = DF.XiaoJiao.backend;
    if (typeof backends === 'function') {
      let live = null;
      const onToken = function (t) {
        if (!live) { typing.remove(); live = push('xj', ''); }
        live.textContent += t;
        logEl.scrollTop = logEl.scrollHeight;
      };
      Promise.resolve(backends(q, onToken)).then(function (r) {
        typing.remove();
        const txt = (r && String(r).trim()) || engine.reply(q);
        if (live && live.textContent.trim()) {
          live.textContent = txt;   // 用最终（经过数字校验的）文本收尾
        } else {
          if (live) live.remove();
          push('xj', txt);
        }
        logEl.scrollTop = logEl.scrollHeight;
      }).catch(function () {
        typing.remove();
        if (live) live.remove();
        push('xj', engine.reply(q));
      });
      return;
    }
    const delay = 180 + Math.min(420, q.length * 18);
    setTimeout(function () {
      typing.remove();
      push('xj', engine.reply(q));
    }, delay);
  }

  function open() {
    build();
    panelEl.classList.remove('hidden');
    DF.xjOpen = true;
    if (mem.count == null) mem.count = 0;
    mem.count++;
    saveMem();
    setTimeout(function () { try { inEl.focus(); } catch (e) { } }, 60);
  }
  function close() {
    if (panelEl) panelEl.classList.add('hidden');
    DF.xjOpen = false;
    try { inEl.blur(); } catch (e) { }
  }
  function toggle() { if (DF.xjOpen) close(); else open(); }

  DF.XiaoJiao = {
    open: open,
    close: close,
    toggle: toggle,
    ask: function (text) { build(); open(); send(text); },
    /** 接入真模型的钩子：赋值为 async (问题, onToken) => '回答文本' 即可，失败会自动回退本地引擎 */
    backend: null,
    _engine: engine,
    system: system,
    setStatus: setStatus,
    version: '2.3'
  };

  // ESC 关闭（捕获阶段，先于游戏按键）
  window.addEventListener('keydown', function (e) {
    if (!DF.xjOpen) return;
    if (e.key === 'Escape' || e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  }, true);

  // 大厅/局内都能打开：DOMContentLoaded 后建 FAB
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { build(); });
  } else {
    setTimeout(build, 0);
  }
})();
