// Local rule-based coach + analytics. No external AI required.
// Every recommendation carries a reason and the metric behind it.
(function (global) {
  'use strict';
  var Data = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : global.LolData;
  function avg(xs){ return xs.length ? xs.reduce(function(a,b){return a+b;},0)/xs.length : 0; }
  function summarize(matches){
    var wins = matches.filter(function(m){return m.result==='W';}).length;
    return {
      games: matches.length,
      winRate: matches.length ? wins/matches.length : 0,
      kda: avg(matches.map(function(m){ return (m.k+m.a)/Math.max(1,m.d); })),
      csPerMin: avg(matches.map(function(m){ return m.cs/m.minutes; })),
      goldPerMin: avg(matches.map(function(m){ return m.gold/m.minutes; })),
      damagePerMin: avg(matches.map(function(m){ return m.damage/m.minutes; })),
      visionPerMin: avg(matches.map(function(m){ return m.vision/m.minutes; })),
      deaths: avg(matches.map(function(m){ return m.d; })),
      earlyDeaths: avg(matches.map(function(m){ return m.deathsEarly; })),
      lateDeaths: avg(matches.map(function(m){ return m.deathsLate; }))
    };
  }
  function championStats(matches){
    var by = {};
    matches.forEach(function(m){
      by[m.champion] = by[m.champion] || { champion:m.champion, games:0, wins:0, kdaSum:0 };
      by[m.champion].games++; if (m.result==='W') by[m.champion].wins++;
      by[m.champion].kdaSum += (m.k+m.a)/Math.max(1,m.d);
    });
    return Object.values(by).map(function(s){
      return { champion:s.champion, games:s.games, winRate:s.wins/s.games, kda:s.kdaSum/s.games };
    }).sort(function(a,b){ return b.games-a.games; });
  }
  // Post-match review: evidence first, inference labeled as possible cause.
  function reviewMatch(m){
    var issues = [];
    var cspm = m.cs/m.minutes, vpm = m.vision/m.minutes;
    if (m.deathsEarly >= 2) issues.push({ key:'early-deaths', severity:m.deathsEarly,
      title:'前期死亡偏多', evidence:'前期死亡 '+m.deathsEarly+' 次',
      possible:'可能原因：換血時機、未追蹤敵方打野位置或兵線過深。',
      action:'下一場目標：前 14 分鐘死亡 ≤1；推線前先確認河道視野。' });
    if (cspm < 6.5) issues.push({ key:'cs', severity:2,
      title:'補兵效率低於目標', evidence:'每分鐘補兵 '+cspm.toFixed(1)+'（目標 7.0+）',
      possible:'可能原因：回城時機與兵線處理、遊走後漏線。',
      action:'下一場目標：每分鐘補兵 ≥7；遊走前先把兵線推進塔。' });
    if (vpm < 0.7) issues.push({ key:'vision', severity:2,
      title:'視野參與不足', evidence:'每分鐘視野分數 '+vpm.toFixed(2),
      possible:'可能原因：眼位補給不規律、團戰前未先佈眼。',
      action:'下一場目標：每次回城帶控制守衛，目標物刷新前 60 秒先佈眼。' });
    if (m.deathsLate >= 2) issues.push({ key:'late-deaths', severity:m.deathsLate,
      title:'後期死亡代價高', evidence:'後期死亡 '+m.deathsLate+' 次',
      possible:'可能原因：站位過前、關鍵技能交出後未拉開距離。',
      action:'下一場目標：後期團戰先保留保命技能，站在前排後方輸出。' });
    if (!issues.length) issues.push({ key:'solid', severity:0,
      title:'整體表現穩定', evidence:'KDA '+((m.k+m.a)/Math.max(1,m.d)).toFixed(1)+'，補兵/分 '+cspm.toFixed(1),
      possible:'維持目前節奏，挑戰更高對線壓力。',
      action:'下一場目標：把優勢轉化為目標物參與。' });
    issues.sort(function(a,b){ return b.severity-a.severity; });
    return { matchId:m.id, result:m.result, topIssues:issues.slice(0,3),
      nextGoal:issues[0].action };
  }
  function analyzeComp(ids){
    var champs = ids.map(Data.champion).filter(Boolean);
    function total(k){ return champs.reduce(function(s,c){return s+c[k];},0); }
    var ad = champs.filter(function(c){return c.damage==='AD';}).length;
    var ap = champs.filter(function(c){return c.damage==='AP';}).length;
    var scores = { frontline:total('frontline'), cc:total('cc'), engage:total('engage'),
      peel:total('peel'), waveclear:total('waveclear'), scaling:total('scaling') };
    var notes = [];
    if (scores.frontline < 8) notes.push('前排不足：團戰容易被先手，建議補坦克或鬥士。');
    if (scores.cc < 12) notes.push('控制偏少：抓人與反開能力有限。');
    if (scores.engage < 10) notes.push('開戰手段不足：需要靠抓單或反打。');
    if (ad >= 4) notes.push('物理傷害過重：敵方堆護甲收益高，建議補魔法傷害。');
    if (ap >= 4) notes.push('魔法傷害過重：敵方堆魔抗收益高，建議補物理傷害。');
    if (scores.scaling >= 18) notes.push('後期成長強：前期以發育與避戰為主。');
    if (!notes.length) notes.push('陣容組成均衡，沒有明顯短板。');
    return { scores:scores, ad:ad, ap:ap, notes:notes };
  }
  function answer(question, matches){
    var s = summarize(matches), q = String(question||'');
    if (/補兵|cs/i.test(q)) return '你的平均每分鐘補兵是 '+s.csPerMin.toFixed(1)+'。'+(s.csPerMin>=7?'已達中路常見目標，重點轉向把兵線優勢換成遊走與目標物。':'低於 7.0 目標，優先改善回城時機與遊走前推線，因為漏線是經濟落差最常見來源。');
    if (/擅長|英雄|champion/i.test(q)) {
      var top = championStats(matches)[0];
      var c = Data.champion(top.champion);
      return '樣本中你最常使用 '+(c?c.zh+'（'+c.name+'）':top.champion)+'，'+top.games+' 場勝率 '+Math.round(top.winRate*100)+'%，平均 KDA '+top.kda.toFixed(1)+'。樣本小，結論需更多場次驗證。';
    }
    if (/輸|失誤|死亡|die/i.test(q)) return '平均每場死亡 '+s.deaths.toFixed(1)+' 次，其中前期 '+s.earlyDeaths.toFixed(1)+'、後期 '+s.lateDeaths.toFixed(1)+'。'+(s.earlyDeaths>=1.2?'前期死亡是主要問題，先處理對線換血與打野追蹤。':'死亡分布尚可，優先看後期站位與視野。');
    if (/表現|勝率|狀態|form/i.test(q)) return '近 '+s.games+' 場勝率 '+Math.round(s.winRate*100)+'%，平均 KDA '+s.kda.toFixed(1)+'，補兵/分 '+s.csPerMin.toFixed(1)+'，視野/分 '+s.visionPerMin.toFixed(2)+'。';
    return '我可以依目前資料回答補兵、擅長英雄、死亡原因與近期表現。試著問：「我的補兵如何？」或「為什麼我容易輸？」';
  }
  function weaknesses(matches){
    var s = summarize(matches), out = [];
    if (s.csPerMin < 7) out.push({ key:'cs', label:'補兵效率', value:s.csPerMin.toFixed(1)+'/分', target:'≥7.0/分' });
    if (s.earlyDeaths >= 1.2) out.push({ key:'early', label:'前期死亡', value:s.earlyDeaths.toFixed(1)+'/場', target:'≤1/場' });
    if (s.visionPerMin < 0.8) out.push({ key:'vision', label:'視野參與', value:s.visionPerMin.toFixed(2)+'/分', target:'≥0.8/分' });
    if (s.lateDeaths >= 1.2) out.push({ key:'late', label:'後期死亡', value:s.lateDeaths.toFixed(1)+'/場', target:'≤1/場' });
    return out;
  }
  function trainingPlan(matches){
    var w = weaknesses(matches);
    var drills = { cs:'練習模式 10 分鐘只補兵不用技能，目標 80 刀；排位每場記錄漏線原因。',
      early:'每場前 14 分鐘標記敵方打野位置，推線前先做河道視野。',
      vision:'每次回城帶控制守衛；目標物刷新前 60 秒完成佈眼。',
      late:'後期團戰保留保命技能，站在前排後方，先打最近的目標。' };
    if (!w.length) return [{ focus:'維持與挑戰', drill:'提高對線壓力並把優勢轉化為目標物參與。' }];
    return w.slice(0,3).map(function(x){
      return { focus:x.label+'（目前 '+x.value+'，目標 '+x.target+'）', drill:drills[x.key] };
    });
  }
  function trend(matches){
    var half = Math.floor(matches.length/2);
    if (!half) return null;
    var recent = summarize(matches.slice(0,half)), older = summarize(matches.slice(half));
    return { winRateDelta: recent.winRate-older.winRate,
      csDelta: recent.csPerMin-older.csPerMin, deathsDelta: recent.deaths-older.deaths };
  }
  var api = { summarize:summarize, championStats:championStats, reviewMatch:reviewMatch,
    analyzeComp:analyzeComp, answer:answer, weaknesses:weaknesses,
    trainingPlan:trainingPlan, trend:trend };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolCoach = api;
})(typeof window !== 'undefined' ? window : globalThis);
