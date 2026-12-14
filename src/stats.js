'use strict';
/* Local match statistics + replay-style analysis from match-history
   data already on this machine. Does NOT read League replay files
   (.rofl is a proprietary format we do not parse) and does not
   fabricate timeline events: analysis is limited to end-of-game
   stats returned by the client. UMD: browser + Node tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LolStats = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  function n(x) { return Number(x) || 0; }
  // matches: normalized [{result,championName,role,queueId,k,d,a,cs,
  // minutes,gold,damage,vision}]
  function aggregate(matches) {
    var list = Array.isArray(matches) ? matches : [];
    var g = list.length;
    if (!g) return { games: 0 };
    var wins = 0, k = 0, d = 0, a = 0, cs = 0, mins = 0, gold = 0,
      dmg = 0, vis = 0;
    var byChamp = {}, byRole = {}, byQueue = {};
    list.forEach(function (m) {
      var w = m.result === 'W' ? 1 : 0;
      wins += w; k += n(m.k); d += n(m.d); a += n(m.a);
      cs += n(m.cs); mins += Math.max(1, n(m.minutes));
      gold += n(m.gold); dmg += n(m.damage); vis += n(m.vision);
      [['championName', byChamp], ['role', byRole], ['queueId', byQueue]]
        .forEach(function (pair) {
          var key = String(m[pair[0]] || '未知');
          var b = pair[1][key] || (pair[1][key] = { games: 0, wins: 0, k: 0, d: 0, a: 0 });
          b.games++; b.wins += w; b.k += n(m.k); b.d += n(m.d); b.a += n(m.a);
        });
    });
    function finish(map) {
      return Object.keys(map).map(function (key) {
        var b = map[key];
        return { key: key, games: b.games, wins: b.wins,
          winRate: Math.round(b.wins / b.games * 100),
          kda: Math.round((b.k + b.a) / Math.max(1, b.d) * 100) / 100 };
      }).sort(function (x, y) { return y.games - x.games; });
    }
    var streak = 0, streakType = list[0].result;
    for (var i = 0; i < g && list[i].result === streakType; i++) streak++;
    return { games: g, wins: wins, losses: g - wins,
      winRate: Math.round(wins / g * 100),
      kda: Math.round((k + a) / Math.max(1, d) * 100) / 100,
      avgK: Math.round(k / g * 10) / 10, avgD: Math.round(d / g * 10) / 10,
      avgA: Math.round(a / g * 10) / 10,
      csPerMin: Math.round(cs / mins * 10) / 10,
      goldPerMin: Math.round(gold / mins),
      damagePerMin: Math.round(dmg / mins),
      visionPerMin: Math.round(vis / mins * 100) / 100,
      streak: streak, streakType: streakType === 'W' ? '連勝' : '連敗',
      byChampion: finish(byChamp), byRole: finish(byRole),
      byQueue: finish(byQueue) };
  }
  // Per-match review from end-of-game stats only (no replay file).
  function reviewMatch(m) {
    if (!m) return null;
    var mins = Math.max(1, n(m.minutes));
    var notes = [];
    var csMin = n(m.cs) / mins;
    if (csMin >= 8) notes.push('補兵優秀（' + csMin.toFixed(1) + '/分）');
    else if (csMin < 5) notes.push('補兵偏低（' + csMin.toFixed(1) + '/分），可練尾刀與回城時機');
    if (n(m.d) >= 8) notes.push('死亡偏多（' + m.d + ' 次），留意站位與視野');
    else if (n(m.d) <= 2) notes.push('存活控制佳（死亡 ' + m.d + ' 次）');
    if (n(m.vision) / mins < 0.5) notes.push('視野分偏低，記得買真眼與插眼');
    if (n(m.damage) / mins >= 700) notes.push('輸出貢獻高');
    if (!notes.length) notes.push('整體表現平穩');
    return { championName: m.championName, result: m.result,
      kda: n(m.k) + '/' + n(m.d) + '/' + n(m.a),
      csPerMin: Math.round(csMin * 10) / 10, notes: notes,
      source: '本地對局結算資料（未讀取 .rofl 重播專屬檔）' };
  }
  // Read-only loot summary: group counts, never disenchant/upgrade.
  function summarizeLoot(items) {
    var list = Array.isArray(items) ? items : [];
    var byType = {}, total = 0;
    list.forEach(function (it) {
      var c = n(it.count) || 1; total += c;
      var t = String(it.type || it.lootId || '其他');
      byType[t] = (byType[t] || 0) + c;
    });
    return { total: total, kinds: list.length, byType: byType,
      items: list.slice(0, 100).map(function (it) {
        return { name: it.localizedName || it.itemDesc || it.lootId || '未知',
          count: n(it.count) || 1, type: it.type || '' };
      }) };
  }
  // Read-only friends summary: counts + names, no invite/delete.
  function summarizeFriends(friends) {
    var list = Array.isArray(friends) ? friends : [];
    var online = list.filter(function (f) {
      return f && f.availability && f.availability !== 'offline';
    }).length;
    return { total: list.length, online: online,
      names: list.slice(0, 100).map(function (f) {
        return { name: (f.gameName || f.name || '未知') +
            (f.gameTag ? ' #' + f.gameTag : ''),
          availability: f.availability || 'offline' };
      }) };
  }
  // Filter normalized matches. opts: {champion, role, queueId, result,
  // limit} — empty/'all' means no constraint. Order preserved.
  function filterMatches(matches, opts) {
    var o = opts || {};
    var list = (Array.isArray(matches) ? matches : []).filter(function (m) {
      if (o.champion && o.champion !== 'all' &&
          m.championName !== o.champion) return false;
      if (o.role && o.role !== 'all' && m.role !== o.role) return false;
      if (o.queueId && o.queueId !== 'all' &&
          String(m.queueId) !== String(o.queueId)) return false;
      if (o.result && o.result !== 'all' && m.result !== o.result)
        return false;
      return true;
    });
    var lim = Number(o.limit) || 0;
    return lim > 0 ? list.slice(0, lim) : list;
  }
  function distinctValues(matches, field) {
    var seen = {};
    (matches || []).forEach(function (m) {
      if (m[field] != null && m[field] !== '') seen[String(m[field])] = 1;
    });
    return Object.keys(seen).sort();
  }
  // Player card summary from legally obtained data only. Anonymous
  // players stay anonymous: caller passes name=null and we never try
  // to resolve identity. Role preference / mastery are inferred from
  // recent matches and labelled as such (no official source).
  function playerCardSummary(input) {
    var inp = input || {};
    var matches = Array.isArray(inp.matches) ? inp.matches : [];
    var agg = aggregate(matches);
    var anonymous = !inp.name;
    return {
      name: anonymous ? '匿名玩家' : inp.name,
      anonymous: anonymous,
      rank: inp.rank || null,
      games: agg.games || 0,
      winRate: agg.games ? agg.winRate : null,
      streak: agg.games ? agg.streak + agg.streakType : null,
      kda: agg.games ? agg.kda : null,
      topChampions: agg.games ? agg.byChampion.slice(0, 3) : [],
      rolePreference: agg.games && agg.byRole.length
        ? { role: agg.byRole[0].key, games: agg.byRole[0].games,
            inferred: true, note: '由近場推估，非官方位置偏好' }
        : null,
      mark: inp.mark || null,
      metBefore: !!inp.metBefore,
      note: anonymous
        ? '選角匿名中，官方公開身分後自動更新'
        : '資料來自本機客戶端公開欄位與近場戰績'
    };
  }
  return { aggregate: aggregate, reviewMatch: reviewMatch,
    summarizeLoot: summarizeLoot, summarizeFriends: summarizeFriends,
    filterMatches: filterMatches, distinctValues: distinctValues,
    playerCardSummary: playerCardSummary };
});
