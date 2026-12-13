// LOL client connection modules, isolated by data source.
// - Live Client Data API: official, local https://127.0.0.1:2999 (in-game only).
//   Passive display only; never used to direct decisions in real time.
// - LCU: DISABLED pending Riot product registration/policy confirmation.
// - Riot API: interface only; production key must live behind a backend proxy,
//   never embedded in the app. No key is stored here.
(function (global) {
  'use strict';
  var STATES = ['not-running','client-open','lobby','queue','champ-select',
    'loading','in-game','ended','error','unknown'];
  var STATE_LABELS = { 'not-running':'LOL 未啟動','client-open':'客戶端已啟動',
    'lobby':'大廳','queue':'排隊中','champ-select':'英雄選擇','loading':'遊戲載入',
    'in-game':'遊戲進行中','ended':'遊戲結束','error':'連線異常','unknown':'未知' };

  function liveClient(fetchFn, timeoutMs) {
    var f = fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    return {
      enabled: true,
      probe: function () {
        if (!f) return Promise.resolve({ state:'unknown', reason:'fetch unavailable' });
        var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timer = ctrl ? setTimeout(function(){ ctrl.abort(); }, timeoutMs || 1500) : null;
        return f('https://127.0.0.1:2999/liveclientdata/gamestats',
            ctrl ? { signal: ctrl.signal } : undefined)
          .then(function (r) {
            if (timer) clearTimeout(timer);
            if (!r.ok) return { state:'error', reason:'HTTP ' + r.status };
            return r.json().then(function (g) {
              return { state:'in-game', gameTime: g.gameTime, gameMode: g.gameMode,
                mapName: g.mapName, source:'Live Client Data API' };
            });
          })
          .catch(function () {
            if (timer) clearTimeout(timer);
            // Not in game, client closed, or self-signed cert rejected by browser.
            // Desktop build handles the local cert; browser cannot distinguish.
            return { state:'unknown',
              reason:'Live Client 無回應（未在遊戲中，或瀏覽器拒絕本機憑證）' };
          });
      }
    };
  }
  var lcu = { enabled:false,
    reason:'LCU 非官方支援介面，待 Riot 產品註冊確認後才啟用；目前停用隔離。',
    probe:function(){ return Promise.resolve({ state:'unknown', reason:this.reason }); } };
  var riotApi = { enabled:false,
    reason:'需 Riot 產品審核與 production key（後端代理保管，不內嵌於程式）。',
    matchHistory:function(){ return Promise.reject(new Error(this.reason)); } };
  var api = { STATES:STATES, STATE_LABELS:STATE_LABELS, liveClient:liveClient,
    lcu:lcu, riotApi:riotApi };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolClient = api;
})(typeof window !== 'undefined' ? window : globalThis);
