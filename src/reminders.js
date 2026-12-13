// In-game voice reminder logic (opt-in, default off).
// Uses only official Live Client Data events the player can already see:
// objective spawn timers shown in game, own score/CS pace. No enemy
// cooldown tracking, no hidden information, no automated play.
(function (global) {
  'use strict';
  var OBJECTIVES = [
    { key:'dragon', label:'小龍', firstSpawn:300, respawn:300, event:'DragonKill' },
    { key:'herald', label:'預示者', firstSpawn:900, respawn:0, event:'HeraldKill' },
    { key:'baron', label:'巴龍', firstSpawn:1200, respawn:360, event:'BaronKill' }
  ];
  function nextSpawns(gameTime, events) {
    events = Array.isArray(events) ? events : [];
    return OBJECTIVES.map(function (o) {
      var kills = events.filter(function (e) { return e.EventName === o.event; });
      var next;
      if (!kills.length) next = o.firstSpawn;
      else if (!o.respawn) next = null;
      else next = kills[kills.length - 1].EventTime + o.respawn;
      return { key:o.key, label:o.label, nextSpawn:next,
        secondsLeft: next === null ? null : Math.round(next - gameTime) };
    }).filter(function (o) { return o.secondsLeft !== null && o.secondsLeft > -30; });
  }
  // Returns reminder texts due at this gameTime; caller dedupes by key+threshold.
  function dueReminders(gameTime, events) {
    var out = [];
    nextSpawns(gameTime, events).forEach(function (o) {
      [60, 30].forEach(function (t) {
        // 4s window: a slow 1s poll must not skip the warning entirely.
        // Caller dedupes by id, so it still speaks exactly once.
        if (o.secondsLeft <= t && o.secondsLeft > t - 4) {
          out.push({ id:o.key + '-' + Math.round(o.nextSpawn) + '-' + t,
            text:o.label + '將在約 ' + o.secondsLeft + ' 秒後刷新，準備視野與站位。' });
        }
      });
      // Only 60s and 30s warnings per user preference.
    });
    return out;
  }
  function csPaceReminder(gameTime, cs) {
    if (gameTime < 600) return null;
    var perMin = cs / (gameTime / 60);
    if (perMin >= 9) return '補兵節奏很好，每分鐘 ' + perMin.toFixed(1) + '，保持。';
    if (perMin < 5.5) return '目前每分鐘補兵 ' + perMin.toFixed(1) + '，注意回線收兵。';
    return null;
  }
  var api = { OBJECTIVES:OBJECTIVES, nextSpawns:nextSpawns,
    dueReminders:dueReminders, csPaceReminder:csPaceReminder };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolReminders = api;
})(typeof window !== 'undefined' ? window : globalThis);
