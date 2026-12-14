'use strict';
/* Local tools: settings backup, player marks, item-set validation,
   stream-mode masking, diagnostics masking. Pure logic, no network.
   UMD: browser (window.LolTools) + Node tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LolTools = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var SENSITIVE = /token|password|passwd|secret|api[-_]?key|cookie|auth/i;
  var ALLOWED_PREFIX = ['set:', 'risk:', 'riskAck:', 'auto-', 'acceptDelay',
    'voiceCfg', 'lol-voice-state', 'metPlayers', 'playerMarks', 'uiVersion'];

  function isAllowedKey(k) {
    if (SENSITIVE.test(k)) return false;
    return ALLOWED_PREFIX.some(function (p) { return k.indexOf(p) === 0; });
  }
  // store: plain object of localStorage-like key->string
  function exportSettings(store, version) {
    var out = {};
    Object.keys(store || {}).forEach(function (k) {
      if (isAllowedKey(k)) out[k] = store[k];
    });
    return { app: 'lol-ai-coach', kind: 'settings-backup',
      version: version || null, exportedAt: new Date().toISOString(),
      settings: out };
  }
  function validateImport(data) {
    if (!data || data.app !== 'lol-ai-coach' ||
        data.kind !== 'settings-backup' ||
        !data.settings || typeof data.settings !== 'object')
      return { ok: false, error: '不是 LOL AI Coach 設定備份檔' };
    var accepted = {}, rejected = [];
    Object.keys(data.settings).forEach(function (k) {
      if (isAllowedKey(k) && typeof data.settings[k] === 'string')
        accepted[k] = data.settings[k];
      else rejected.push(k);
    });
    return { ok: true, accepted: accepted, rejected: rejected,
      count: Object.keys(accepted).length };
  }

  // Player marks: [{name, tag, note, updatedAt}]
  function upsertMark(marks, mark) {
    var name = String((mark && mark.name) || '').trim();
    if (!name) return { ok: false, error: '玩家名稱必填' };
    var list = (marks || []).filter(function (m) { return m.name !== name; });
    list.push({ name: name, tag: String(mark.tag || '').slice(0, 20),
      note: String(mark.note || '').slice(0, 200),
      updatedAt: new Date().toISOString() });
    return { ok: true, marks: list };
  }
  function removeMark(marks, name) {
    return (marks || []).filter(function (m) { return m.name !== name; });
  }
  function findMark(marks, name) {
    return (marks || []).find(function (m) { return m.name === name; }) || null;
  }

  // Item set: {title, blocks:[{type, items:[{id,count}]}]}
  function validateItemSet(set) {
    if (!set || typeof set !== 'object')
      return { ok: false, error: '裝備組必須是物件' };
    if (!String(set.title || '').trim())
      return { ok: false, error: '裝備組缺少 title' };
    if (!Array.isArray(set.blocks) || !set.blocks.length)
      return { ok: false, error: '裝備組缺少 blocks' };
    var total = 0;
    for (var i = 0; i < set.blocks.length; i++) {
      var b = set.blocks[i];
      if (!b || !Array.isArray(b.items) || !b.items.length)
        return { ok: false, error: 'block ' + i + ' 缺少 items' };
      for (var j = 0; j < b.items.length; j++) {
        var id = String(b.items[j] && b.items[j].id || '');
        if (!/^\d+$/.test(id))
          return { ok: false, error: '裝備 id 必須是數字：' + id };
        total++;
      }
    }
    return { ok: true, title: set.title, blocks: set.blocks.length,
      items: total };
  }
  function parseItemSetImport(text) {
    var data;
    try { data = JSON.parse(text); }
    catch (e) { return { ok: false, error: 'JSON 解析失敗' }; }
    var sets = Array.isArray(data) ? data
      : (data.itemSets || [data]);
    for (var i = 0; i < sets.length; i++) {
      var v = validateItemSet(sets[i]);
      if (!v.ok) return v;
    }
    return { ok: true, itemSets: sets, count: sets.length };
  }

  function maskName(name) {
    var s = String(name || '');
    if (!s) return s;
    return s.charAt(0) + '＊＊＊';
  }
  function maskDiagnostic(obj) {
    if (Array.isArray(obj)) return obj.map(maskDiagnostic);
    if (obj && typeof obj === 'object') {
      var out = {};
      Object.keys(obj).forEach(function (k) {
        out[k] = SENSITIVE.test(k) ? '[masked]' : maskDiagnostic(obj[k]);
      });
      return out;
    }
    return obj;
  }
  // Reset scopes: which stored keys each scope removes. Only our own
  // whitelisted keys are ever touched; credentials are never stored.
  var RESET_SCOPES = {
    automation: ['auto-', 'acceptDelay'],
    voice: ['voiceCfg', 'lol-voice-state'],
    risk: ['risk:', 'riskAck:'],
    marks: ['playerMarks', 'metPlayers'],
    ui: ['set:', 'uiVersion']
  };
  function keysForReset(store, scope) {
    var prefixes = scope === 'all'
      ? ALLOWED_PREFIX : (RESET_SCOPES[scope] || []);
    return Object.keys(store || {}).filter(function (k) {
      return isAllowedKey(k) && prefixes.some(function (p) {
        return k.indexOf(p) === 0; });
    });
  }
  // Cache keys safe to clear (Data Dragon snapshot cache etc.).
  function cacheKeys(store) {
    return Object.keys(store || {}).filter(function (k) {
      return /cache|ddragon|snapshot/i.test(k) && !SENSITIVE.test(k);
    });
  }
  function storageSummary(store) {
    var keys = Object.keys(store || {});
    var bytes = keys.reduce(function (sum, k) {
      return sum + k.length + String(store[k]).length; }, 0);
    return { keys: keys.length, approxBytes: bytes,
      settingsKeys: keys.filter(isAllowedKey).length,
      cacheKeys: cacheKeys(store).length };
  }
  return { isAllowedKey: isAllowedKey, exportSettings: exportSettings,
    RESET_SCOPES: RESET_SCOPES, keysForReset: keysForReset,
    cacheKeys: cacheKeys, storageSummary: storageSummary,
    validateImport: validateImport, upsertMark: upsertMark,
    removeMark: removeMark, findMark: findMark,
    validateItemSet: validateItemSet,
    parseItemSetImport: parseItemSetImport, maskName: maskName,
    maskDiagnostic: maskDiagnostic };
});
