// LOL AI Coach - Riot Data Dragon adapter (official static data, no API key).
// Only public champion data is fetched; no player data leaves the device.
// Falls back to bundled demo data when offline or when fetch is unavailable.
(function (global) {
  'use strict';
  var BASE = 'https://ddragon.leagueoflegends.com';
  var LOCALE = 'zh_TW';
  var CACHE_KEY = 'lol-ai-coach:ddragon:zh_TW:v1';
  var CACHE_TTL_MS = 24 * 60 * 60 * 1000;

  function versionsUrl() { return BASE + '/api/versions.json'; }
  function championsUrl(version, locale) {
    return BASE + '/cdn/' + encodeURIComponent(version) + '/data/' +
      encodeURIComponent(locale || LOCALE) + '/champion.json';
  }
  function iconUrl(version, imageFull) {
    return BASE + '/cdn/' + encodeURIComponent(version) + '/img/champion/' +
      encodeURIComponent(imageFull);
  }

  // Normalize Data Dragon champion.json into the app's display shape.
  // Official fields only; no win rates or other third-party statistics.
  function normalize(payload, version) {
    if (!payload || typeof payload !== 'object' || !payload.data) return [];
    return Object.keys(payload.data).map(function (key) {
      var c = payload.data[key] || {};
      var info = c.info || {};
      var stats = c.stats || {};
      return {
        ddId: c.id || key,
        key: c.key || '',
        name: c.name || key,
        title: c.title || '',
        tags: Array.isArray(c.tags) ? c.tags.slice() : [],
        partype: c.partype || '',
        blurb: c.blurb || '',
        info: {
          attack: Number(info.attack) || 0,
          defense: Number(info.defense) || 0,
          magic: Number(info.magic) || 0,
          difficulty: Number(info.difficulty) || 0
        },
        stats: {
          hp: Number(stats.hp) || 0,
          mp: Number(stats.mp) || 0,
          armor: Number(stats.armor) || 0,
          spellblock: Number(stats.spellblock) || 0,
          attackdamage: Number(stats.attackdamage) || 0,
          movespeed: Number(stats.movespeed) || 0,
          attackrange: Number(stats.attackrange) || 0
        },
        icon: c.image && c.image.full ? iconUrl(version, c.image.full) : ''
      };
    }).sort(function (a, b) { return a.name.localeCompare(b.name, 'zh-Hant'); });
  }

  function readCache(storage, now) {
    try {
      var raw = storage && storage.getItem(CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.version || !Array.isArray(parsed.champions) ||
          !parsed.champions.length || typeof parsed.fetchedAt !== 'number') return null;
      if (now - parsed.fetchedAt > CACHE_TTL_MS) return null;
      return parsed;
    } catch (e) { return null; }
  }
  function writeCache(storage, entry) {
    try { if (storage) storage.setItem(CACHE_KEY, JSON.stringify(entry)); } catch (e) { /* quota/private mode: ignore */ }
  }

  // fetchFn/storage/now are injectable for tests. Resolves to
  // { source:'data-dragon'|'cache', version, locale, fetchedAt, champions }
  // or rejects; callers keep demo data on rejection.
  function loadChampions(options) {
    options = options || {};
    var fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    var storage = options.storage !== undefined ? options.storage :
      (typeof localStorage !== 'undefined' ? localStorage : null);
    var now = typeof options.now === 'number' ? options.now : Date.now();
    var cached = readCache(storage, now);
    if (cached) {
      return Promise.resolve({ source: 'cache', version: cached.version, locale: LOCALE,
        fetchedAt: cached.fetchedAt, champions: cached.champions });
    }
    if (!fetchFn) return Promise.reject(new Error('fetch unavailable'));
    function getJson(url) {
      return fetchFn(url).then(function (res) {
        if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 'no response') + ' for ' + url);
        return res.json();
      });
    }
    return getJson(versionsUrl()).then(function (versions) {
      if (!Array.isArray(versions) || !versions.length) throw new Error('empty versions list');
      var version = String(versions[0]);
      return getJson(championsUrl(version)).then(function (payload) {
        var champions = normalize(payload, version);
        if (!champions.length) throw new Error('empty champion data');
        var entry = { version: version, fetchedAt: now, champions: champions };
        writeCache(storage, entry);
        return { source: 'data-dragon', version: version, locale: LOCALE,
          fetchedAt: now, champions: champions };
      });
    });
  }

  var api = { BASE: BASE, LOCALE: LOCALE, CACHE_KEY: CACHE_KEY, CACHE_TTL_MS: CACHE_TTL_MS,
    versionsUrl: versionsUrl, championsUrl: championsUrl, iconUrl: iconUrl,
    normalize: normalize, loadChampions: loadChampions };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolDataDragon = api;
})(typeof window !== 'undefined' ? window : globalThis);
