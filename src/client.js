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
  // ---- Anonymous online-presence count (v72, Duke authorized) ----
  // Free public MQTT brokers over secure WebSocket (no account, no
  // key): EMQX broker.emqx.io:8084, HiveMQ broker.hivemq.com:8884.
  // Each running copy publishes ONLY a random anonymous id as a
  // heartbeat every 20s to one app topic and counts distinct ids
  // seen in the last 65s. No account name, champion, or game data
  // is sent. As with any internet connection the broker operator
  // can see the connecting IP; public brokers have no SLA and the
  // topic is visible in the app code, so the count is approximate
  // (someone could publish fake ids). ntfy.sh was rejected: its
  // free tier allows only 250 messages/day per IP, far below a
  // realtime heartbeat. Minimal MQTT 3.1.1 QoS0 codec, no library.
  var PRESENCE = {
    brokers: ['wss://broker.emqx.io:8084/mqtt',
      'wss://broker.hivemq.com:8884/mqtt'],
    topic: 'lolcoach/presence/v1/650693cc90b7c7a1',
    heartbeatMs: 20000, windowMs: 65000, keepAliveSec: 60
  };
  var ANON_ID_RE = /^[a-z0-9]{16,64}$/;
  function presencePayload(id) { return 'v1:' + id; }
  function parsePresencePayload(text) {
    var m = /^v1:([a-z0-9]{16,64})$/.exec(String(text || '').trim());
    return m ? m[1] : null;
  }
  function createPresenceTracker(windowMs) {
    var seen = {};
    return {
      note: function (id, now) {
        if (!ANON_ID_RE.test(String(id || ''))) return false;
        seen[id] = now; return true;
      },
      count: function (now) {
        var n = 0;
        for (var id in seen) {
          if (now - seen[id] <= (windowMs || PRESENCE.windowMs)) n++;
          else delete seen[id];
        }
        return n;
      }
    };
  }
  function utf8Bytes(s) {
    if (typeof TextEncoder !== 'undefined')
      return new TextEncoder().encode(s);
    var out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0x7f);
    return new Uint8Array(out);
  }
  function utf8Text(bytes) {
    if (typeof TextDecoder !== 'undefined')
      return new TextDecoder().decode(bytes);
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s;
  }
  function mqttRemainingLength(len) {
    var out = [];
    do {
      var b = len % 128; len = Math.floor(len / 128);
      if (len > 0) b |= 0x80;
      out.push(b);
    } while (len > 0);
    return out;
  }
  function mqttString(s) {
    var b = utf8Bytes(s);
    return [Math.floor(b.length / 256), b.length % 256]
      .concat(Array.prototype.slice.call(b));
  }
  function mqttPacket(typeByte, body) {
    return new Uint8Array([typeByte]
      .concat(mqttRemainingLength(body.length)).concat(body));
  }
  function mqttConnect(clientId, keepAliveSec) {
    var body = mqttString('MQTT').concat([4, 0x02,
      Math.floor(keepAliveSec / 256), keepAliveSec % 256])
      .concat(mqttString(clientId));
    return mqttPacket(0x10, body);
  }
  function mqttSubscribe(packetId, topic) {
    return mqttPacket(0x82, [Math.floor(packetId / 256), packetId % 256]
      .concat(mqttString(topic)).concat([0]));
  }
  function mqttPublish(topic, payload) {
    return mqttPacket(0x30, mqttString(topic)
      .concat(Array.prototype.slice.call(utf8Bytes(payload))));
  }
  function mqttPing() { return new Uint8Array([0xc0, 0x00]); }
  function mqttDisconnect() { return new Uint8Array([0xe0, 0x00]); }
  // Incremental decoder: feed Uint8Array chunks, get whole packets
  // {type, topic?, payload?, returnCode?}. QoS0 assumed for publish;
  // a QoS>0 packet id is skipped if present.
  function createMqttDecoder() {
    var buf = new Uint8Array(0);
    return {
      feed: function (chunk) {
        var merged = new Uint8Array(buf.length + chunk.length);
        merged.set(buf); merged.set(chunk, buf.length);
        buf = merged;
        var packets = [];
        for (;;) {
          if (buf.length < 2) break;
          var len = 0, mult = 1, pos = 1, complete = false;
          while (pos < buf.length && pos <= 4) {
            var b = buf[pos++];
            len += (b & 0x7f) * mult; mult *= 128;
            if (!(b & 0x80)) { complete = true; break; }
          }
          if (!complete || buf.length < pos + len) break;
          var type = buf[0] >> 4, flags = buf[0] & 0x0f;
          var body = buf.slice(pos, pos + len);
          buf = buf.slice(pos + len);
          var pkt = { type: type };
          if (type === 2 && body.length >= 2) pkt.returnCode = body[1];
          if (type === 3 && body.length >= 2) {
            var tlen = body[0] * 256 + body[1];
            pkt.topic = utf8Text(body.slice(2, 2 + tlen));
            var off = 2 + tlen;
            if (((flags >> 1) & 3) > 0) off += 2;
            pkt.payload = utf8Text(body.slice(off));
          }
          packets.push(pkt);
        }
        return packets;
      }
    };
  }
  var presence = { config: PRESENCE, ANON_ID_RE: ANON_ID_RE,
    payload: presencePayload, parsePayload: parsePresencePayload,
    createTracker: createPresenceTracker,
    mqtt: { connect: mqttConnect, subscribe: mqttSubscribe,
      publish: mqttPublish, ping: mqttPing,
      disconnect: mqttDisconnect, createDecoder: createMqttDecoder,
      remainingLength: mqttRemainingLength } };
  var api = { STATES:STATES, STATE_LABELS:STATE_LABELS, liveClient:liveClient,
    lcu:lcu, riotApi:riotApi, presence:presence };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolClient = api;
})(typeof window !== 'undefined' ? window : globalThis);
