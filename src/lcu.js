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
  var api = { HELPER:HELPER, PHASE_LABELS:PHASE_LABELS, get:get,
    normalizeMatches:normalizeMatches, rankedSummary:rankedSummary };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolLcu = api;
})(typeof window !== 'undefined' ? window : globalThis);
