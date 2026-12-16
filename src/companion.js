// Companion coach: live commentary from official Live Client Data.
// Scope: own performance, visible objectives, encouragement, post-event recap.
// No enemy hidden info, no enemy cooldowns, no automated play.
(function (global) {
  'use strict';
  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    return Math.floor(sec / 60) + ' 分 ' + (sec % 60) + ' 秒';
  }
  function snapshot(live) {
    if (!live || !live.gameData) return null;
    var me = live.activePlayer || {}, scores = me.scores || {};
    return { gameTime: live.gameData.gameTime || 0,
      champion: me.championName || '', level: me.level || 0,
      k: scores.kills || 0, d: scores.deaths || 0, a: scores.assists || 0,
      cs: scores.creepScore || 0, gold: Math.floor(me.currentGold || 0),
      events: (live.events && live.events.Events) || [] };
  }
  function commentary(prev, cur) {
    if (!cur) return [];
    var out = [];
    if (prev) {
      if (cur.k > prev.k) out.push('漂亮，拿到擊殺。目前 ' + cur.k + '/' + cur.d + '/' + cur.a + '，保持節奏，別貪。');
      if (cur.d > prev.d) out.push('這波陣亡了。先想一下剛才站位或視野哪裡出問題，復活後先收線補經濟。');
      if (cur.a > prev.a && cur.k === prev.k) out.push('助攻到手，團隊配合不錯。');
    }
    var mins = cur.gameTime / 60;
    // CS pace broadcast removed: data unreliable, user asked to drop it.
    if (cur.gold >= 1300) out.push('身上有 ' + cur.gold + ' 金，找安全時機回城更新裝備。');
    return out;
  }
  function answerLive(question, live) {
    var s = snapshot(live);
    if (!s) return '目前讀不到遊戲即時資料，確認你在遊戲中且助手開著。';
    var q = String(question || '');
    if (/兵線/.test(q)) return waveAdvice(s.gameTime, s.position);
    if (/補兵|cs/i.test(q)) {
      var per = s.gameTime ? s.cs / (s.gameTime / 60) : 0;
      return '你現在補兵 ' + s.cs + '，每分鐘 ' + per.toFixed(1) + '。' +
        (per >= 7 ? '節奏很好。' : '低於 7 的目標，先把兵線處理好再遊走。');
    }
    if (/戰績|kda|表現/i.test(q)) {
      return '目前 ' + s.k + '/' + s.d + '/' + s.a + '，等級 ' + s.level +
        '，遊戲時間 ' + fmtTime(s.gameTime) + '。';
    }
    if (/錢|裝備|回城/i.test(q)) {
      return '你身上有 ' + s.gold + ' 金。' +
        (s.gold >= 1300 ? '夠買關鍵組件，推完這波線就回城。' : '再收一到兩波線再回城比較划算。');
    }
    return '我在聽。你可以問我補兵、戰績或要不要回城，我會依目前遊戲資料回答。';
  }
  function champSelectSummary(session, champByKey) {
    if (!session) return null;
    function name(id) {
      var c = champByKey && champByKey[String(id)];
      return id ? (c ? c.name : '英雄 ' + id) : '未選';
    }
    var myTeam = (session.myTeam || []).map(function (p) {
      return { cellId: p.cellId, championId: p.championId,
        puuid: p.puuid || '', summonerId: p.summonerId || 0,
        championName: name(p.championId), position: p.assignedPosition || '',
        isMe: p.cellId === session.localPlayerCellId };
    });
    var bans = session.bans || {};
    return { phase: session.timer && session.timer.phase,
      timeLeft: session.timer && Math.round((session.timer.adjustedTimeLeftInPhase || 0) / 1000),
      myTeam: myTeam,
      theirTeam: (session.theirTeam || []).map(function (p) {
        return { cellId: p.cellId, championId: p.championId,
          championName: name(p.championId), position: p.assignedPosition || '' };
      }),
      myBans: (bans.myTeamBans || []).map(name),
      theirBans: (bans.theirTeamBans || []).map(name) };
  }
  // User commands always win: the companion obeys immediately.
  function parseCommand(text) {
    var q = String(text || '');
    if (/安靜|閉嘴|不要講|別講了|停止播報/.test(q)) return { action:'mute', reply:'好，我安靜。你問我我才回答。' };
    if (/只回答|不要主動/.test(q)) return { action:'answer-only', reply:'好，我只回答你的問題，不主動講。' };
    if (/講詳細|講完整|正常講/.test(q)) return { action:'detailed', reply:'好，恢復完整播報。' };
    if (/繼續講|恢復播報|可以講了/.test(q)) return { action:'unmute', reply:'好，恢復播報。' };
    if (/講重點|簡短|短一點/.test(q)) return { action:'brief', reply:'好，之後只講重點。' };
    return null;
  }
  // Single voice state shared by every broadcast path (companion +
  // objective reminders), so a command changes ALL output, not one module.
  function applyCommand(state, action) {
    var next = { muted: !!(state && state.muted), brief: !!(state && state.brief) };
    if (action === 'mute' || action === 'answer-only') next.muted = true;
    if (action === 'unmute') next.muted = false;
    if (action === 'brief') { next.brief = true; next.muted = false; }
    if (action === 'detailed') { next.brief = false; next.muted = false; }
    return next;
  }
  // Returns the text to actually speak for an automatic broadcast,
  // or null when the user has muted automatic broadcasts.
  function formatBroadcast(text, state) {
    if (state && state.muted) return null;
    return (state && state.brief) ? shorten(text) : String(text || '');
  }
  // Brief mode must actually change output, not just acknowledge.
  function shorten(text) {
    var t = String(text || '');
    t = t.replace(/，保持節奏，別貪。?/g, '。')
         .replace(/。先想一下剛才站位或視野哪裡出問題，復活後先收線補經濟。?/g, '，先收線。')
         .replace(/，準備視野與站位。?/g, '。')
         .replace(/，優先回線收兵。?/g, '。')
         .replace(/，找安全時機回城更新裝備。?/g, '，可回城。');
    var first = t.split('。')[0];
    var cut = first.lastIndexOf('，');
    if (cut >= 8) first = first.slice(0, cut);
    return first.length >= 4 ? first + '。' : t;
  }
  // Champ-select recommendation from visible team picks only.
  // No fabricated win rates: reasons are composition-based.
  function champSelectAdvice(summary, champions) {
    if (!summary || !summary.myTeam) return [];
    var picked = summary.myTeam.filter(function(p){ return p.championId; });
    var me = summary.myTeam.find(function(p){ return p.isMe; });
    var out = [];
    var byId = {};
    (champions || []).forEach(function(ch){ byId[String(ch.key)] = ch; });
    var tags = {};
    picked.forEach(function(p){
      var ch = byId[String(p.championId)];
      if (ch) ch.tags.forEach(function(t){ tags[t] = (tags[t]||0)+1; });
    });
    if (picked.length && !tags.Tank && !tags.Fighter) {
      out.push('隊伍目前缺前排，建議補坦克或鬥士，團戰才站得住。');
    }
    if (picked.length && !tags.Mage) {
      out.push('隊伍目前缺魔法傷害，建議補法師，避免全物理被護甲克制。');
    }
    if (picked.length && !tags.Marksman) {
      out.push('隊伍目前缺射手，後期持續輸出會不足。');
    }
    if (me && !me.championId && me.position) {
      out.push('你的位置是 ' + ({top:'上路',jungle:'打野',middle:'中路',bottom:'下路',utility:'輔助'}[me.position]||me.position) + '，先看隊伍缺什麼再決定英雄。');
    }
    if (summary.myBans && summary.myBans.length) {
      out.push('我方已 Ban：' + summary.myBans.join('、') + '。');
    }
    var pickedNames = picked.map(function(p){ return p.championName; }).filter(Boolean);
    if (pickedNames.length) out.unshift('我方已選：' + pickedNames.join('、') + '。');
    var enemyNames = (summary.theirTeam||[]).filter(function(p){return p.championId;})
      .map(function(p){ return p.championName; });
    if (enemyNames.length) out.push('敵方已選：' + enemyNames.join('、') + '，注意對位克制。');
    if (me && me.championId) out.push('你已選 ' + me.championName + '，下方有推薦符文可一鍵套用。');
    if (!out.length) out.push('陣容目前沒有明顯缺口，選你最熟練的英雄。');
    return out;
  }
  function teamsFromLive(live) {
    var players = (live && live.allPlayers) || [];
    function map(p) {
      var s = p.scores || {};
      return { name: p.riotIdGameName || p.summonerName || '',
        tag: p.riotIdTagLine || '',
        champion: p.championName || '', level: p.level || 0, position: (p.position||'').toLowerCase(),
        k: s.kills || 0, d: s.deaths || 0, a: s.assists || 0,
        cs: s.creepScore || 0, dead: !!p.isDead,
        respawn: Math.round(p.respawnTimer || 0),
        items: (p.items || []).map(function(i){ return i.displayName; }),
        itemValue: (p.items || []).reduce(function(s,i){ return s + (i.price || 0); }, 0) };
    }
    return { order: players.filter(function(p){return p.team==='ORDER';}).map(map),
             chaos: players.filter(function(p){return p.team==='CHAOS';}).map(map) };
  }
  // Attach LCU gameflow identities (puuid/summonerId) to Live Client players.
  // Name match first; same-team champion match only when it is unambiguous,
  // so one player's rank/history is never pasted onto another player's card.
  function attachGameIdentities(teams, gamePlayers, champByKey) {
    if (!teams || !gamePlayers) return teams;
    var norm = function (s) {
      return String(s || '').toLowerCase().replace(/[\s#]/g, '');
    };
    var sides = [
      { live: teams.order || [], session: gamePlayers.teamOne || [] },
      { live: teams.chaos || [], session: gamePlayers.teamTwo || [] }
    ];
    // teamOne/teamTwo may not line up with ORDER/CHAOS in every mode; if the
    // name evidence clearly says they are swapped, swap them.
    function nameHits(live, session) {
      var names = {};
      session.forEach(function (s) {
        [s.summonerName, s.summonerInternalName, s.gameName].forEach(function (n) {
          if (n) names[norm(n)] = true;
        });
      });
      return live.filter(function (p) { return names[norm(p.name)]; }).length;
    }
    if (nameHits(sides[0].live, sides[1].session) + nameHits(sides[1].live, sides[0].session) >
        nameHits(sides[0].live, sides[0].session) + nameHits(sides[1].live, sides[1].session)) {
      var tmp = sides[0].session; sides[0].session = sides[1].session; sides[1].session = tmp;
    }
    sides.forEach(function (side) {
      var used = {};
      function assign(p, s) {
        if (!s) return;
        if (s.puuid) p.puuid = s.puuid;
        if (s.summonerId) p.summonerId = s.summonerId;
        used[s.puuid || s.summonerId || norm(s.summonerName)] = true;
      }
      side.live.forEach(function (p) {
        var hit = side.session.find(function (s) {
          return [s.summonerName, s.summonerInternalName, s.gameName]
            .some(function (n) { return n && norm(n) === norm(p.name); });
        });
        assign(p, hit);
      });
      side.live.forEach(function (p) {
        if (p.puuid || p.summonerId || !champByKey) return;
        var hits = side.session.filter(function (s) {
          var champ = champByKey[String(s.championId)];
          return champ && champ.name === p.champion &&
            !used[s.puuid || s.summonerId || norm(s.summonerName)];
        });
        if (hits.length === 1) assign(p, hits[0]);
      });
    });
    return teams;
  }
  function waveAdvice(gameTime, position) {
    var mins = gameTime / 60;
    if (mins < 14) return '對線期：兵線控在塔前安全區，推線前先插眼；要回城就先把整波推進塔再走。';
    if (mins < 25) return '中期：先推完你那條線再靠團，邊線推過河道就回中路；小龍前 1 分鐘把下路兵線推出去。';
    return '後期：不要單人深推，兵線推過河道就跟隊伍走；巴龍前先處理上路兵線。';
  }
  var SPELL_CD = { '閃現':300, '傳送':360, '治療':240, '屏障':180,
    '淨化':210, '點燃':180, '虛弱':210, '疾跑':210, '重擊':90 };
  function parseSpellUse(text, now) {
    var q = String(text || '');
    var who = /對面|敵方|對位/.test(q) ? 'enemy' : 'me';
    var lane = /上路|上單/.test(q) ? '上路' : /中路|中單/.test(q) ? '中路'
      : /下路|AD|射手/i.test(q) ? '下路' : /輔助|SUP/i.test(q) ? '輔助'
      : /打野|JG/i.test(q) ? '打野' : '';
    for (var name in SPELL_CD) {
      if (q.indexOf(name) >= 0 && /用|交|沒|好/.test(q)) {
        return { who: who, lane: lane, spell: name,
          readyAt: now + SPELL_CD[name] * 1000, cd: SPELL_CD[name] };
      }
    }
    return null;
  }
  // Jungle last-seen tracker: user marks where enemy jungler showed;
  // we estimate travel windows. No minimap reading (policy + reliability).
  var TRAVEL = { '上路':{'中路':25,'下路':45}, '中路':{'上路':25,'下路':25},
    '下路':{'中路':25,'上路':45}, '上半野區':{'下路':40,'中路':20},
    '下半野區':{'上路':40,'中路':20} };
  function jungleWarnings(mark, now, myLane) {
    if (!mark) return [];
    var elapsed = (now - mark.at) / 1000;
    var travel = (TRAVEL[mark.lane] || {})[myLane];
    var out = [];
    if (travel && elapsed >= travel - 10 && elapsed < travel + 20) {
      out.push('敵方打野 ' + Math.round(elapsed) + ' 秒前在' + mark.lane +
        '消失，依步行時間估算，現在可能已到' + myLane + '附近，注意河道視野。');
    }
    // No stale unknown warning: mark expires at 60s in UI.
    return out;
  }
  function earlyGankWindow(gameTime) {
    var m = gameTime / 60;
    if (m >= 2.8 && m < 4.2) return '第一波打野抓人時間到了（約 3 分鐘刷完雙 buff），下路注意河道。';
    if (m >= 5.5 && m < 6.5) return '打野第二輪野怪時間，留意他可能靠下路拿小龍。';
    return null;
  }
  // Generic starter presets by champion tag. NOT win-rate data:
  // we have no global stats backend; user edits afterwards freely.
  var PRESETS = {
    Marksman: { name:'教練預設-射手', primaryStyleId:8000, subStyleId:8200,
      selectedPerkIds:[8008,9111,9104,8014,8226,8210,5005,5008,5001],
      spell1Id:4, spell2Id:7 },
    Mage: { name:'教練預設-法師', primaryStyleId:8200, subStyleId:8300,
      selectedPerkIds:[8214,8226,8210,8237,8304,8347,5008,5008,5001],
      spell1Id:4, spell2Id:14 },
    Tank: { name:'教練預設-坦克', primaryStyleId:8400, subStyleId:8300,
      selectedPerkIds:[8437,8446,8429,8451,8304,8347,5005,5002,5001],
      spell1Id:4, spell2Id:12 },
    Fighter: { name:'教練預設-鬥士', primaryStyleId:8000, subStyleId:8400,
      selectedPerkIds:[8005,9111,9104,8014,8444,8451,5005,5008,5001],
      spell1Id:4, spell2Id:12 },
    Assassin: { name:'教練預設-刺客', primaryStyleId:8100, subStyleId:8200,
      selectedPerkIds:[8112,8126,8138,8135,8226,8210,5008,5008,5001],
      spell1Id:4, spell2Id:14 },
    Support: { name:'教練預設-輔助', primaryStyleId:8300, subStyleId:8400,
      selectedPerkIds:[8351,8306,8313,8347,8444,8451,5008,5002,5001],
      spell1Id:4, spell2Id:3 }
  };
  function presetFor(champion) {
    if (!champion) return null;
    var order = ['Marksman','Mage','Assassin','Tank','Fighter','Support'];
    for (var i = 0; i < order.length; i++) {
      if (champion.tags.indexOf(order[i]) >= 0) return PRESETS[order[i]];
    }
    return PRESETS.Fighter;
  }
  var GUIDES = {
    Marksman:{skill:'主 Q 副 W（依英雄調整），R 有就點',start:'多蘭劍＋紅藥水',
      core:'無盡之刃 → 幻影之舞 → 嗜血者',tip:'站位在隊友後方，先打最近的敵人，閃現留給刺客進場。'},
    Mage:{skill:'主 Q 副 E，R 有就點',start:'多蘭戒＋紅藥水',
      core:'盧登回聲 → 影焰 → 滅世者死亡之帽',tip:'技能留給控場與清兵，團戰前先消耗。'},
    Tank:{skill:'主 Q 副 W，R 有就點',start:'多蘭盾＋紅藥水',
      core:'日炎聖盾 → 荊棘之甲 → 振奮盔甲',tip:'你先進場吸收傷害，保護後排比追殘血重要。'},
    Fighter:{skill:'主 Q 副 E，R 有就點',start:'多蘭劍＋紅藥水',
      core:'三相之力 → 破敗王者之劍 → 死者之板',tip:'邊線帶壓，團戰切後排或保護我方射手。'},
    Assassin:{skill:'主 Q 副 E，R 有就點',start:'多蘭劍＋紅藥水',
      core:'德拉克薩暮刃 → 妖夢鬼刀 → 賽瑞爾達的怨恨',tip:'等敵方控場交完再進場，目標是對方射手與法師。'},
    Support:{skill:'主 Q 副 E，R 有就點',start:'世界地圖集＋紅藥水',
      core:'鋼鐵烈陽之匣 → 米凱的祝福 → 救贖',tip:'視野優先，小龍前 1 分鐘先插眼，保護射手站位。'}
  };
  function guideFor(champion){
    if(!champion) return null;
    var order=['Marksman','Mage','Assassin','Tank','Fighter','Support'];
    for(var i=0;i<order.length;i++){
      if(champion.tags.indexOf(order[i])>=0) return GUIDES[order[i]];
    }
    return GUIDES.Fighter;
  }
  function matchupAdvice(me, enemy) {
    if (!me || !enemy) return [];
    var out = [];
    var myRange = me.stats && me.stats.attackrange || 0;
    var enRange = enemy.stats && enemy.stats.attackrange || 0;
    if (enRange > myRange + 50) out.push(enemy.name + ' 射程比你長，補兵時注意站位，不要為了補一隻兵吃整套技能。');
    if (myRange > enRange + 50) out.push('你的射程佔優，可以站在兵線側邊消耗他補兵。');
    if (enemy.tags.indexOf('Assassin') >= 0) out.push(enemy.name + ' 是刺客，6 等後注意他的進場，閃現留著躲關鍵技能。');
    if (enemy.tags.indexOf('Mage') >= 0) out.push(enemy.name + ' 是法師，早期可考慮魔抗鞋或魔抗小件。');
    if (enemy.tags.indexOf('Tank') >= 0) out.push(enemy.name + ' 是坦克，對線以補兵發育為主，不用硬拼。');
    if (!out.length) out.push('對線以補兵與視野為主，等打野來再打。');
    return out;
  }
  // Curated lane picks (editorial, not win-rate data).
  var LANE_PICKS = {
    top:['達瑞斯','菲歐拉','賈克斯'], jungle:['李星','菲艾','卡力斯'],
    middle:['阿璃','犽宿','奧莉安娜'], bottom:['吉茵珂絲','凱莎','伊澤瑞爾'],
    utility:['瑟雷西','露璐','納帝魯斯'] };
  function lanePicks(position){ return LANE_PICKS[position] || LANE_PICKS.bottom; }
  // v63 strong-pick candidates per lane (editorial candidate pool only;
  // Tier / win rate shown in UI come from real OP.GG data, never invented).
  var STRONG_CANDIDATES = {
    top:['達瑞斯','菲歐拉','賈克斯','藍寶'],
    jungle:['李星','菲艾','卡力斯','夜曲'],
    middle:['阿璃','犽宿','奧莉安娜','雷茲'],
    bottom:['吉茵珂絲','凱莎','伊澤瑞爾','汎'],
    utility:['瑟雷西','露璐','納帝魯斯','妮可'] };
  function strongCandidates(position){
    return (STRONG_CANDIDATES[position] || STRONG_CANDIDATES.bottom).slice(); }
  // Rank candidates by OP.GG tier (OP best) then win rate then pick rate.
  // candidates: [{name,id}]; dataById: id -> OP.GG record or null/undefined
  // (undefined = still loading, null/false = unavailable). Excluded names
  // (banned / already picked) are dropped. Missing data stays null.
  function rankStrongPicks(candidates, dataById, excludedNames){
    var excluded = excludedNames || [];
    function tierRank(t){
      if(t==='OP') return 0;
      var n=Number(t); return (n>=1&&n<=5)?n:9; }
    var rows=(candidates||[]).filter(function(c){
      return c && excluded.indexOf(c.name)<0; }).map(function(c,i){
      var d=dataById?dataById[c.id]:undefined;
      var ok=!!(d&&d.ok);
      return { name:c.name, id:c.id, order:i,
        tier:ok?(d.tier||null):null,
        winRate:ok&&d.winRate!=null?d.winRate:null,
        pickRate:ok&&d.pickRate!=null?d.pickRate:null,
        patch:ok?(d.patch||null):null,
        fetchedAt:ok?(d.fetchedAt||null):null,
        loading:d===undefined, hasData:ok }; });
    rows.sort(function(a,b){
      var t=tierRank(a.tier)-tierRank(b.tier); if(t) return t;
      var aw=a.winRate==null?-1:a.winRate, bw=b.winRate==null?-1:b.winRate;
      if(bw!==aw) return bw-aw;
      var ap=a.pickRate==null?-1:a.pickRate, bp=b.pickRate==null?-1:b.pickRate;
      if(bp!==ap) return bp-ap;
      return a.order-b.order; });
    return rows;
  }
  // Heuristic lane inference for enemy picks (role tags), labeled estimate.
  var ADC_NAMES = ['史毛德','吉茵珂絲','凱莎','伊澤瑞爾','艾希','好運姐','燼','路西恩','崔絲塔娜','汎','克黎思妲','亞菲利歐','法洛士','希格斯','寇格魔','圖奇','剎雅','澤麗','達瑞文','尼菈','史麥拉','凱特琳','希維爾','寇奇','尤娜拉'];
  // Common lane by champion (heuristic, labelled 推測 in UI).
  // Marksmen default bottom (凱莎 etc.); flex picks may differ in game.
  var LANE_NAMES = {
    top:['達瑞斯','菲歐拉','賈克斯','蓋倫','剛普朗克','卡蜜兒','鱷魚','雷尼克頓','鄂爾','茂凱','賽恩','慎','吶兒','克雷德','伊瑞莉雅','阿卡莉','汎','提摩','約瑞科','沃里貝爾','烏爾加特','潘森','奎恩','傑西','藍寶','凱能','妮可','阿克尚','汎','蒙多醫生','辛吉德','弗拉迪米爾','雷茲','凱爾','犽宿','犽凝','賽特'],
    jungle:['李星','菲艾','卡力斯','史瓦妮','夜曲','卡爾瑟斯','嘉文四世','趙信','悟空','黛安娜','伊芙琳','葛雷夫','赫克林','奈德麗','雷葛爾','札克','阿姆姆','努努和威朗普','弗力貝爾','貝爾薇絲','莉莉亞','凱隱','雷珂煞','史加納','艾克','泰隆','菲德提克','茂凱','拉姆斯','薩科','維爾戈','布萊爾','克黎思妲'],
    middle:['阿璃','犽宿','奧莉安娜','星朵拉','逆命','阿祈爾','維克特','勒布朗','劫','卡特蓮娜','菲斯','伊瑞莉雅','阿卡莉','賽勒斯','犽凝','薇可絲','奧莉安娜','安妮','麗珊卓','塔莉雅','庫奇','路西恩','崔絲塔娜','汎','凱莎','伊澤瑞爾','希格斯','威寇茲','齊勒斯','梅爾','歐羅拉','漢默丁格'],
    utility:['瑟雷西','露璐','納帝魯斯','拉克絲','悠咪','索拉卡','珍娜','娜米','布朗姆','雷歐娜','亞歷斯塔','魔甘娜','卡瑪','巴德','派克','銳空','瑟菈紛','米里歐','瑞娜妲','賽娜','艾希','希格斯','翱銳龍獸','塔里克','布里茨','史瓦妮','波比','尼可'] };
  function inferEnemyLane(name, myPosition){
    if (name==='悠咪') return 'utility'; // 悠咪基本上就是輔助
    if (ADC_NAMES.indexOf(name) >= 0) return 'bottom'; // 射手預設下路
    var lanes=['top','jungle','middle','utility'];
    for (var i=0;i<lanes.length;i++)
      if (LANE_NAMES[lanes[i]].indexOf(name) >= 0) return lanes[i];
    return null;
  }
  // Assign each enemy a lane: official position first, then heuristic,
  // marksmen claim bottom first; leftovers fill empty lanes in order.
  function assignEnemyLanes(theirTeam){
    var LANES=['top','jungle','middle','bottom','utility'];
    var team=(theirTeam||[]).map(function(p){
      return Object.assign({},p,{inferredPosition:p.position||inferEnemyLane(p.championName)});});
    var used={}, out=[];
    // Pass 1: official positions. Pass 2: bottom (ADC). Pass 3: other inferred.
    [function(p){return !!p.position;},
     function(p){return p.inferredPosition==='bottom';},
     function(p){return !!p.inferredPosition;}].forEach(function(match){
      team.forEach(function(p){
        if (out.indexOf(p)>=0||!p.championId||!match(p)) return;
        var lane=p.position||p.inferredPosition;
        if (lane&&!used[lane]){ used[lane]=1; p.position=lane; out.push(p); }
      });
    });
    team.forEach(function(p){
      if (out.indexOf(p)>=0) return;
      var lane=LANES.find(function(l){return !used[l];});
      if (lane&&p.championId){ used[lane]=1; p.position=lane; }
      out.push(p);
    });
    return out;
  }
  // Champ-select lane win% (v55): OP.GG direct counter data first.
  // counterData is the ENEMY champion's OP.GG page: its weak/strong
  // lists carry the enemy's lane win rate vs each listed champion, so
  // my win% = 100 - that number. No direct sample -> blend the stat
  // estimate with the enemy's OP.GG overall win rate (labelled mixed);
  // no OP.GG at all -> labelled estimate only. Never fake OP.GG.
  function champSelectLaneWin(mc, tc, counterData){
    function clamp(v,lo,hi){ return Math.max(lo,Math.min(hi,v)); }
    function norm(v){ return String(v||'').toLowerCase().replace(/[^a-z0-9]/g,''); }
    var estimate=null;
    if(mc&&tc&&mc.stats&&tc.stats&&mc.info&&tc.info)
      estimate=clamp(Math.round(50+((mc.stats.attackrange||0)-(tc.stats.attackrange||0))/40
        +((mc.info.attack+mc.info.defense+mc.info.magic)
          -(tc.info.attack+tc.info.defense+tc.info.magic))*0.7
        +((mc.stats.hp||0)-(tc.stats.hp||0))/120),35,65);
    var d=counterData===undefined?null:counterData;
    if(mc&&d){
      var all=(d.weakAgainstDetail||[]).concat(d.strongAgainstDetail||[]);
      var hit=all.find(function(x){ return x.winRate!=null &&
        (norm(x.id)===norm(mc.id)||norm(x.name)===norm(mc.id)||norm(x.name)===norm(mc.name)); });
      if(hit) return { win:Math.round((100-hit.winRate)*10)/10, source:'opgg',
        games:hit.games||null, label:'OP.GG 對線'+(hit.games?' '+hit.games+' 場':'') };
    }
    if(d&&d.winRate!=null){
      var overall=100-d.winRate;
      if(estimate!=null) return { win:Math.round((estimate+overall)/2*10)/10,
        source:'mixed', games:d.sampleGames||null,
        label:'OP.GG 整體勝率＋估算' };
      return { win:Math.round(overall*10)/10, source:'opgg-overall',
        games:d.sampleGames||null, label:'OP.GG 對方整體勝率推估' };
    }
    if(estimate!=null) return { win:estimate, source:'estimate', games:null,
      label:d===null?'估算（OP.GG 讀取中）':'估算（無 OP.GG 數據）' };
    return null;
  }
  // Team win% from the five lanes (v55): each lane's delta from 50
  // contributes 1/5, scaled by confidence (OP.GG sample size; mixed /
  // overall / estimate get fixed lower confidence). One known lane
  // already moves the team figure off 50:50; unknown lanes stay neutral
  // instead of being invented.
  function teamWinFromLanes(lanes){
    var conf={ 'opgg':null, 'mixed':0.45, 'opgg-overall':0.35, 'estimate':0.3 };
    var delta=0, known=0, opgg=0;
    (lanes||[]).forEach(function(l){
      if(!l||l.win==null) return;
      var c=l.source==='opgg'
        ? (l.games?l.games/(l.games+100):0.5)
        : (conf[l.source]!=null?conf[l.source]:0.3);
      delta+=c*(l.win-50)/5; known++;
      if(l.source==='opgg'||l.source==='mixed'||l.source==='opgg-overall') opgg++;
    });
    var win=Math.max(35,Math.min(65,Math.round(50+delta)));
    return { win:win, known:known, opggLanes:opgg };
  }
  function compScore(team){
    // Simple heuristic: frontline + magic + marksman + engage presence.
    var names = team.map(function(p){return p.championName;});
    var score = 50;
    if (names.some(function(n){return ADC_NAMES.indexOf(n)>=0;})) score += 5;
    return score;
  }
  var api = { snapshot:snapshot, commentary:commentary, answerLive:answerLive,
    inferEnemyLane:inferEnemyLane, assignEnemyLanes:assignEnemyLanes, compScore:compScore,
    champSelectLaneWin:champSelectLaneWin, teamWinFromLanes:teamWinFromLanes,
    lanePicks:lanePicks, strongCandidates:strongCandidates,
    rankStrongPicks:rankStrongPicks,
    matchupAdvice:matchupAdvice,
    guideFor:guideFor,
    presetFor:presetFor,
    jungleWarnings:jungleWarnings, earlyGankWindow:earlyGankWindow,
    waveAdvice:waveAdvice, parseSpellUse:parseSpellUse, SPELL_CD:SPELL_CD,
    // Economy-dominant win-rate estimates. Gold already reflects kills,
    // CS and items, so those are NOT added again at full weight (that
    // double-counting produced contradictions like gold -1017 yet 73%,
    // or even team gold yet 82%). Non-gold terms are small and capped,
    // and a clear gold lead can never be flipped by them.
    laneWinRate: function(p, q){
      p=p||{}; q=q||{};
      function clamp(v,lo,hi){ return Math.max(lo,Math.min(hi,v)); }
      var goldDiff=(p.itemValue||0)-(q.itemValue||0);
      var goldTerm=clamp(goldDiff/85,-28,28);
      var other=clamp(((p.level||0)-(q.level||0))*2,-6,6)
        + clamp((((p.k||0)-(p.d||0))-((q.k||0)-(q.d||0)))*0.8,-4,4);
      other=clamp(other,-6,6);
      var score=50+goldTerm+other;
      if(goldDiff<=-400) score=Math.min(score,49);
      if(goldDiff>=400) score=Math.max(score,51);
      return clamp(Math.round(score),20,80);
    },
    teamAnalysis: function(teams, gameTime){
      function agg(list){ return list.reduce(function(s,p){
        return {gold:s.gold+(p.itemValue||0), kills:s.kills+(p.k||0), level:s.level+(p.level||0),
          alive:s.alive+(p.dead?0:1)}; },{gold:0,kills:0,level:0,alive:0}); }
      function clamp(v,lo,hi){ return Math.max(lo,Math.min(hi,v)); }
      var o=agg(teams.order||[]), ch=agg(teams.chaos||[]);
      var diff=o.gold-ch.gold;
      var goldTerm=clamp(diff/190,-32,32);
      var other=clamp((o.alive-ch.alive)*3,-9,9)
        + clamp((o.level-ch.level)*0.4,-3,3)
        + clamp((o.kills-ch.kills)*0.3,-3,3);
      other=clamp(other,-9,9);
      var score=50+goldTerm+other;
      if(diff<=-1000) score=Math.min(score,49);
      if(diff>=1000) score=Math.max(score,51);
      var late = gameTime && gameTime > 1800 ? Math.max(0.35, 1 - (gameTime-1800)/1800) : 1;
      score = 50 + (score-50) * late;
      score=Math.max(15,Math.min(85,Math.round(score)));
      return {orderGold:o.gold, chaosGold:ch.gold, goldDiff:diff,
        orderWin:score, chaosWin:100-score};
    },
    teamsFromLive:teamsFromLive, attachGameIdentities:attachGameIdentities,
    champSelectAdvice:champSelectAdvice,
    shorten:shorten, applyCommand:applyCommand,
    formatBroadcast:formatBroadcast, parseCommand:parseCommand,
    champSelectSummary:champSelectSummary, fmtTime:fmtTime };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolCompanion = api;
})(typeof window !== 'undefined' ? window : globalThis);
