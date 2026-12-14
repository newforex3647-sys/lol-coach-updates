// AI coach personalization: local long-term record + training progress.
// Local only (localStorage in browser). No upload, no external AI.
// Pure functions take/return plain state so they are unit-testable.
(function (global) {
  'use strict';
  var Coach = (typeof module !== 'undefined' && module.exports)
    ? require('./coach.js') : global.LolCoach;
  var KEY = 'lol-coach-personal-v1';
  var MAX_SNAPSHOTS = 60, MAX_NOTES = 100;

  function emptyState() {
    return { version: 1, profile: { mainLane: '', mainChampions: [], goal: '' },
      snapshots: [], planProgress: {}, notes: [] };
  }
  function sanitize(s) {
    var out = emptyState();
    if (!s || typeof s !== 'object') return out;
    if (s.profile && typeof s.profile === 'object') {
      out.profile.mainLane = String(s.profile.mainLane || '').slice(0, 20);
      out.profile.goal = String(s.profile.goal || '').slice(0, 120);
      out.profile.mainChampions = (Array.isArray(s.profile.mainChampions)
        ? s.profile.mainChampions : []).slice(0, 5).map(function (x) {
          return String(x).slice(0, 40); });
    }
    out.snapshots = (Array.isArray(s.snapshots) ? s.snapshots : [])
      .filter(function (x) { return x && x.at && isFinite(x.winRate); })
      .slice(-MAX_SNAPSHOTS);
    out.planProgress = (s.planProgress && typeof s.planProgress === 'object')
      ? s.planProgress : {};
    out.notes = (Array.isArray(s.notes) ? s.notes : [])
      .filter(function (x) { return x && x.text; }).slice(-MAX_NOTES);
    return out;
  }
  // Record a dated snapshot from recent matches; same-day replaces.
  function recordSnapshot(state, matches, nowIso) {
    var s = sanitize(state);
    if (!matches || !matches.length) return s;
    var sum = Coach.summarize(matches);
    var day = String(nowIso || new Date().toISOString()).slice(0, 10);
    var snap = { at: day, games: sum.games,
      winRate: +sum.winRate.toFixed(3), kda: +sum.kda.toFixed(2),
      csPerMin: +sum.csPerMin.toFixed(2),
      visionPerMin: +sum.visionPerMin.toFixed(2),
      deaths: +sum.deaths.toFixed(2),
      weaknesses: Coach.weaknesses(matches).map(function (w) { return w.key; }) };
    s.snapshots = s.snapshots.filter(function (x) { return x.at !== day; });
    s.snapshots.push(snap);
    s.snapshots = s.snapshots.slice(-MAX_SNAPSHOTS);
    return s;
  }
  // Long-term trend: latest snapshot vs earliest within window.
  function longTermTrend(state) {
    var s = sanitize(state);
    if (s.snapshots.length < 2) return null;
    var first = s.snapshots[0], last = s.snapshots[s.snapshots.length - 1];
    function d(k) { return +(last[k] - first[k]).toFixed(3); }
    return { from: first.at, to: last.at, days: s.snapshots.length,
      winRateDelta: d('winRate'), csDelta: d('csPerMin'),
      visionDelta: d('visionPerMin'), deathsDelta: d('deaths'),
      resolvedWeaknesses: first.weaknesses.filter(function (k) {
        return last.weaknesses.indexOf(k) < 0; }),
      persistentWeaknesses: last.weaknesses.filter(function (k) {
        return first.weaknesses.indexOf(k) >= 0; }) };
  }
  // Training plan with check-off progress persisted per focus key.
  function planWithProgress(state, matches) {
    var s = sanitize(state);
    return Coach.trainingPlan(matches).map(function (item) {
      var key = item.focus.split('（')[0];
      return { key: key, focus: item.focus, drill: item.drill,
        doneCount: (s.planProgress[key] && s.planProgress[key].done) || 0,
        lastDone: (s.planProgress[key] && s.planProgress[key].lastDone) || '' };
    });
  }
  function markDrillDone(state, key, nowIso) {
    var s = sanitize(state);
    var day = String(nowIso || new Date().toISOString()).slice(0, 10);
    var cur = s.planProgress[key] || { done: 0, lastDone: '' };
    if (cur.lastDone !== day) cur.done += 1; // once per day per drill
    cur.lastDone = day;
    s.planProgress[key] = cur;
    return s;
  }
  function addNote(state, text, nowIso) {
    var s = sanitize(state);
    var t = String(text || '').trim().slice(0, 200);
    if (!t) return s;
    s.notes.push({ at: String(nowIso || new Date().toISOString()).slice(0, 10),
      text: t });
    s.notes = s.notes.slice(-MAX_NOTES);
    return s;
  }
  function setProfile(state, patch) {
    var s = sanitize(state);
    if (patch && typeof patch === 'object') {
      if (patch.mainLane !== undefined) s.profile.mainLane = patch.mainLane;
      if (patch.goal !== undefined) s.profile.goal = patch.goal;
      if (patch.mainChampions !== undefined)
        s.profile.mainChampions = patch.mainChampions;
    }
    return sanitize(s);
  }
  // Personalized summary line; honest about sample size.
  function personalSummary(state, matches) {
    var s = sanitize(state), parts = [];
    if (s.profile.mainLane) parts.push('主路線：' + s.profile.mainLane);
    if (s.profile.goal) parts.push('目標：' + s.profile.goal);
    var t = longTermTrend(s);
    if (t) parts.push('長期紀錄 ' + t.from + ' → ' + t.to +
      '，勝率變化 ' + (t.winRateDelta >= 0 ? '+' : '') +
      Math.round(t.winRateDelta * 100) + '%，補兵/分變化 ' +
      (t.csDelta >= 0 ? '+' : '') + t.csDelta);
    else parts.push('長期紀錄不足（需至少 2 天快照），先累積再看趨勢。');
    if (matches && matches.length < 10)
      parts.push('近期樣本僅 ' + matches.length + ' 場，結論僅供參考。');
    return parts.join('；');
  }
  function load(storage) {
    try { return sanitize(JSON.parse(storage.getItem(KEY) || 'null')); }
    catch (e) { return emptyState(); }
  }
  function save(storage, state) {
    storage.setItem(KEY, JSON.stringify(sanitize(state)));
  }
  var api = { KEY: KEY, emptyState: emptyState, sanitize: sanitize,
    recordSnapshot: recordSnapshot, longTermTrend: longTermTrend,
    planWithProgress: planWithProgress, markDrillDone: markDrillDone,
    addNote: addNote, setProfile: setProfile,
    personalSummary: personalSummary, load: load, save: save };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolPersonal = api;
})(typeof window !== 'undefined' ? window : globalThis);
