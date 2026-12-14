'use strict';
/* Voice settings logic (v29 voices + v30 broadcast personalities).
   Pure helpers so they are unit-testable: list every Chinese system
   voice (zh-TW first, then zh-HK/zh-CN/zh), label likely female
   voices, clamp volume/pitch/rate, pick the saved voice with an
   honest fallback, and style broadcast wording per personality.
   Personalities are original text styles only: no impersonation of
   any real person, champion or creator voice. Actual voices depend
   on what Windows/Edge/Chrome has installed; we never invent voices.
   User commands always win over personality: muted stays silent and
   brief mode gets no personality prefix (never longer). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LolVoice = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // Known female voice names across Windows / Edge / Chrome / macOS.
  var FEMALE = /HsiaoChen|HsiaoYu|MeiJia|Mei-Jia|Ting-?Ting|Sin-?Ji|Yaoyao|Huihui|Xiaoxiao|Xiaoyi|Xiaohan|Xiaomo|Xiaorui|Xiaoshuang|Xiaoxuan|Xiaoyan|Xiaoyou|Xiaozhen|Yunxi|female|woman|女/i;
  var MALE = /YunJhe|Yun-?Jhe|Zhiwei|Kangkang|Yunyang|Yunfeng|male|man|男/i;

  function genderOf(voice) {
    var name = String((voice && voice.name) || '');
    if (FEMALE.test(name)) return 'female';
    if (MALE.test(name)) return 'male';
    return 'unknown';
  }
  function langRank(lang) {
    lang = String(lang || '').replace('_', '-').toLowerCase();
    if (lang === 'zh-tw') return 0;
    if (lang === 'zh-hk') return 1;
    if (lang === 'zh-cn') return 2;
    if (lang.indexOf('zh') === 0) return 3;
    return 9;
  }
  // All Chinese voices, zh-TW first; female before male within a lang.
  function chineseVoices(voices) {
    return (voices || []).filter(function (v) {
      return langRank(v && v.lang) < 9;
    }).slice().sort(function (a, b) {
      var d = langRank(a.lang) - langRank(b.lang);
      if (d) return d;
      var g = { female: 0, unknown: 1, male: 2 };
      d = g[genderOf(a)] - g[genderOf(b)];
      if (d) return d;
      return String(a.name).localeCompare(String(b.name));
    });
  }
  function label(voice) {
    var g = genderOf(voice);
    var tag = g === 'female' ? '（女聲）' : g === 'male' ? '（男聲）' : '';
    return String(voice.name) + tag + '（' + String(voice.lang) + '）';
  }
  function clamp(n, lo, hi, dflt) {
    n = Number(n);
    if (!isFinite(n)) return dflt;
    return Math.min(hi, Math.max(lo, n));
  }

  /* Broadcast personalities (v30). Original wording styles only.
     prefix is prepended verbatim; the original sentence (times,
     numbers, champion names, objectives) is never altered.
     pitch/rate are small offsets on top of the user's sliders. */
  var PERSONALITIES = [
    { id: 'calm', name: '冷靜教練',
      desc: '沉穩清楚、只講判斷，音調語速略降。',
      prefix: '冷靜判斷，', pitch: -0.05, rate: -0.03,
      preview: '冷靜判斷，小龍六十秒後刷新，先做視野再站位。' },
    { id: 'hype', name: '熱血主播',
      desc: '像賽事主播一樣有氣勢，音調語速略升。',
      prefix: '來了來了，這波關鍵！', pitch: 0.15, rate: 0.12,
      preview: '來了來了！小龍六十秒後刷新，這波團戰要搶下來！' },
    { id: 'gentle', name: '溫柔陪玩',
      desc: '輕聲陪你打，不催不罵，語速略慢。',
      prefix: '慢慢來，我們一起看，', pitch: 0.08, rate: -0.06,
      preview: '慢慢來，小龍六十秒後刷新，我們一起把視野做好，不急。' },
    { id: 'roast', name: '毒舌損友',
      desc: '輕鬆吐槽像損友，不辱罵、不針對個人。',
      prefix: '欸欸，別夢遊了，', pitch: 0.05, rate: 0.05,
      preview: '欸欸，別夢遊了，小龍六十秒後刷新，視野先插好，拜託。' }
  ];
  var DEFAULT_PERSONA = 'calm';
  function personalityOf(id) {
    for (var i = 0; i < PERSONALITIES.length; i++)
      if (PERSONALITIES[i].id === id) return PERSONALITIES[i];
    return PERSONALITIES[0]; // unknown -> default, never crash
  }
  /* Style one broadcast line. state = {muted, brief} user commands:
     muted (and not a forced answer) -> null, personality must never
     make a muted coach speak; brief -> text unchanged, personality
     must never make a brief line longer. Facts are preserved: the
     original text is kept verbatim after the prefix. */
  function styleBroadcast(text, personaId, state, force) {
    var t = String(text || '');
    if (!t) return t;
    if (state && state.muted && !force) return null;
    if (state && state.brief) return t;
    return personalityOf(personaId).prefix + t;
  }
  function previewText(personaId) {
    return personalityOf(personaId).preview;
  }

  function normalizeCfg(cfg) {
    cfg = cfg || {};
    return {
      voice: typeof cfg.voice === 'string' ? cfg.voice : '',
      volume: clamp(cfg.volume, 0, 1, 1),
      pitch: clamp(cfg.pitch, 0.5, 2, 1.1),
      rate: clamp(cfg.rate, 0.5, 2, 1.02),
      persona: personalityOf(cfg.persona).id
    };
  }
  /* Effective utterance settings: user's sliders plus the chosen
     personality's pitch/rate offset, clamped to legal ranges. */
  function effectiveCfg(cfg) {
    var c = normalizeCfg(cfg);
    var p = personalityOf(c.persona);
    c.pitch = Math.round(clamp(c.pitch + p.pitch, 0.5, 2, 1.1) * 100) / 100;
    c.rate = Math.round(clamp(c.rate + p.rate, 0.5, 2, 1.02) * 100) / 100;
    return c;
  }
  // Saved voice wins; else first zh-TW, else first Chinese, else null.
  function pickVoice(voices, cfg) {
    var list = chineseVoices(voices);
    var want = cfg && cfg.voice;
    if (want) {
      var hit = (voices || []).filter(function (v) {
        return v.name === want; })[0];
      if (hit) return hit;
    }
    return list[0] || null;
  }
  return { genderOf: genderOf, chineseVoices: chineseVoices,
    label: label, normalizeCfg: normalizeCfg, pickVoice: pickVoice,
    PERSONALITIES: PERSONALITIES, DEFAULT_PERSONA: DEFAULT_PERSONA,
    personalityOf: personalityOf, styleBroadcast: styleBroadcast,
    previewText: previewText, effectiveCfg: effectiveCfg };
});
