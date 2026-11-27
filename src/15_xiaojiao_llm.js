/* ============================================================
 *  15_xiaojiao_llm.js —— 小胶的「真模型」后端（v2.4）
 *  在浏览器里本地跑一个蒸馏小模型（transformers.js + WebGPU）：
 *    · 标准档：Qwen2.5-0.5B-Instruct（q4f16 ≈ 460 MB，中文能用）
 *    · 极速档：SmolLM2-135M-Instruct（q4f16 ≈ 112 MB，英文为主）
 *  模型只负责「把话说人话 / 闲聊」；游戏事实仍由 14_xiaojiao.js 的
 *  本地引擎查真实数据后作为【资料】喂进来，模型不许编数字。
 *  没有 WebGPU / 加载失败 / 断网 → 自动回退本地引擎，界面不报错。
 *  首次点「真模型」会从 HuggingFace CDN 下载并缓存在浏览器里。
 * ============================================================ */
(function () {
  'use strict';
  if (typeof DF === 'undefined' || !DF) return;

  var CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5/dist/transformers.min.js';

  var MODELS = {
    std: { id: 'onnx-community/Qwen2.5-0.5B-Instruct', mb: 460, short: 'Qwen2.5-0.5B', tag: '0.5B', note: '中文' },
    lite: { id: 'HuggingFaceTB/SmolLM2-135M-Instruct', mb: 112, short: 'SmolLM2-135M', tag: '135M', note: '0.1G·英文' }
  };

  var SYS_BASE = '你是射击游戏《三胶着行动》里的助手「小胶」。说话简短、口语化、像老玩家提醒队友，最多两句话。' +
    '不要用 Markdown、不要列表、不要换行分点。';
  var SYS_CTX = '下面【资料】是游戏里的真实数据。回答游戏问题时只能用【资料】里的名称和数字，绝不能编造或换算；' +
    '资料里有多个名字就都写上，用顿号连接；资料里没有的就直说「这个我没查到」。';
  var SYS_CHAT = '玩家只是在闲聊或问游戏外的事，自然聊天即可，别硬扯到游戏。';

  var lib = null;          // transformers.js 模块
  var gen = null;          // pipeline
  var state = 'idle';      // idle | loading | ready | error
  var current = 'std';
  var device = 'wasm';
  var loadedKey = '';
  var errMsg = '';

  function hasGPU() { try { return !!(navigator.gpu && navigator.gpu.requestAdapter); } catch (e) { return false; } }

  function chip(txt, cls) {
    if (DF.XiaoJiao && DF.XiaoJiao.setStatus) DF.XiaoJiao.setStatus(txt, cls || '');
    DF.xjLLM = { state: state, model: current, device: device, text: txt };
  }

  function sysLine(txt) {
    if (DF.XiaoJiao && DF.XiaoJiao.system) DF.XiaoJiao.system(txt);
  }

  function saved() { try { return localStorage.getItem('df_xiaojiao_llm') || ''; } catch (e) { return ''; } }
  function save(v) { try { localStorage.setItem('df_xiaojiao_llm', v || ''); } catch (e) { } }

  var forceDevice = '';
  function pickDevice() { return forceDevice || (hasGPU() ? 'webgpu' : 'wasm'); }
  function pickDtype() { return device === 'webgpu' ? (f16ok ? 'q4f16' : 'q4') : 'q4'; }

  // WebGPU 只有支持 shader-f16 的显卡才能跑 q4f16，否则退回 q4
  var f16ok = true;
  function probeAdapter() {
    if (!hasGPU()) return Promise.resolve(false);
    return navigator.gpu.requestAdapter().then(function (a) {
      if (!a) return false;
      f16ok = !!(a.features && a.features.has && a.features.has('shader-f16'));
      return true;
    }).catch(function () { return false; });
  }

  // 建 pipeline；WebGPU 建不起来（老显卡 / 驱动）就自动用 CPU 再试一次
  function buildPipe(cfg, onPct) {
    var opts = {
      device: device,
      dtype: pickDtype(),
      progress_callback: function (d) {
        if (d && d.status === 'progress' && d.total) onPct(Math.round(d.loaded / d.total * 100));
      }
    };
    return lib.pipeline('text-generation', cfg.id, opts).catch(function (e) {
      if (opts.device !== 'webgpu') throw e;
      device = 'wasm';
      opts.device = 'wasm';
      opts.dtype = 'q4';
      return lib.pipeline('text-generation', cfg.id, opts);
    });
  }

  function load(which) {
    which = which || saved() || 'std';
    if (!MODELS[which]) which = 'std';
    current = which;
    var key = which + '|' + pickDevice();
    if (state === 'ready' && loadedKey === key) return Promise.resolve(gen);
    if (state === 'loading' && loadedKey === key) return gen._loading || Promise.reject(new Error('loading'));

    state = 'loading'; loadedKey = key; errMsg = '';
    var cfg = MODELS[which];
    var t0 = Date.now(), reported = 0;
    chip('真模型 ' + cfg.tag + ' 0%', 'loading');
    sysLine('正在下载 ' + cfg.short + '（约 ' + cfg.mb + ' MB，只需一次），请留在本页…');

    var p = probeAdapter().then(function (gpuOk) {
      device = gpuOk ? pickDevice() : (forceDevice || 'wasm');
      return import(/* webpackIgnore: true */ CDN);
    }).then(function (m) {
      lib = m;
      if (m.env) {
        m.env.allowLocalModels = false;
        m.env.useBrowserCache = true;
      }
      return buildPipe(cfg, function (pct) {
        if (pct >= reported + 5 || pct === 100) {
          reported = pct;
          chip('真模型 ' + cfg.tag + ' ' + pct + '%', 'loading');
        }
      });
    }).then(function (pipe) {
      gen = pipe;
      state = 'ready';
      var secs = ((Date.now() - t0) / 1000).toFixed(1);
      chip('真模型 ✓ ' + cfg.tag, 'ready');
      save(which);
      sysLine('真模型已就绪：' + cfg.short + '（' + (device === 'webgpu' ? 'WebGPU 加速' : 'CPU 模式，会慢些') +
        '，加载 ' + secs + ' s）。游戏事实仍然查本地数据，模型只负责说话。');
      return pipe;
    }).catch(function (e) {
      state = 'error';
      errMsg = String((e && e.message) || e).slice(0, 160);
      chip('真模型不可用 · 回退本地', 'error');
      sysLine('模型没加载成功（' + errMsg + '），已切回本地引擎，功能不受影响。');
      if (DF.XiaoJiao) DF.XiaoJiao.backend = null;
      throw e;
    });
    gen = gen; // no-op
    if (typeof p === 'object' && p) p._loading = p;
    load._p = p;
    return p;
  }

  /* ---------- 数字守卫：模型不许报出资料里没有的数字 ---------- */
  var SAFE_NUM = { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1, 10: 1, 0: 1 };
  function nums(s) {
    var out = [], m, re = /(\d[\d,]*(?:\.\d+)?)/g;
    var t = String(s || '').replace(/，/g, ',');
    while ((m = re.exec(t))) {
      var v = parseFloat(m[1].replace(/,/g, ''));
      if (!isNaN(v)) out.push(v);
    }
    return out;
  }
  function factSafe(text, ctx) {
    if (!ctx) return true;
    var allowed = {};
    nums(ctx).forEach(function (n) { allowed[n] = 1; });
    var bad = nums(text).filter(function (n) { return !SAFE_NUM[n] && !allowed[n]; });
    return bad.length === 0;
  }

  function clean(s) {
    var t = String(s || '')
      .replace(/<\|[^>]*?\|>/g, '')
      .replace(/\*\*/g, '')
      .replace(/^\s*(?:[-*•]|\d+[.、)])\s*/gm, '')
      .replace(/^[\s"「『]+|[\s」』"]+$/g, '')
      .replace(/\s*\n+\s*/g, '；')
      .replace(/。；/g, '；')
      .replace(/；{2,}/g, '；')
      .replace(/^(小胶[:：]\s*)/, '')
      .trim();
    return t.replace(/；$/, '');
  }

  function buildMsgs(q, ctx) {
    var sys = SYS_BASE + (ctx ? '\n' + SYS_CTX + '\n【资料】' + ctx : '\n' + SYS_CHAT);
    return [
      { role: 'system', content: sys },
      { role: 'user', content: String(q) }
    ];
  }

  function ask(q, onToken) {
    var engine = (DF.XiaoJiao && DF.XiaoJiao._engine) || null;
    var fact = '';
    try { fact = engine ? String(engine.reply(q) || '') : ''; } catch (e) { fact = ''; }
    // 本地引擎「没查到」时不给资料，让模型自由发挥（闲聊模式）
    var miss = /真没答案|没查到|听不懂|不在我的资料/.test(fact);
    // 带钱的答案（$xxx）直接由本地引擎回，避免小模型把价格和物品对错号
    if (!miss && /\$/.test(fact)) {
      if (onToken) onToken(fact);
      return Promise.resolve(fact);
    }
    var ctx = miss ? '' : fact;

    var ready = state === 'ready' ? Promise.resolve() : load(current);
    return ready.then(function () {
      if (!gen || !lib) throw new Error('no model');
      var streamed = '';
      var opts = {
        max_new_tokens: 96,
        do_sample: true,
        temperature: 0.6,
        top_p: 0.85,
        repetition_penalty: 1.1,
        return_full_text: false
      };
      try {
        if (lib.TextStreamer && gen.tokenizer && onToken) {
          opts.streamer = new lib.TextStreamer(gen.tokenizer, {
            skip_prompt: true, skip_special_tokens: true,
            callback_function: function (t) { streamed += t; try { onToken(t); } catch (e) { } }
          });
        }
      } catch (e) { }
      return gen(buildMsgs(q, ctx), opts).then(function (out) {
        var txt = clean(streamed);
        if (!txt) {
          try {
            var g = out && out[0] && out[0].generated_text;
            txt = clean(Array.isArray(g) ? g[g.length - 1].content : g);
          } catch (e) { txt = ''; }
        }
        if (!txt || txt.length < 2) return fact || '这次没想好怎么说，你再问一次？';
        if (!factSafe(txt, ctx)) return fact;   // 数字对不上 → 用本地引擎的准确说法
        return txt;
      });
    }).catch(function () {
      return fact || (engine ? engine.reply(q) : '');
    });
  }

  function enable(which) {
    if (DF.XiaoJiao) DF.XiaoJiao.backend = ask;
    save(which || current);
    chip('真模型 启动中…', 'loading');
    return load(which || current).then(function () { return true; });
  }
  function disable() {
    if (DF.XiaoJiao) DF.XiaoJiao.backend = null;
    save('');
    chip('本地引擎', '');
  }
  function isOn() { return !!(DF.XiaoJiao && DF.XiaoJiao.backend); }

  DF.XiaoJiaoLLM = {
    load: load,
    ask: ask,
    enable: enable,
    disable: disable,
    toggle: function (which) { if (isOn()) { disable(); return Promise.resolve(false); } return enable(which); },
    isOn: isOn,
    pendingHint: function () { var m = saved(); return (m && MODELS[m]) ? MODELS[m].tag : ''; },
    state: function () { return state; },
    info: function () { return { state: state, model: current, device: device, mb: MODELS[current].mb, err: errMsg, gpu: hasGPU() }; },
    models: MODELS,
    /** 测试/兜底用：DF.XiaoJiaoLLM.forceDevice('wasm') 之后再 enable() */
    forceDevice: function (d) { forceDevice = d || ''; state = 'idle'; gen = null; loadedKey = ''; return forceDevice; },
    cdn: CDN,
    version: '2.4'
  };

  // 上次用过真模型 → 面板打开时胶囊提示「点此加载」，不自动下几百 MB
})();
