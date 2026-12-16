// Local helper client (windows/lcu-helper.ps1) + LCU payload normalization.
// Read-only personal data from the user's own League Client on this PC.
(function (global) {
  'use strict';
  var HELPER = 'http://127.0.0.1:47831';
  var PHASE_LABELS = { None:'大廳', Lobby:'大廳', Matchmaking:'排隊中',
    ReadyCheck:'等待接受對局', ChampSelect:'英雄選擇', GameStart:'遊戲開始',
    InProgress:'遊戲進行中', WaitingForStats:'結算中', EndOfGame:'遊戲結束',
    Reconnect:'重新連線' };
  function get(path, fetchFn) {
    var f = fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    if (!f) return Promise.reject(new Error('fetch unavailable'));
    return f(HELPER + path).then(function (r) {
      if (!r.ok) throw new Error('helper HTTP ' + r.status);
      return r.json();
    });
  }
  function normalizeMatches(payload, champByKey) {
    var games = payload && payload.games && payload.games.games;
    if (!Array.isArray(games)) return [];
    return games.map(function (g) {
      var p = (g.participants && g.participants[0]) || {};
      var s = p.stats || {}, t = p.timeline || {};
      var champ = champByKey ? champByKey[String(p.championId)] : null;
      var minutes = Math.max(1, Math.round((g.gameDuration || 0) / 60));
      return {
        id: String(g.gameId || ''), date: g.gameCreationDate || '',
        queueId: g.queueId, championId: p.championId,
        champion: champ ? champ.id.toLowerCase() : String(p.championId || ''),
        championName: champ ? champ.name : ('英雄 ' + p.championId),
        role: t.lane || t.role || '', result: s.win ? 'W' : 'L',
        k: s.kills || 0, d: s.deaths || 0, a: s.assists || 0,
        cs: (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0),
        minutes: minutes, gold: s.goldEarned || 0,
        damage: s.totalDamageDealtToChampions || 0,
        vision: s.visionScore || 0, deathsEarly: 0, deathsLate: 0,
        items: [s.item0,s.item1,s.item2,s.item3,s.item4,s.item5,s.item6]
          .filter(function (x) { return x; })
      };
    });
  }
  function rankedSummary(payload) {
    var q = payload && payload.queues;
    if (!Array.isArray(q)) return null;
    var solo = q.find(function (x) { return x.queueType === 'RANKED_SOLO_5x5'; }) || q[0];
    if (!solo) return null;
    return { tier: solo.tier || 'UNRANKED', division: solo.division || '',
      lp: solo.leaguePoints || 0, wins: solo.wins || 0, losses: solo.losses || 0 };
  }

  // v70 multi-mode support. Concept reference only (Akari shows the
  // queue/mode and adapts champ select per mode, e.g. ARAM bench;
  // OP.GG keeps stats per mode) — no code copied. Detection uses
  // only data already exposed: lobby gameConfig (queueId/mapId/
  // gameMode) before the game and Live Client gameData in game.
  var QUEUE_MODES = {
    420:['ranked-solo','積分單雙'], 440:['ranked-flex','積分彈性'],
    400:['normal','一般對戰（選角）'], 430:['normal','一般對戰（盲選）'],
    450:['aram','隨機單中 ARAM'], 1700:['arena','競技場大亂鬥'],
    2400:['mayhem','海克斯大亂鬥'],
    1090:['tft','戰棋 TFT'], 1100:['tft','戰棋 TFT 積分'],
    1110:['tft','戰棋 TFT'], 1120:['tft','戰棋 TFT'],
    1130:['tft','戰棋 TFT'], 1140:['tft','戰棋 TFT'],
    1160:['tft','戰棋 TFT 雙人'], 1170:['tft','戰棋 TFT'],
    1900:['urf','阿福快打 URF'], 900:['urf','隨機阿福快打'],
    1020:['rotating','限時模式'], 1300:['rotating','限時模式'],
    1400:['rotating','限時模式'], 0:['custom','自訂對戰'],
    830:['bot','人機對戰'], 840:['bot','人機對戰'], 850:['bot','人機對戰'],
    3100:['custom','自訂對戰']
  };
  var GAMEMODE_MODES = {
    CLASSIC:['sr','召喚峽谷'], ARAM:['aram','隨機單中 ARAM'],
    CHERRY:['arena','競技場大亂鬥'], KIWI:['mayhem','海克斯大亂鬥'],
    TFT:['tft','戰棋 TFT'],
    URF:['urf','阿福快打 URF'], ARURF:['urf','隨機阿福快打'],
    ONEFORALL:['rotating','限時模式'], NEXUSBLITZ:['rotating','限時模式'],
    ULTBOOK:['rotating','限時模式'], PRACTICETOOL:['custom','練習模式'],
    TUTORIAL:['custom','教學模式']
  };
  var MAP_MODES = { 11:['sr','召喚峽谷'], 12:['aram','隨機單中 ARAM'],
    30:['arena','競技場大亂鬥'], 22:['tft','戰棋 TFT'] };
  function modeFeatures(id) {
    var sr = ['ranked-solo','ranked-flex','normal','bot','custom','sr'].indexOf(id) >= 0;
    return { lanes: sr, objectives: sr, counters: sr,
      bench: id === 'aram' || id === 'mayhem', tft: id === 'tft',
      augments: id === 'arena' || id === 'mayhem',
      teamPairs: id !== 'tft' };
  }
  function detectMode(input) {
    var cfg = (input && input.gameConfig) || {};
    var gd = (input && input.gameData) || {};
    var queueId = input && (input.queueId != null ? input.queueId : cfg.queueId);
    var gameMode = (input && input.gameMode) || cfg.gameMode || gd.gameMode;
    var mapId = input && (input.mapId != null ? input.mapId
      : (cfg.mapId != null ? cfg.mapId : gd.mapNumber));
    var hit = null, source = null;
    if (queueId != null && QUEUE_MODES[queueId]) {
      hit = QUEUE_MODES[queueId]; source = 'queueId';
    } else if (gameMode && GAMEMODE_MODES[String(gameMode).toUpperCase()]) {
      hit = GAMEMODE_MODES[String(gameMode).toUpperCase()]; source = 'gameMode';
    } else if (mapId != null && MAP_MODES[mapId]) {
      hit = MAP_MODES[mapId]; source = 'mapId';
    }
    if (!hit) return { id:'unknown', label:'模式未確認', known:false,
      queueId: queueId != null ? queueId : null,
      features: modeFeatures('sr') };
    return { id: hit[0], label: hit[1], known:true, source: source,
      queueId: queueId != null ? queueId : null,
      features: modeFeatures(hit[0]) };
  }
  var api = { HELPER:HELPER, PHASE_LABELS:PHASE_LABELS, get:get,
    detectMode:detectMode,
    normalizeMatches:normalizeMatches, rankedSummary:rankedSummary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolLcu = api;
})(typeof window !== 'undefined' ? window : globalThis);
