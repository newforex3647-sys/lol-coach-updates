'use strict';
/* OP.GG Data Provider (v28).
   Policy basis (checked 2026/12/14): OP.GG Help Center states crawling /
   scraping is in general not prohibited, source must be cited, and
   excessive requests affecting service may be restricted; OP.GG does not
   provide game data to third parties directly.
   https://help.op.gg/hc/en-us/articles/31091405109401-Can-I-use-OP-GG-data
   Therefore: public pages only, no login/access-control bypass, low
   frequency (serialized, min interval), long cache, dedupe, backoff,
   attribution + fetched-at on every result, honest degrade to link. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LolOpgg = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var LANES = ['top', 'jungle', 'middle', 'bottom', 'utility'];
  var SOURCE = 'OP.GG';
  var POLICY_URL =
    'https://help.op.gg/hc/en-us/articles/31091405109401-Can-I-use-OP-GG-data';

  function slugify(name) {
    return String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }
  // v71 augment modes: OP.GG keeps Arena / ARAM-Mayhem under
  // /lol/modes/<mode>/<champion>/build (verified 2026/12/16:
  // modes/arena/masteryi/build, modes/aram-mayhem/singed/augments).
  var MODE_PATHS = { arena: 'arena', mayhem: 'aram-mayhem' };
  function modeUrl(champion, opts) {
    opts = opts || {};
    var slug = slugify(champion), mp = MODE_PATHS[opts.mode];
    if (!slug || !mp) return null;
    var url = 'https://op.gg/lol/modes/' + mp + '/' + slug + '/build';
    var q = [];
    if (opts.region) q.push('region=' + encodeURIComponent(opts.region));
    if (opts.version) q.push('patch=' + encodeURIComponent(opts.version));
    return q.length ? url + '?' + q.join('&') : url;
  }
  function championUrl(champion, opts) {
    opts = opts || {};
    if (MODE_PATHS[opts.mode]) return modeUrl(champion, opts);
    var slug = slugify(champion);
    if (!slug) return null;
    var url = 'https://op.gg/lol/champions/' + slug + '/build';
    var q = [];
    if (opts.lane && LANES.indexOf(opts.lane) >= 0)
      q.push('position=' + encodeURIComponent(opts.lane));
    if (opts.tier) q.push('tier=' + encodeURIComponent(opts.tier));
    if (opts.region) q.push('region=' + encodeURIComponent(opts.region));
    if (opts.mode) q.push('queue_type=' + encodeURIComponent(opts.mode));
    if (opts.version) q.push('version=' + encodeURIComponent(opts.version));
    return q.length ? url + '?' + q.join('&') : url;
  }
  function stripTags(html) {
    return String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ');
  }
  function pctAfter(text, label) {
    var re = new RegExp(label + '[^0-9]{0,40}([0-9]+(?:\\.[0-9]+)?)\\s*%', 'i');
    var m = re.exec(text);
    return m ? Number(m[1]) : null;
  }

  var SPELL_IDS = { SummonerFlash:4, SummonerBarrier:21, SummonerHeal:7,
    SummonerTeleport:12, SummonerDot:14, SummonerExhaust:3,
    SummonerHaste:6, SummonerBoost:1, SummonerSmite:11 };
  function styleOf(perkId){ var p=Number(perkId);
    if(p>=8000&&p<8100)return 8000; if(p>=8100&&p<8200)return 8100;
    if(p>=8200&&p<8300)return 8200; if(p>=8300&&p<8400)return 8300;
    if(p>=8400&&p<8500)return 8400; return null; }
  // Tokenize img tags (kind/id/alt) then strip other tags, so perk/item/
  // spell icons keep identity + the stats printed after them.
  function tokenize(html){
    var s=String(html||'').replace(/<script[\s\S]*?<\/script>/gi,' ')
      .replace(/<style[\s\S]*?<\/style>/gi,' ');
    s=s.replace(/<img[^>]*>/gi,function(tag){
      var src=/src="([^"]+)"/i.exec(tag), alt=/alt="([^"]*)"/i.exec(tag);
      var m=src&&/\/(perk|perkShard|item|spell|champion|aram-augment|augment)\/([A-Za-z0-9_]+)\.png/.exec(src[1]);
      if(!m) return ' ';
      return ' [IMG:'+m[1]+':'+m[2]+':'+(alt?alt[1]:'')+'] ';
    });
    return s.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ')
      .replace(/&amp;/g,'&').replace(/\s+/g,' ');
  }
  function imgStats(text,kind){
    var out=[],re=new RegExp('\\[IMG:'+kind+':([A-Za-z0-9_]+):([^\\]]*)\\]\\s*([0-9.]+)%\\s*([0-9.]+)%\\s*([0-9,]+)','g'),m;
    while((m=re.exec(text))) out.push({id:isNaN(+m[1])?m[1]:+m[1],name:m[2].trim(),
      winRate:+m[3],pickRate:+m[4],games:+m[5].replace(/,/g,'')});
    return out;
  }
  function comboAfter(text,marker){
    var i=text.indexOf(marker); if(i<0) return [];
    var seg=text.slice(i,i+4000),out=[];
    var re=/((?:\[IMG:item:\d+:[^\]]*\]\s*)+)([0-9.]+)%\s*([0-9,]+) games\s*([0-9.]+)%/g,m;
    while((m=re.exec(seg))&&out.length<5){
      var items=[],ir=/\[IMG:item:(\d+):([^\]]*)\]/g,im;
      while((im=ir.exec(m[1]))) items.push({id:+im[1],name:im[2].trim()});
      out.push({items:items,pickRate:+m[2],games:+m[3].replace(/,/g,''),winRate:+m[4]});
    }
    return out;
  }
  // v71 augments: Arena build rows are "[IMG:augment:id:Name] Name
  // 16.96% 8,357 games" (pick rate + games, verified OP.GG Master Yi
  // Arena 2026/12/16); ARAM-Mayhem lists names in recommendation
  // order with no stats (verified Singed page). Stats stay null when
  // the page prints none -- never invented. Order = OP.GG order.
  function parseAugments(text){
    var out=[],seen={};
    var re=/\[IMG:(?:aram-)?augment:([A-Za-z0-9_]+):([^\]]*)\]([^\[]*)/g,m;
    while((m=re.exec(text))&&out.length<12){
      var name=(m[2]||'').trim(); if(!name||seen[name]) continue;
      seen[name]=1;
      var tail=m[3]||'';
      var st=/(\d+(?:\.\d+)?)%\s*([0-9,]+)\s*games(?:\s*(\d+(?:\.\d+)?)%)?/i.exec(tail);
      out.push({id:m[1],name:name,
        pickRate:st?+st[1]:null,
        games:st?+st[2].replace(/,/g,''):null,
        winRate:st&&st[3]!=null?+st[3]:null});
    }
    return out;
  }
  // Named single-item rows (Arena boots / prism items):
  // "[IMG:item:443090:Reaper's Toll] Reaper's Toll 20.04% 8,376 games 63.53%"
  function namedItems(text,marker){
    var i=text.indexOf(marker); if(i<0) return [];
    var seg=text.slice(i,i+2500),out=[],seen={};
    ['Starter items','Boots','Prism items','Core builds'].forEach(function(mk){
      if(mk===marker) return;
      var j=seg.indexOf(mk); if(j>0) seg=seg.slice(0,j);
    });
    var re=/\[IMG:item:(\d+):([^\]]*)\][^\[]*?(\d+(?:\.\d+)?)%\s*([0-9,]+)\s*games\s*(\d+(?:\.\d+)?)%/g,m;
    while((m=re.exec(seg))&&out.length<5){
      if(seen[m[1]]) continue; seen[m[1]]=1;
      out.push({id:+m[1],name:(m[2]||'').trim(),pickRate:+m[3],
        games:+m[4].replace(/,/g,''),winRate:+m[5]});
    }
    return out;
  }
  // v71 in-game choice ranking: Duke types the augment names on
  // screen (comma separated); rank them by OP.GG list position
  // (pick rate breaks ties). Names outside the OP.GG list are
  // labelled unranked, never given invented stats. We cannot read
  // the augment options from the game itself (no official API),
  // so manual entry is the honest path.
  function rankAugmentChoices(augments, choices){
    var list=Array.isArray(augments)?augments:[];
    var names=(Array.isArray(choices)?choices:String(choices||'').split(/[,，、]/))
      .map(function(x){return String(x||'').trim();}).filter(Boolean);
    var ranked=names.map(function(name,idx){
      var q=name.toLowerCase(), hit=null, hitIdx=-1;
      for(var i=0;i<list.length;i++){
        var n=String(list[i].name||'').toLowerCase();
        if(n===q){ hit=list[i]; hitIdx=i; break; }
        if(!hit&&(n.indexOf(q)>=0||q.indexOf(n)>=0)){ hit=list[i]; hitIdx=i; }
      }
      return {input:name,match:hit?hit.name:null,rank:hit?hitIdx+1:null,
        pickRate:hit&&hit.pickRate!=null?hit.pickRate:null,
        games:hit&&hit.games!=null?hit.games:null,
        winRate:hit&&hit.winRate!=null?hit.winRate:null,_idx:idx};
    });
    ranked.sort(function(a,b){
      if(a.rank!=null&&b.rank!=null) return a.rank-b.rank;
      if(a.rank!=null) return -1;
      if(b.rank!=null) return 1;
      return a._idx-b._idx;
    });
    ranked.forEach(function(r){ delete r._idx; });
    return ranked;
  }
  function counterSegment(text,label){
    var i=text.indexOf(label); if(i<0) return '';
    var seg=text.slice(i,i+1500);
    if(label==='Weak against'){ var s2=seg.indexOf('Strong against'); if(s2>0) seg=seg.slice(0,s2); }
    if(label==='Strong against'){ var s3=seg.search(/Synergies|mastery ranking/i); if(s3>0) seg=seg.slice(0,s3); }
    return seg;
  }
  function counters(text,label){
    var seg=counterSegment(text,label),out=[];
    var re=/\[IMG:champion:[A-Za-z0-9_]+:([^\]]+)\]/g,m;
    while((m=re.exec(seg))&&out.length<5) if(out.indexOf(m[1].trim())<0) out.push(m[1].trim());
    return out;
  }
  // v28: counter win rate + games, e.g. "[IMG:champion:Sivir:Sivir] 30.77% 52 Games"
  // (verified on the real OP.GG Jinx page 2026/12/14). Missing numbers stay
  // null; a name without numbers is kept with winRate/games = null.
  function countersDetailed(text,label){
    var seg=counterSegment(text,label),out=[],seen={};
    var re=/\[IMG:champion:([A-Za-z0-9_]+):([^\]]*)\](?:\s*([0-9.]+)%\s*([0-9,]+)\s*[Gg]ames)?/g,m;
    while((m=re.exec(seg))&&out.length<5){
      var name=(m[2]||m[1]).trim(); if(!name||seen[name]) continue; seen[name]=1;
      out.push({id:m[1],name:name,
        winRate:m[3]!=null?+m[3]:null,
        games:m[4]!=null?+m[4].replace(/,/g,''):null});
    }
    return out;
  }
  function synergiesUrl(champion, opts) {
    opts = opts || {};
    var slug = slugify(champion);
    if (!slug) return null;
    var url = 'https://op.gg/lol/champions/' + slug + '/synergies';
    var q = [];
    if (opts.lane && LANES.indexOf(opts.lane) >= 0)
      q.push('position=' + encodeURIComponent(opts.lane));
    if (opts.tier) q.push('tier=' + encodeURIComponent(opts.tier));
    if (opts.region) q.push('region=' + encodeURIComponent(opts.region));
    if (opts.mode) q.push('queue_type=' + encodeURIComponent(opts.mode));
    if (opts.version) q.push('version=' + encodeURIComponent(opts.version));
    return q.length ? url + '?' + q.join('&') : url;
  }
  // v28 synergy rows (verified on real OP.GG Jinx synergies page
  // 2026/12/14): "Synergies with Support ... [IMG:champion:Lulu:] Lulu
  // 15.18% 12,770 49.98%" = pick rate, games, win rate, grouped by lane.
  var SYNERGY_LANES = { Top:'top', Jungle:'jungle', Middle:'middle',
    Bottom:'bottom', Support:'support' };
  function parseSynergiesHtml(html, champion, opts) {
    var tok = tokenize(html);
    var patch = /Patch\s*([0-9]+\.[0-9]+)/i.exec(stripTags(html));
    var synergies = {}, total = 0;
    Object.keys(SYNERGY_LANES).forEach(function (label) {
      var marker = 'Synergies with ' + label;
      var i = tok.indexOf(marker);
      if (i < 0) return;
      var seg = tok.slice(i, i + 2500);
      // Heading repeats ("Synergies with Support Synergies with Support"),
      // so cut at the next *different* lane heading, not any repeat.
      var next = -1;
      Object.keys(SYNERGY_LANES).forEach(function (other) {
        if (other === label) return;
        var j = seg.indexOf('Synergies with ' + other);
        if (j > 0 && (next < 0 || j < next)) next = j;
      });
      if (next > 0) seg = seg.slice(0, next);
      var rows = [], seen = {};
      var re = /\[IMG:champion:([A-Za-z0-9_]+):[^\]]*\]\s*([A-Za-z][A-Za-z .'-]*?)\s*([0-9.]+)%\s*([0-9,]+)\s+([0-9.]+)%/g, m;
      while ((m = re.exec(seg)) && rows.length < 5) {
        var name = m[2].trim();
        if (!name || seen[name] || slugify(name) === slugify(champion)) continue;
        seen[name] = 1;
        rows.push({ id: m[1], name: name, pickRate: +m[3],
          games: +m[4].replace(/,/g, ''), winRate: +m[5] });
      }
      if (rows.length) { synergies[SYNERGY_LANES[label]] = rows; total += rows.length; }
    });
    var ok = total > 0;
    return { ok: ok, champion: slugify(champion),
      lane: (opts && opts.lane) || null,
      patch: patch ? patch[1] : null, synergies: synergies,
      filters: { lane:(opts&&opts.lane)||null, tier:(opts&&opts.tier)||null,
        region:(opts&&opts.region)||null, mode:(opts&&opts.mode)||null,
        version:(opts&&opts.version)||null },
      source: SOURCE, sourceUrl: synergiesUrl(champion, opts),
      policyUrl: POLICY_URL,
      note: ok ? '搭配數據來自 OP.GG 公開頁面' :
        'OP.GG 搭配頁未解析到數據（版面可能變更），請點來源連結查看' };
  }
  /* v28 Meta history: local snapshots of each successful query so patch-
     to-patch changes can be compared later. Pure functions; storage is the
     caller's (UI localStorage). Never claims a trend from thin data. */
  function metaKey(s) {
    return [s.champion, s.lane || '', s.region || '', s.tier || '',
      s.mode || ''].join('|');
  }
  function metaSnapshot(data, fetchedAtIso) {
    if (!data || !data.ok) return null;
    var f = data.filters || {};
    return { champion: data.champion, lane: f.lane || data.lane || null,
      region: f.region || null, tier: f.tier || null, mode: f.mode || null,
      patch: data.patch || null, tierRank: data.tier || null,
      winRate: data.winRate, pickRate: data.pickRate, banRate: data.banRate,
      sampleGames: data.sampleGames || null,
      fetchedAt: fetchedAtIso || data.fetchedAt || null,
      source: SOURCE, sourceUrl: data.sourceUrl || null };
  }
  function mergeMetaHistory(list, snap, cap) {
    var out = Array.isArray(list) ? list.slice() : [];
    if (!snap) return out;
    var day = String(snap.fetchedAt || '').slice(0, 10);
    var dup = out.some(function (s) {
      return metaKey(s) === metaKey(snap) && s.patch === snap.patch &&
        s.winRate === snap.winRate && s.pickRate === snap.pickRate &&
        s.banRate === snap.banRate &&
        String(s.fetchedAt || '').slice(0, 10) === day;
    });
    if (!dup) out.push(snap);
    out.sort(function (a, b) {
      return String(a.fetchedAt).localeCompare(String(b.fetchedAt)); });
    var max = cap || 200;
    return out.length > max ? out.slice(out.length - max) : out;
  }
  function compareMetaHistory(list, key) {
    var rows = (Array.isArray(list) ? list : [])
      .filter(function (s) { return metaKey(s) === key; })
      .sort(function (a, b) {
        return String(a.fetchedAt).localeCompare(String(b.fetchedAt)); });
    var patches = [];
    rows.forEach(function (s) {
      if (s.patch && patches.indexOf(s.patch) < 0) patches.push(s.patch); });
    if (rows.length < 2 || patches.length < 2)
      return { enough: false, entries: rows, patches: patches,
        note: '本地快照不足（需至少兩個不同版本的查詢紀錄），不宣稱趨勢；多查幾次、跨版本後再比較。' };
    var latest = rows[rows.length - 1], prev = null;
    for (var i = rows.length - 2; i >= 0; i--)
      if (rows[i].patch !== latest.patch) { prev = rows[i]; break; }
    function delta(k) {
      return (latest[k] != null && prev[k] != null)
        ? Math.round((latest[k] - prev[k]) * 100) / 100 : null; }
    return { enough: true, entries: rows, patches: patches,
      from: prev, to: latest,
      deltas: { winRate: delta('winRate'), pickRate: delta('pickRate'),
        banRate: delta('banRate') },
      note: '版本 ' + prev.patch + ' → ' + latest.patch +
        ' 的本地快照差值（來源 OP.GG）；僅為兩次查詢差值，非趨勢保證，樣本與篩選條件不同會影響數字。' };
  }
  function buildLoadout(d){
    // Arena / ARAM-Mayhem have no runes (Riot official); never build
    // a rune page for them.
    if(!d||MODE_PATHS[d.mode]||!d.runes||!d.runes.length) return null;
    var byPick=d.runes.slice().sort(function(x,y){return y.pickRate-x.pickRate;});
    var primary=styleOf(byPick[0].id); if(!primary) return null;
    var prim=byPick.filter(function(r){return styleOf(r.id)===primary;}).slice(0,4);
    var sec=byPick.filter(function(r){return styleOf(r.id)&&styleOf(r.id)!==primary;});
    var sub=sec.length?styleOf(sec[0].id):null;
    var subPicks=sec.filter(function(r){return styleOf(r.id)===sub;}).slice(0,2);
    var shards=(d.shards||[]).slice().sort(function(x,y){return y.pickRate-x.pickRate;}).slice(0,3);
    if(prim.length<4||subPicks.length<2||shards.length<3) return null;
    var spells=(d.spells&&d.spells[0]&&d.spells[0].spellIds)||[];
    return { name:'OP.GG '+d.champion, primaryStyleId:primary, subStyleId:sub,
      selectedPerkIds:prim.concat(subPicks,shards).map(function(r){return r.id;}),
      spell1Id:spells[0]||null, spell2Id:spells[1]||null,
      source:SOURCE, sourceUrl:d.sourceUrl };
  }
  // Parse only clearly-labelled stats; missing fields stay null (never invented).
  function parseChampionHtml(html, champion, opts) {
    var text = stripTags(html);
    var tier = /\b(OP|[1-5])\s*Tier\b/i.exec(text) ||
               /\bTier\s*(OP|[1-5])\b/i.exec(text);
    var patch = /Patch\s*([0-9]+\.[0-9]+)/i.exec(text);
    var win = pctAfter(text, 'Win rate');
    var pick = pctAfter(text, 'Pick rate');
    var ban = pctAfter(text, 'Ban rate');
    var tok = tokenize(html);
    var runes = imgStats(tok,'perk'), shards = imgStats(tok,'perkShard');
    var spellM = /\[IMG:spell:(Summoner\w+):[^\]]*\]\s*\[IMG:spell:(Summoner\w+):[^\]]*\]\s*([0-9.]+)%\s*([0-9,]+) games\s*([0-9.]+)%/.exec(tok);
    var spells = spellM ? [{ spellIds:[SPELL_IDS[spellM[1]]||null,SPELL_IDS[spellM[2]]||null],
      spellNames:[spellM[1],spellM[2]], pickRate:+spellM[3],
      games:+spellM[4].replace(/,/g,''), winRate:+spellM[5] }] : [];
    var skillM = /Skill\s*[Oo]rder[\s\S]{0,600}?((?:[QWER]\s+){10,}[QWER])\s*([0-9.]+)%\s*([0-9,]+) [Gg]ames\s*([0-9.]+)%/.exec(tok);
    var skillOrder = skillM ? { order:skillM[1].replace(/\s+/g,' ').trim(),
      pickRate:+skillM[2], games:+skillM[3].replace(/,/g,''), winRate:+skillM[4] } : null;
    var gamesAll = [], gm, gre = /([0-9,]+) games/g;
    while((gm=gre.exec(tok))) gamesAll.push(+gm[1].replace(/,/g,''));
    var sampleGames = gamesAll.length ? Math.max.apply(null,gamesAll) : null;
    var mode = (opts && MODE_PATHS[opts.mode]) ? opts.mode : null;
    var augments = parseAugments(tok);
    var avgPlace = /Avg\.\s*place\s*([0-9]+(?:\.[0-9]+)?)/i.exec(text);
    var firstPlace = pctAfter(text, '1st place');
    var ok = win != null || pick != null || ban != null || !!tier ||
      augments.length > 0;
    return {
      ok: ok, champion: slugify(champion), mode: mode,
      augments: augments,
      prismItems: namedItems(tok, 'Prism items'),
      bootsList: namedItems(tok, 'Boots'),
      avgPlace: avgPlace ? +avgPlace[1] : null,
      firstPlaceRate: firstPlace,
      lane: (opts && opts.lane) || null,
      tier: tier ? String(tier[1]).toUpperCase() : null,
      patch: patch ? patch[1] : null,
      winRate: win, pickRate: pick, banRate: ban,
      filters: { lane:(opts&&opts.lane)||null, tier:(opts&&opts.tier)||null,
        region:(opts&&opts.region)||null, mode:(opts&&opts.mode)||null,
        version:(opts&&opts.version)||null },
      sampleGames: sampleGames, runes: runes, shards: shards,
      spells: spells, skillOrder: skillOrder,
      starterItems: comboAfter(tok,'Starter items'),
      boots: comboAfter(tok,'Boots'),
      coreBuilds: comboAfter(tok,'Core builds'),
      weakAgainst: counters(tok,'Weak against'),
      strongAgainst: counters(tok,'Strong against'),
      weakAgainstDetail: countersDetailed(tok,'Weak against'),
      strongAgainstDetail: countersDetailed(tok,'Strong against'),
      source: SOURCE, sourceUrl: championUrl(champion, opts),
      policyUrl: POLICY_URL,
      note: ok ? '數據來自 OP.GG 公開頁面' :
        'OP.GG 頁面未解析到統計（版面可能變更），請點來源連結查看'
    };
  }

  /* Provider: injectable fetchText(url)->Promise<{status,text}>,
     now(), sleep(ms) for tests. Serialized queue + min interval +
     TTL cache + in-flight dedupe + exponential backoff on 429/5xx +
     stale-cache fallback. No retries on 4xx (except 429). */
  function createProvider(deps) {
    deps = deps || {};
    var fetchText = deps.fetchText;
    var now = deps.now || function () { return Date.now(); };
    var sleep = deps.sleep || function (ms) {
      return new Promise(function (r) { setTimeout(r, ms); }); };
    var ttlMs = deps.ttlMs || 6 * 3600 * 1000;
    var minIntervalMs = deps.minIntervalMs != null ? deps.minIntervalMs : 2000;
    var maxRetries = deps.maxRetries != null ? deps.maxRetries : 2;
    var cache = new Map(), inflight = new Map();
    var chain = Promise.resolve(), lastFetchAt = 0;

    function enqueue(fn) {
      var run = chain.then(fn, fn);
      chain = run.then(function () {}, function () {});
      return run;
    }
    function fetchWithBackoff(url) {
      var attempt = 0;
      function once() {
        var wait = Math.max(0, lastFetchAt + minIntervalMs - now());
        return sleep(wait).then(function () {
          lastFetchAt = now();
          return fetchText(url);
        }).then(function (r) {
          if (r.status === 200) return r.text;
          var retryable = r.status === 429 || r.status >= 500;
          if (retryable && attempt < maxRetries) {
            attempt++;
            return sleep(1000 * Math.pow(2, attempt)).then(once);
          }
          var e = new Error('OP.GG HTTP ' + r.status);
          e.status = r.status; throw e;
        });
      }
      return once();
    }
    function getParsed(url, parse) {
      if (!url) return Promise.resolve({ ok: false, degraded: true,
        error: '英雄名稱必填', source: SOURCE, sourceUrl: null });
      var hit = cache.get(url);
      if (hit && now() - hit.fetchedAt < ttlMs)
        return Promise.resolve(Object.assign({}, hit.data,
          { cached: true, fetchedAt: new Date(hit.fetchedAt).toISOString() }));
      if (inflight.has(url)) return inflight.get(url);
      var p = enqueue(function () { return fetchWithBackoff(url); })
        .then(function (html) {
          var data = parse(html);
          var at = now();
          if (data.ok) cache.set(url, { data: data, fetchedAt: at });
          return Object.assign({}, data,
            { cached: false, fetchedAt: new Date(at).toISOString() });
        })
        .catch(function (e) {
          var stale = cache.get(url);
          if (stale) return Object.assign({}, stale.data, { cached: true,
            stale: true, fetchedAt: new Date(stale.fetchedAt).toISOString(),
            note: 'OP.GG 暫時無法取得（' + e.message + '），顯示快取數據，來自 OP.GG' });
          return { ok: false, degraded: true, error: e.message,
            source: SOURCE, sourceUrl: url, policyUrl: POLICY_URL,
            fetchedAt: new Date(now()).toISOString(),
            note: '抓不到 OP.GG 數據，請點來源連結查看（不編造統計）' };
        })
        .then(function (r) { inflight.delete(url); return r; });
      inflight.set(url, p);
      return p;
    }
    return {
      getChampion: function (champion, opts) {
        opts = opts || {};
        return getParsed(championUrl(champion, opts), function (html) {
          return parseChampionHtml(html, champion, opts); });
      },
      getSynergies: function (champion, opts) {
        opts = opts || {};
        return getParsed(synergiesUrl(champion, opts), function (html) {
          return parseSynergiesHtml(html, champion, opts); });
      },
      clearCache: function () { cache.clear(); },
      cacheSize: function () { return cache.size; } };
  }

  return { LANES: LANES, SOURCE: SOURCE, POLICY_URL: POLICY_URL,
    slugify: slugify, championUrl: championUrl, synergiesUrl: synergiesUrl,
    parseChampionHtml: parseChampionHtml,
    parseSynergiesHtml: parseSynergiesHtml,
    metaKey: metaKey, metaSnapshot: metaSnapshot,
    mergeMetaHistory: mergeMetaHistory,
    compareMetaHistory: compareMetaHistory,
    createProvider: createProvider, modeUrl: modeUrl,
    parseAugments: parseAugments,
    rankAugmentChoices: rankAugmentChoices,
    buildLoadout: buildLoadout, styleOf: styleOf };
});
