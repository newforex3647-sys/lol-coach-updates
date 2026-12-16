
// Refresh-to-update: on page load, ask core to pull latest UI; reload once if changed.
(function(){
  try{
    // Check on every load so a plain refresh really picks up a new build;
    // reload only when the version actually changed (no reload loop).
    fetch('/update-now').then(function(r){return r.json();}).then(function(d){
      var cur=localStorage.getItem('uiVersion');
      if(d.version&&cur&&cur!==d.version){ localStorage.setItem('uiVersion',d.version); location.reload(); }
      else if(d.version) localStorage.setItem('uiVersion',d.version);
    }).catch(function(){});
  }catch(e){}
})();
(function(){
'use strict';
var D=window.LolData,C=window.LolCoach,S=C.summarize(D.MATCHES);
var $=function(id){return document.getElementById(id);};
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function pct(x){return Math.round(x*100)+'%';}
function champName(id){var c=D.champion(id);return c?c.zh+' '+c.name:id;}
var titles={home:'首頁',live:'連線狀態',auto:'自動化',matches:'我的戰績',champions:'查英雄',database:'裝備與符文',bp:'BP 陣容分析',coach:'問教練',review:'賽後復盤',screen:'螢幕分享',settings:'設定'};
$('nav').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  document.querySelectorAll('#nav button').forEach(function(x){x.classList.toggle('active',x===b);});
  Object.keys(titles).forEach(function(k){$('page-'+k).classList.toggle('hidden',k!==b.dataset.page);});
  $('page-title').textContent=titles[b.dataset.page];
});
try{ if(localStorage.getItem('theme')==='light') document.body.classList.add('light'); }catch(e){}
$('theme-btn').textContent=document.body.classList.contains('light')?'深色模式':'淺色模式';
$('theme-btn').addEventListener('click',function(){
  document.body.classList.toggle('light');
  var on=document.body.classList.contains('light');
  this.textContent=on?'深色模式':'淺色模式';
  try{localStorage.setItem('theme',on?'light':'dark');}catch(e){}
});
function statCard(t,v,sub){return '<div class="card"><h3>'+t+'</h3><div class="big">'+v+'</div><div class="sub">'+sub+'</div></div>';}
// Home
var SNAP=window.LolSnapshot||null;
if(SNAP)$('conn-badge').textContent='Data Dragon '+SNAP.version+' · zh_TW · '+SNAP.fetchedAt.slice(0,10);
$('page-home').innerHTML='';
// Matches
var rows=D.MATCHES.map(function(m){return '<tr><td class="'+(m.result==='W'?'win':'lose')+'">'+(m.result==='W'?'勝':'敗')+'</td><td>'+esc(champName(m.champion))+'</td><td>'+m.role+'</td><td>'+m.k+'/'+m.d+'/'+m.a+'</td><td>'+(m.cs/m.minutes).toFixed(1)+'</td><td>'+m.vision+'</td><td>'+m.minutes+' 分</td></tr>';}).join('');
var champRows=C.championStats(D.MATCHES).map(function(s){return '<tr><td>'+esc(champName(s.champion))+'</td><td>'+s.games+'</td><td>'+pct(s.winRate)+'</td><td>'+s.kda.toFixed(1)+'</td></tr>';}).join('');
$('page-matches').innerHTML='<div class="grid">'+statCard('勝率',pct(S.winRate),'近 '+S.games+' 場')+statCard('經濟 / 分鐘',Math.round(S.goldPerMin),'')+statCard('傷害 / 分鐘',Math.round(S.damagePerMin),'')+statCard('前期死亡',S.earlyDeaths.toFixed(1),'每場平均')+'</div>'
 +'<div class="card" style="margin-top:14px"><h3>歷史對戰（示範資料）</h3><table><tr><th>結果</th><th>英雄</th><th>位置</th><th>K/D/A</th><th>補兵/分</th><th>視野</th><th>時長</th></tr>'+rows+'</table></div>'
 +'<div class="card" style="margin-top:14px"><h3>英雄表現</h3><table><tr><th>英雄</th><th>場次</th><th>勝率</th><th>KDA</th></tr>'+champRows+'</table><p class="sub">樣本小，僅示範計算方式；不編造官方未提供的統計。</p></div>';
// Champions: Riot Data Dragon (official static data, zh_TW) with demo fallback.
function demoChampionsHtml(){
  return '<p class="sub">目前顯示內建範例英雄屬性（設計標籤，非即時勝率）。連上網路後會自動載入 Data Dragon 官方英雄資料；第三方統計另行標示。</p><div class="grid">'
   +D.CHAMPIONS.map(function(c){return '<div class="card"><h3>'+c.roles.join(' / ')+' · '+c.damage+'</h3><div class="big" style="font-size:20px">'+esc(c.zh)+' '+esc(c.name)+'</div>'
    +['cc','engage','peel','frontline','waveclear','scaling'].map(function(k){var label={cc:'控制',engage:'開戰',peel:'保排',frontline:'前排',waveclear:'清線',scaling:'後期'}[k];
      return '<div class="sub">'+label+' '+c[k]+'/5</div><div class="bar"><i style="width:'+(c[k]*20)+'%"></i></div>';}).join('')+'</div>';}).join('')+'</div>';
}
function officialChampionsHtml(result,query){
  var q=(query||'').trim().toLowerCase();
  var list=result.champions.filter(function(c){return !q||c.name.toLowerCase().indexOf(q)>=0||c.ddId.toLowerCase().indexOf(q)>=0||c.title.toLowerCase().indexOf(q)>=0;});
  var when=new Date(result.fetchedAt).toLocaleString('zh-TW',{hour12:false});
  var head='<p class="sub">資料來源：Riot Data Dragon 官方靜態資料（'+esc(result.locale)+'）· 版本 '+esc(result.version)+' · 取得時間 '+esc(when)+(result.source==='cache'?' · 本機快取':'')+'。僅官方英雄資料，不含勝率等第三方統計。</p>'
   +'<div class="row"><input type="text" id="champ-search" placeholder="搜尋英雄名稱…" value="'+esc(query||'')+'" style="flex:1"><span class="badge">'+list.length+' / '+result.champions.length+' 位英雄</span></div>';
  if(!list.length) return head+'<p class="sub" style="margin-top:12px">找不到符合的英雄。</p>';
  return head+'<div class="grid" style="margin-top:14px">'+list.map(function(c){
    return '<div class="card"><h3>'+esc(c.tags.join(' / ')||'—')+(c.partype?' · '+esc(c.partype):'')+'</h3>'
     +'<div class="big" style="font-size:20px">'+(c.icon?'<img src="'+esc(c.icon)+'" alt="" width="32" height="32" loading="lazy" style="vertical-align:-8px;border-radius:6px"> ':'')+esc(c.name)+'</div>'
     +'<div class="sub">'+esc(c.title)+'</div>'
     +[['attack','攻擊'],['defense','防禦'],['magic','魔法'],['difficulty','難度']].map(function(pair){
        return '<div class="sub">'+pair[1]+' '+c.info[pair[0]]+'/10</div><div class="bar"><i style="width:'+(c.info[pair[0]]*10)+'%"></i></div>';}).join('')
     +'<div class="sub" style="margin-top:8px">生命 '+c.stats.hp+' · 物防 '+c.stats.armor+' · 魔防 '+c.stats.spellblock+' · 攻擊力 '+c.stats.attackdamage+' · 射程 '+c.stats.attackrange+' · 移速 '+c.stats.movespeed+'</div></div>';
  }).join('')+'</div>';
}
$('page-champions').innerHTML='<p class="sub">正在載入 Data Dragon 官方英雄資料…</p>'+demoChampionsHtml();
if(window.LolDataDragon){
  window.LolDataDragon.loadChampions().then(function(result){
    var badge=$('conn-badge'); if(badge) badge.textContent='英雄資料：Data Dragon '+result.version;
    function render(q){
      var keep=['opgg-panel','tier-panel','detail-panel'].map(function(id){
        return document.getElementById(id); }).filter(Boolean);
      $('page-champions').innerHTML=officialChampionsHtml(result,q);
      keep.reverse().forEach(function(el){
        $('page-champions').insertBefore(el,$('page-champions').firstChild); });
      var input=$('champ-search');
      if(input){ input.addEventListener('input',function(){ var v=input.value,pos=input.selectionStart; render(v); var n=$('champ-search'); if(n){n.focus(); try{n.setSelectionRange(pos,pos);}catch(e){}} }); }
    }
    render('');
  }).catch(function(){
    $('page-champions').innerHTML='<p class="sub">Data Dragon 載入失敗（可能離線），改顯示示範資料；不編造官方數據。</p>'+demoChampionsHtml();
  });
}
// BP
var opts=D.CHAMPIONS.map(function(c){return '<option value="'+c.id+'">'+esc(c.zh)+' '+esc(c.name)+'</option>';}).join('');
var defaults=['darius','sejuani','ahri','jinx','thresh'];
$('page-bp').innerHTML='<div class="card"><h3>選擇我方五位英雄（靜態陣容分析，不識別匿名玩家）</h3><div class="row">'
 +defaults.map(function(d,i){return '<select id="bp-'+i+'">'+opts+'</select>';}).join('')
 +'<button class="btn primary" id="bp-run">分析陣容</button></div><div id="bp-out" style="margin-top:14px"></div></div>';
defaults.forEach(function(d,i){$('bp-'+i).value=d;});
function runBp(){
  var ids=defaults.map(function(_,i){return $('bp-'+i).value;});
  var r=C.analyzeComp(ids);
  var labels={frontline:'前排',cc:'控制',engage:'開戰',peel:'保排',waveclear:'清線',scaling:'後期'};
  $('bp-out').innerHTML=Object.keys(labels).map(function(k){
    return '<div class="sub">'+labels[k]+' '+r.scores[k]+'/25</div><div class="bar"><i style="width:'+(r.scores[k]*4)+'%"></i></div>';}).join('')
   +'<p>傷害組成：物理 '+r.ad+' · 魔法 '+r.ap+'</p><ul>'+r.notes.map(function(n){return '<li>'+esc(n)+'</li>';}).join('')+'</ul>';
}
$('bp-run').addEventListener('click',runBp);runBp();
// Coach
$('page-coach').innerHTML='<div class="card"><h3>本地 AI 教練（規則引擎，離線可用）</h3>'
 +'<div class="row">'+['我最近表現如何？','我的補兵如何？','我最擅長哪些英雄？','為什麼我容易輸？'].map(function(q){return '<button class="btn ask">'+q+'</button>';}).join('')+'</div>'
 +'<div class="chat" id="chat"><div class="msg coach">我是你的復盤教練。建議會附上數據與原因；即時戰術指導受 Riot 政策限制，本工具以賽前準備與賽後復盤為主。</div></div>'
 +'<div class="row"><input type="text" id="q" placeholder="輸入問題…" style="flex:1"><button class="btn primary" id="send">送出</button>'
 +'<button class="btn" id="voice">語音輸入</button></div><p class="sub" id="voice-note"></p></div>';
function ask(q){
  if(!q)return;
  $('chat').innerHTML+='<div class="msg user">'+esc(q)+'</div><div class="msg coach">'+esc(C.answer(q,window.__realMatches&&window.__realMatches.length?window.__realMatches:D.MATCHES))+'</div>';
  $('chat').scrollTop=$('chat').scrollHeight;
}
document.querySelectorAll('.ask').forEach(function(b){b.addEventListener('click',function(){ask(b.textContent);});});
$('send').addEventListener('click',function(){ask($('q').value);$('q').value='';});
$('q').addEventListener('keydown',function(e){if(e.key==='Enter')$('send').click();});
$('voice').addEventListener('click',function(){
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){$('voice-note').textContent='此環境不支援語音辨識；Windows 版將評估本地語音方案。';return;}
  var r=new SR();r.lang='zh-TW';
  r.onresult=function(e){ask(e.results[0][0].transcript);};
  r.onerror=function(){$('voice-note').textContent='語音辨識失敗，請改用文字輸入。';};
  r.start();
});
// Review
$('page-review').innerHTML='<div class="card"><h3>選擇一場進行復盤（示範資料）</h3><div class="row"><select id="rev-sel">'
 +D.MATCHES.map(function(m,i){return '<option value="'+i+'">'+(m.result==='W'?'勝':'敗')+' · '+esc(champName(m.champion))+' · '+m.k+'/'+m.d+'/'+m.a+'</option>';}).join('')
 +'</select><button class="btn primary" id="rev-run">產生復盤</button></div><div id="rev-out"></div></div>';
function runReview(){
  var m=D.MATCHES[Number($('rev-sel').value)],r=C.reviewMatch(m);
  $('rev-out').innerHTML='<p class="sub">證據與推論分開標示；推論僅為可能原因。</p>'
   +r.topIssues.map(function(it,i){return '<div class="issue"><b>'+(i+1)+'. '+esc(it.title)+'</b><div>證據：'+esc(it.evidence)+'</div><div class="sub">'+esc(it.possible)+'</div><div>'+esc(it.action)+'</div></div>';}).join('')
   +'<p><strong>下一場練習目標：</strong>'+esc(r.nextGoal)+'</p>';
}
$('rev-run').addEventListener('click',runReview);runReview();
// Screen
$('page-screen').innerHTML='<div class="warn"><strong>政策邊界：</strong>螢幕理解僅供賽後復盤、訓練與教學；不做即時戰術指揮、不自動操作。畫面只在本機預覽，不上傳。</div>'
 +'<div class="card" style="margin-top:14px"><h3>使用者授權的視窗分享（瀏覽器原型）</h3>'
 +'<div class="row"><button class="btn primary" id="cap-start">選擇視窗開始</button><button class="btn" id="cap-stop">停止分享</button><span class="badge" id="cap-state">未分享</span></div>'
 +'<video id="cap-video" autoplay muted playsinline style="margin-top:12px"></video>'
 +'<p class="sub">Windows 版規劃：Windows Graphics Capture 限定使用者選定視窗 + 本地 OCR/影像辨識（低頻），未經授權不上傳截圖。</p></div>';
var stream=null;
$('cap-start').addEventListener('click',function(){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getDisplayMedia){$('cap-state').textContent='此環境不支援螢幕分享';return;}
  navigator.mediaDevices.getDisplayMedia({video:true,audio:false}).then(function(s){
    stream=s;$('cap-video').srcObject=s;$('cap-state').textContent='分享中（僅本機預覽）';
    s.getVideoTracks()[0].addEventListener('ended',function(){$('cap-state').textContent='已停止';});
  }).catch(function(){$('cap-state').textContent='使用者取消或未授權';});
});
$('cap-stop').addEventListener('click',function(){
  if(stream){stream.getTracks().forEach(function(t){t.stop();});stream=null;}
  $('cap-video').srcObject=null;$('cap-state').textContent='已停止';
});
// Settings
$('page-settings').innerHTML='<div class="card"><h3>模組與安全控制</h3>'
 +'<p class="sub">教練在你電腦上運作，不用連網；沒有接外部 AI；螢幕畫面只有你同意時才看；不蒐集你的資料。語音和進階功能開關在下方。</p>'
 +'<p class="sub">設定只存在這台電腦；不會要你輸入遊戲密碼。</p></div>';


// Database page: items / runes / summoner spells from offline Data Dragon snapshot.
(function(){
  var el=$('page-database'); if(!el) return;
  if(!SNAP){ el.innerHTML='<p class="sub">離線快照不存在，請執行 node scripts/fetch-ddragon.js 產生。</p>'; return; }
  function itemHtml(q){
    var list=SNAP.items.filter(function(i){return !q||i.name.indexOf(q)>=0;}).slice(0,60);
    return list.map(function(i){return '<div class="card"><h3>'+i.gold+' 金幣</h3><div style="font-weight:700"><img src="'+esc(i.icon)+'" width="28" height="28" loading="lazy" style="vertical-align:-7px;border-radius:5px"> '+esc(i.name)+'</div><div class="sub">'+esc(i.plaintext||i.description.slice(0,90))+'</div></div>';}).join('');
  }
  el.innerHTML='<p class="sub">資料來源：Riot Data Dragon '+esc(SNAP.version)+'（zh_TW，離線快照 '+esc(SNAP.fetchedAt.slice(0,10))+'）。裝備 '+SNAP.items.length+' 件、符文 '+SNAP.runes.length+' 系、召喚師技能 '+SNAP.summoners.length+' 個。不含勝率等第三方統計。</p>'
   +'<div class="row"><input type="text" id="item-search" placeholder="搜尋裝備…" style="flex:1"></div>'
   +'<div class="grid" id="item-grid" style="margin-top:14px">'+itemHtml('')+'</div>'
   +'<div class="card" style="margin-top:14px"><h3>符文系</h3>'+SNAP.runes.map(function(t){
      return '<p><strong>'+esc(t.name)+'</strong>：'+t.slots[0].map(function(r){return esc(r.name);}).join('、')+'</p>';}).join('')+'</div>'
   +'<div class="card" style="margin-top:14px"><h3>召喚師技能</h3>'+SNAP.summoners.map(function(s){
      return '<p><strong>'+esc(s.name)+'</strong>（冷卻 '+esc(s.cooldownBurn)+' 秒）：'+esc(s.description)+'</p>';}).join('')+'</div>';
  $('item-search').addEventListener('input',function(){ $('item-grid').innerHTML=itemHtml(this.value.trim()); });
})();
// Champion detail from snapshot: click a champion card title area via search select.
(function(){
  var el=$('page-champions'); if(!el||!SNAP) return;
  var bar=document.createElement('div'); bar.className='card'; bar.id='detail-panel'; bar.style.marginBottom='14px';
  bar.innerHTML='<h3>英雄技能詳情（Data Dragon '+esc(SNAP.version)+'）</h3><div class="row"><select id="detail-sel" style="flex:1">'
    +SNAP.champions.map(function(c){return '<option value="'+esc(c.id)+'">'+esc(c.name)+' · '+esc(c.title)+'</option>';}).join('')
    +'</select></div><div id="detail-out" style="margin-top:10px"></div>';
  function ensureBar(){ if(!document.getElementById('detail-panel'))
    el.insertBefore(bar, el.firstChild); }
  ensureBar(); setInterval(ensureBar,2000);
  function render(){
    var c=SNAP.champions.find(function(x){return x.id===$('detail-sel').value;}); if(!c)return;
    $('detail-out').innerHTML='<p><img src="'+esc(c.icon)+'" width="32" height="32" style="border-radius:8px;vertical-align:-12px"> <strong>'+esc(c.name)+'</strong> '+esc(c.title)+' · '+esc(c.tags.join(' / '))+'</p>'
     +'<p><strong>被動「'+esc(c.passive.name)+'」</strong>：'+esc(c.passive.description)+'</p>'
     +c.spells.map(function(s,i){return '<p><strong>'+'QWER'[i]+'「'+esc(s.name)+'」</strong>（冷卻 '+esc(s.cooldownBurn)+' · 消耗 '+esc(s.costBurn)+' · 距離 '+esc(s.rangeBurn)+'）：'+esc(s.description)+'</p>';}).join('');
  }
  $('detail-sel').addEventListener('change',render); render();
})();
// Coach modes + training plan appended to coach page.
(function(){
  var el=$('page-coach'); if(!el) return;
  var plan=C.trainingPlan(D.MATCHES), weak=C.weaknesses(D.MATCHES), tr=C.trend(D.MATCHES);
  var div=document.createElement('div'); div.className='card'; div.style.marginTop='14px';
  div.innerHTML='<h3>教練模式</h3><p class="sub">本地規則分析：啟用中（離線）｜外部生成式 AI：未啟用（需授權，僅公開/去識別化資料）｜螢幕理解：僅賽後復盤/訓練｜離線復盤：啟用中</p>'
   +'<h3 style="margin-top:14px">個人弱點（示範戰績）</h3>'+(weak.length?weak.map(function(w){return '<p>'+esc(w.label)+'：目前 '+esc(w.value)+'，目標 '+esc(w.target)+'</p>';}).join(''):'<p>無明顯弱點。</p>')
   +'<h3 style="margin-top:14px">個人化訓練計畫</h3>'+plan.map(function(p,i){return '<p>'+(i+1)+'. <strong>'+esc(p.focus)+'</strong><br><span class="sub">'+esc(p.drill)+'</span></p>';}).join('')
   +(tr?'<p class="sub">趨勢（近期 vs 較早）：勝率 '+(tr.winRateDelta>=0?'+':'')+Math.round(tr.winRateDelta*100)+'%、補兵/分 '+(tr.csDelta>=0?'+':'')+tr.csDelta.toFixed(1)+'、死亡 '+(tr.deathsDelta>=0?'+':'')+tr.deathsDelta.toFixed(1)+'</p>':'');
  el.appendChild(div);
})();


// Live connection via local helper (real account data, read-only).
(function(){
  var el=$('page-live'); if(!el||!window.LolLcu) return;
  el.innerHTML='<div class="card"><h3>League Client 連線</h3><div id="live-out"><p class="sub">偵測本機助手（127.0.0.1:47831）…</p></div>'
   +'<div class="row" style="margin-top:10px"><button class="btn primary" id="live-refresh">重新偵測</button></div>'
   +'<p class="sub">使用方式：先開啟 LOL 客戶端並登入，再雙擊 windows\\start-coach.bat，瀏覽器會自動開啟。資料只在本機讀取、不上傳；只有你開啟「自動接受對局」時才會代按接受。LCU 為非官方介面，個人使用仍有政策風險，不保證不封號。</p></div>';
  function champByKey(){ var m={}; if(SNAP)SNAP.champions.forEach(function(c){m[String(c.key)]=c;}); return m; }
  function fail(msg){
    $('live-out').innerHTML='<p class="lose">未連接</p><p class="sub">'+esc(msg)+'</p>'
     +'<p>請確認：1) LOL 客戶端已開啟並登入；2) 已雙擊 windows\\start-coach.bat 且黑色視窗保持開啟；3) 再按「重新偵測」。</p>';
  }
  function load(){
    window.LolLcu.get('/status').then(function(st){
      if(!st.connected){ fail(st.reason||'客戶端未啟動'); return; }
      var phase=window.LolLcu.PHASE_LABELS[st.phase]||st.phase;
      return Promise.all([
        window.LolLcu.get('/summoner').catch(function(){return null;}),
        window.LolLcu.get('/ranked').catch(function(){return null;}),
        window.LolLcu.get('/matches').catch(function(){return null;})
      ]).then(function(r){
        var me=r[0], rank=window.LolLcu.rankedSummary(r[1]);
        var matches=window.LolLcu.normalizeMatches(r[2],champByKey());
        if(matches.length) window.__realMatches=matches;
        var name=me?(me.gameName||me.displayName||'玩家')+(me.tagLine?' #'+me.tagLine:''):'玩家';
        var s=matches.length?C.summarize(matches):null;
        $('live-out').innerHTML='<p class="win">已連接 · 目前：'+esc(phase)+'</p>'
         +'<div class="grid" style="margin-top:10px">'
         +statCard('帳號',esc(name),'等級 '+(me?me.summonerLevel:'?'))
         +(rank?statCard('單雙排',esc(rank.tier+' '+rank.division),rank.lp+' LP · '+rank.wins+'勝 '+rank.losses+'敗'):'')
         +(s?statCard('近 '+s.games+' 場勝率',pct(s.winRate),'KDA '+s.kda.toFixed(1)+' · 補兵/分 '+s.csPerMin.toFixed(1)):'')
         +'</div>'
         +(matches.length?'<div class="card" style="margin-top:14px"><h3>真實戰績（最近 '+matches.length+' 場）</h3><table><tr><th>結果</th><th>英雄</th><th>位置</th><th>K/D/A</th><th>補兵/分</th><th>視野</th></tr>'
           +matches.map(function(m){return '<tr><td class="'+(m.result==='W'?'win':'lose')+'">'+(m.result==='W'?'勝':'敗')+'</td><td>'+esc(m.championName)+'</td><td>'+esc(m.role)+'</td><td>'+m.k+'/'+m.d+'/'+m.a+'</td><td>'+(m.cs/m.minutes).toFixed(1)+'</td><td>'+m.vision+'</td></tr>';}).join('')
           +'</table><p class="sub">AI 教練與復盤已切換使用這批真實戰績。</p></div>'
           :'<p class="sub" style="margin-top:10px">戰績讀取失敗或尚無紀錄。</p>');
        var badge=$('conn-badge'); if(badge)badge.textContent='已連接客戶端 · '+name+(phase&&phase!=='undefined'?' · '+phase:'');
      });
    }).catch(function(){ fail('找不到本機核心（start-coach.bat 尚未執行）'); });
  }
  $('live-refresh').addEventListener('click',load); load();
})();


// Shared voice state: one command (安靜/講重點/正常講) governs every
// automatic broadcast and survives reloads.
(function(){
  try{ window.__voiceState=JSON.parse(localStorage.getItem('lol-voice-state')||'null')||{muted:false,brief:false}; }
  catch(e){ window.__voiceState={muted:false,brief:false}; }
  window.__saveVoiceState=function(){
    try{ localStorage.setItem('lol-voice-state',JSON.stringify(window.__voiceState)); }catch(e){}
  };
  window.__formatBroadcast=function(text){
    if(window.LolCompanion&&window.LolCompanion.formatBroadcast)
      return window.LolCompanion.formatBroadcast(text,window.__voiceState);
    return window.__voiceState.muted?null:text;
  };
})();


// Convenience toggles: auto-accept (Akari-like) + in-game voice reminders (OP.GG-like).
(function(){
  var el=$('page-live'); if(!el||!window.LolLcu) return;
  var card=document.createElement('div'); card.className='card'; card.style.marginTop='14px';
  card.innerHTML='<h3>便利功能（預設關閉，開啟即代表你同意）</h3>'
   +'<label class="toggle"><span>自動接受對局（排到時自動按接受）</span><input type="checkbox" id="tg-accept"></label>'
   +'<label class="toggle"><span>自動接受延遲（秒，0–10）</span><select id="accept-delay">'
   +[0,1,2,3,5,7,10].map(function(n){return '<option value="'+n+'">'+n+' 秒</option>';}).join('')+'</select></label>'
   +'<label class="toggle"><span>遊戲中語音提醒（小龍/預示者/巴龍刷新、補兵節奏）</span><input type="checkbox" id="tg-voice"></label>'
   +'<p class="sub" id="tg-status">兩項皆關閉。自動接受與即時提醒屬灰色地帶功能（League Akari / OP.GG 有類似功能），Riot 未明文核准，不保證不封號；不追蹤敵方冷卻、不自動操作遊戲。</p>';
  el.appendChild(card);
  var acceptTimer=null, voiceTimer=null, spoken={};
  function status(t){ $('tg-status').textContent=t; }

window.__voiceCfg=function(){
  try{ return JSON.parse(localStorage.getItem('voiceCfg')||'{}'); }catch(e){ return {}; }
};
window.__speakCfg=function(u){
  var c=window.LolVoice?window.LolVoice.effectiveCfg(window.__voiceCfg())
    :window.__voiceCfg();
  u.lang='zh-TW';
  u.volume=(c.volume!=null?c.volume:1);
  u.pitch=(c.pitch!=null?c.pitch:1.1);
  u.rate=(c.rate!=null?c.rate:1.02);
  try{
    var vs=speechSynthesis.getVoices();
    var v=window.LolVoice?window.LolVoice.pickVoice(vs,c)
      :(vs.find(function(x){return x.name===c.voice;})
        ||vs.find(function(x){return /zh[-_]TW/i.test(x.lang);}));
    if(v){ u.voice=v; u.lang=v.lang||'zh-TW'; }
  }catch(e){}
  return u;
};
window.__speakBroadcast=function(text,force){
  var out=force?String(text||''):window.__formatBroadcast(text);
  if(out===null||!out) return false;
  if(force&&window.__voiceState.brief&&window.LolCompanion
     &&window.LolCompanion.shorten) out=window.LolCompanion.shorten(out);
  if(window.LolVoice&&window.LolVoice.styleBroadcast){
    out=window.LolVoice.styleBroadcast(out,window.__voiceCfg().persona,
      window.__voiceState,force);
    if(out===null) return false;
  }
  // v36: identical automatic lines are spoken once, not repeated by
  // overlapping timers/paths. Forced answers to the user still answer.
  var now=Date.now(), last=window.__lastBroadcast||{};
  if(!force&&last.text===out&&now-(last.at||0)<15000) return false;
  window.__lastBroadcast={text:out,at:now};
  try{ speechSynthesis.speak(window.__speakCfg(
    new SpeechSynthesisUtterance(out))); }catch(e){}
  return out;
};
  function speak(text){ return window.__speakBroadcast(text); }
  function syncAccept(){
    var d=$('accept-delay')?$('accept-delay').value:0;
    try{ localStorage.setItem('acceptDelay', d); }catch(e){}
    fetch(window.LolLcu.HELPER+'/auto-accept?enabled='+($('tg-accept').checked?1:0)+'&delay='+d,{method:'POST'}).catch(function(){});
  }
  if($('accept-delay')){
    try{ $('accept-delay').value=localStorage.getItem('acceptDelay')||'0'; }catch(e){}
    $('accept-delay').addEventListener('change',syncAccept);
  }
  $('tg-accept').addEventListener('change',function(){
    syncAccept();
    if(this.checked){
      var d=$('accept-delay')?$('accept-delay').value:0;
      status('自動接受已開啟：排到對局後 '+d+' 秒自動接受（由核心執行）。');
    } else { status('自動接受已關閉。'); }
  });
  $('tg-voice').addEventListener('change',function(){
    if(this.checked){
      status('語音提醒已開啟：遊戲中會提醒目標物刷新。'); spoken={};
      voiceTimer=setInterval(function(){
        window.LolLcu.get('/live').then(function(live){
          if(!live||!live.gameData) return;
          // v70: dragon/herald/baron + CS pace are SR-only.
          if(window.LolLcu.detectMode
             &&!window.LolLcu.detectMode(live).features.objectives) return;
          var t=live.gameData.gameTime, events=(live.events&&live.events.Events)||[];
          window.LolReminders.dueReminders(t,events).forEach(function(r){
            if(!spoken[r.id]){ var out=speak(r.text);
              if(out!==false){ spoken[r.id]=1; status('語音提醒：'+out); } }
          });
          var me=live.activePlayer, cs=me&&me.scores?me.scores.creepScore:null;
          var pace=cs!==null?window.LolReminders.csPaceReminder(t,cs):null;
          var key='cs-'+Math.floor(t/300);
          if(pace&&!spoken[key]&&speak(pace)!==false){ spoken[key]=1; }
        }).catch(function(){});
      },1000);
    } else { clearInterval(voiceTimer); try{speechSynthesis.cancel();}catch(e){} status('語音提醒已關閉。'); }
  });
})();


// Champ-select panel + companion coach (voice commentary + push-to-talk).
(function(){
  var el=$('page-live'); if(!el||!window.LolCompanion) return;
  var card=document.createElement('div'); card.className='card'; card.style.marginTop='14px';
  card.innerHTML='<h3>選角期間（Akari 式）</h3><div id="cs-out"><p class="sub">進入選角後按「讀取選角」。</p></div>'
   +'<div class="row" style="margin-top:8px"><button class="btn" id="cs-refresh">讀取選角</button></div>'
   +'<h3 style="margin-top:18px">陪玩教練（兩者都沒有的角色）</h3>'
   +'<label class="toggle"><span>陪玩模式：即時語音講評（擊殺/陣亡/補兵/回城時機）</span><input type="checkbox" id="tg-companion"></label>'
   +'<div class="row" style="margin-top:8px"><button class="btn primary" id="ptt">按住說話問教練</button><span class="sub" id="companion-status">陪玩模式關閉。</span></div>'
   +'<p class="sub">陪玩教練只用你畫面可見的官方即時資料講評與回答，不看敵方隱藏資訊、不追蹤敵方冷卻、不替你操作。</p>';
  el.appendChild(card);
  function champByKey(){ var m={}; if(SNAP)SNAP.champions.forEach(function(c){m[String(c.key)]=c;}); return m; }
  $('cs-refresh').addEventListener('click',function(){
    window.LolLcu.get('/champ-select').then(function(session){
      var s=window.LolCompanion.champSelectSummary(session,champByKey());
      if(!s||!s.myTeam.length){ $('cs-out').innerHTML='<p class="sub">目前不在選角階段。</p>'; return; }
      $('cs-out').innerHTML='<p>階段 '+esc(s.phase||'')+' · 剩餘約 '+s.timeLeft+' 秒</p>'
       +'<table><tr><th>隊友</th><th>位置</th><th>英雄</th></tr>'
       +s.myTeam.map(function(p){return '<tr><td>'+(p.isMe?'你':'隊友')+'</td><td>'+esc(p.position)+'</td><td>'+esc(p.championName)+'</td></tr>';}).join('')
       +'</table><p class="sub">我方 Ban：'+esc(s.myBans.join('、')||'無')+'｜敵方 Ban：'+esc(s.theirBans.join('、')||'無')+'</p>';
    }).catch(function(){ $('cs-out').innerHTML='<p class="sub">讀取失敗：確認助手與客戶端都開著，且正在選角。</p>'; });
  });
  var timer=null, prev=null, lastSpoke=0, lastLineKey='', lastLineAt=0;
  function speak(text,force){
    var out=window.__speakBroadcast(text,force);
    if(out===false) return;
    $('companion-status').textContent='教練：'+out;
  }
  $('tg-companion').addEventListener('change',function(){
    if(this.checked){
      speak('陪玩模式開啟');
      timer=setInterval(function(){
        window.LolLcu.get('/live').then(function(live){
          var cur=window.LolCompanion.snapshot(live); if(!cur) return;
          var lines=window.LolCompanion.commentary(prev,cur);
          var now=Date.now();
          var key=lines.length?lines[0].replace(/[0-9.]+/g,'#'):'';
          if(lines.length&&now-lastSpoke>12000&&!(key===lastLineKey&&now-lastLineAt<90000)){
            lastSpoke=now; lastLineKey=key; lastLineAt=now; speak(lines[0]); }
          prev=cur;
        }).catch(function(){});
      },5000);
    } else { clearInterval(timer); prev=null; try{speechSynthesis.cancel();}catch(e){}
      $('companion-status').textContent='陪玩模式關閉。'; }
  });
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition, rec=null;
  $('ptt').addEventListener('click',function(){
    if(!SR){ $('companion-status').textContent='此瀏覽器不支援語音辨識，請用 Chrome/Edge。'; return; }
    rec=new SR(); rec.lang='zh-TW';
    $('companion-status').textContent='聆聽中，請說話…';
    rec.onresult=function(e){
      var q=e.results[0][0].transcript;
      window.__handleVoice(q);
    };
    rec.onerror=function(){ $('companion-status').textContent='語音辨識失敗，再試一次。'; };
    rec.start();
  });
  window.__handleVoice=function(q){
      if(/打野(不在|走了|取消|不用)/.test(q)){ window.__jgMark=null;
        speak('好，取消打野追蹤。'); return; }
      var jg=q.match(/打野在(上路|中路|下路|上半野區|下半野區)/);
      if(jg&&window.__markJungle){ window.__markJungle(jg[1]);
        speak('記下了，敵方打野在'+jg[1]+'，我會估算他靠過來的時間提醒你。'); return; }
      var sp=window.LolCompanion.parseSpellUse(q,Date.now());
      if(sp){ window.__spells=window.__spells||[];
        window.__spells.push({lane:sp.lane||'對位',spell:sp.spell,readyAt:sp.readyAt,warned:false});
        speak('記下了，'+(sp.lane||'對位')+sp.spell+' '+Math.round(sp.cd/60)+' 分鐘後好，我會提醒你。');
        return; }
      var cmd=window.LolCompanion.parseCommand(q);
      if(cmd){
        window.__voiceState=window.LolCompanion.applyCommand(window.__voiceState,cmd.action);
        window.__saveVoiceState();
        if(window.__voiceState.muted){ try{speechSynthesis.cancel();}catch(e){} }
        speak(cmd.reply,true); return;
      }
      window.LolLcu.get('/live').then(function(live){
        speak(window.LolCompanion.answerLive(q,live),true);
      }).catch(function(){ speak('讀不到即時資料，確認你在遊戲中。',true); });
  };
})();


// Simple home: big status + three big switches.
(function(){
  var home=$('page-home'); if(!home) return;
  var hero=document.createElement('div');
  hero.innerHTML='<div class="card"><div class="status-hero" id="hero-status">正在檢查 LOL 連線…</div>'
   +'<div class="sub" id="hero-sub">先開啟 LOL 並登入，這裡會自動顯示你的帳號。</div></div>'
   +'<div class="quick quick-bar">'
   +'<button id="q-accept"><span class="q-dot" aria-hidden="true"></span>自動接受<span class="q-state">關</span></button>'
   +'<div class="card q-delay"><span style="font-weight:700">延遲</span><select id="home-delay">'
   +[0,1,2,3,5,7,10].map(function(n){return '<option value="'+n+'">'+n+' 秒</option>';}).join('')
   +'</select></div>'
   +'<button id="q-voice"><span class="q-dot" aria-hidden="true"></span>語音提醒<span class="q-state">關</span></button>'
   +'<button id="q-companion"><span class="q-dot" aria-hidden="true"></span>陪玩教練<span class="q-state">關</span></button>'
   +'</div>';
  home.insertBefore(hero, home.firstChild);
  function syncQuick(btnId, toggleId){
    var b=$(btnId), t=$(toggleId); if(!b) return;
    var on=!!(t&&t.checked);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on?'true':'false');
    var st=b.querySelector('.q-state'); if(st) st.textContent=on?'開':'關';
    // v69: delay only matters when auto-accept is on; disable both
    // delay selects (home + live page) while it is off.
    if(btnId==='q-accept'){
      ['home-delay','accept-delay'].forEach(function(id){
        var sel=$(id); if(sel) sel.disabled=!on;
      });
      var box=home.querySelector('.q-delay');
      if(box) box.style.opacity=on?'1':'0.45';
    }
  }
  function wire(btnId, toggleId){
    var b=$(btnId); if(!b) return;
    b.addEventListener('click',function(){
      var t=$(toggleId);
      if(t){ t.checked=!t.checked; t.dispatchEvent(new Event('change')); }
      syncQuick(btnId, toggleId);
    });
    var t=$(toggleId);
    if(t) t.addEventListener('change',function(){ syncQuick(btnId, toggleId); });
    syncQuick(btnId, toggleId);
  }
  window.__syncQuickBar=function(){
    syncQuick('q-accept','tg-accept'); syncQuick('q-voice','tg-voice');
    syncQuick('q-companion','tg-companion');
  };
  wire('q-accept','tg-accept');
  var hd=$('home-delay');
  if(hd){
    try{ hd.value=localStorage.getItem('acceptDelay')||'0'; }catch(e){}
    hd.addEventListener('change',function(){
      var sel=$('accept-delay'); if(sel){ sel.value=hd.value; sel.dispatchEvent(new Event('change')); }
      try{ localStorage.setItem('acceptDelay', hd.value); }catch(e){}
      fetch(window.LolLcu.HELPER+'/auto-accept?delay='+hd.value,{method:'POST'}).catch(function(){});
    });
  } wire('q-voice','tg-voice'); wire('q-companion','tg-companion');
  function check(){
    if(!window.LolLcu) return;
    window.LolLcu.get('/status').then(function(st){
      if(st.connected&&st.phase){
        var phase=window.LolLcu.PHASE_LABELS[st.phase]||st.phase;
        $('hero-status').textContent='已連上 LOL · 目前：'+phase
          +(window.__gameMode&&window.__gameMode.known?' · '+window.__gameMode.label:'');
        // v69: phase lives only in hero-status; badge keeps account
        // name only, so the same status is not shown twice.
        var badge=$('conn-badge');
        if(badge){ var nm=(badge.textContent.match(/已連接客戶端 · ([^·]+)/)||[])[1];
          if(nm) badge.textContent='已連接客戶端 · '+nm.trim(); }
        var md=window.__gameMode;
        $('hero-sub').textContent=(md&&md.known&&!md.features.lanes)
          ?(md.features.tft?'戰棋模式：顯示基本資訊，棋盤/羈絆專屬數據目前未支援。'
            :'此模式無分路：顯示雙方陣容與裝備價值，不顯示分路對位/目標物提醒。')
          :st.phase==='ChampSelect'?'下方即時顯示雙方陣容與對位。'
          :st.phase==='InProgress'?'下方即時顯示十人資訊與對位勝率。'
          :(st.phase==='Matchmaking'||st.phase==='ReadyCheck')
            ?'排到時'+($('tg-accept')&&$('tg-accept').checked?'會自動接受。':'記得按接受（自動接受未開）。')
          :'上一場、牌位與本版本改動在下方。';
      } else {
        $('hero-status').textContent='還沒連上 LOL';
        $('hero-sub').textContent='請先開啟 LOL 客戶端並登入，然後重新整理這個頁面。';
      }
    }).catch(function(){
      $('hero-status').textContent='還沒連上 LOL';
      $('hero-sub').textContent='請確認 start-coach.bat 的黑色視窗還開著，並已登入 LOL。';
    });
  }
  check(); setInterval(function(){ check(); window.__syncQuickBar(); }, 3000);
})();



// Multi-mode detection (v70): ranked/normal (SR), ARAM, Arena,
// TFT, URF/rotating, custom. Lobby gameConfig before the game,
// Live Client gameData in game; last known mode persists so champ
// select keeps the label even if the lobby payload disappears.
// Inapplicable SR features (lanes/counters/objectives) are hidden
// or labelled, never faked for other modes.
(function(){
  var home=$('page-home'); if(!home||!window.LolLcu||!window.LolLcu.detectMode) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.id='mode-panel'; panel.style.display='none';
  panel.style.marginBottom='14px';
  home.insertBefore(panel, home.firstChild.nextSibling);
  try{ var saved=JSON.parse(localStorage.getItem('lastGameMode')||'null');
    if(saved&&saved.known) window.__gameMode=saved; }catch(e){}
  function note(m){
    if(m.features.tft) return '戰棋基本資訊：模式與階段如上；棋盤、羈絆、商店機率等戰棋專屬數據目前未支援，不編造。自動接受仍可用。';
    if(m.id==='aram') return '隨機單中：無分路、無小龍/巴龍，選角顯示雙方陣容與備選席，遊戲中顯示十人裝備價值差距。';
    if(m.id==='arena') return '競技場大亂鬥：官方沒有符文，增幅取代符文；下方有 OP.GG 增幅推薦與三選一排序。';
    if(m.id==='mayhem') return '海克斯大亂鬥：官方沒有符文，增幅取代符文；下方有 OP.GG 增幅推薦與三選一排序。';
    if(!m.features.lanes) return '此模式無分路：分路對位、OP.GG 克制與目標物提醒不適用，已隱藏。';
    return '召喚峽谷模式：分路對位、優劣勢與目標物提醒照常。';
  }
  function render(phase){
    var m=window.__gameMode;
    if(!m||!m.known){ panel.style.display='none'; return; }
    panel.style.display='block';
    panel.innerHTML='<h3 style="margin:0">模式：'+esc(m.label)
      +' <span class="sub">（'+esc(window.LolLcu.PHASE_LABELS[phase]||phase||'')+'）</span></h3>'
      +'<p class="sub" style="margin:4px 0 0">'+esc(note(m))+'</p>';
  }
  function setMode(m){
    if(m&&m.known){ window.__gameMode=m;
      try{ localStorage.setItem('lastGameMode',JSON.stringify(m)); }catch(e){} }
  }
  function tick(){
    window.LolLcu.get('/status').then(function(st){
      var phase=st&&st.connected?st.phase:null;
      if(phase==='InProgress'||phase==='GameStart'){
        window.LolLcu.get('/live').then(function(live){
          setMode(window.LolLcu.detectMode(live)); render(phase);
        }).catch(function(){ render(phase); });
      } else if(phase){
        window.LolLcu.get('/lobby').then(function(lobby){
          setMode(window.LolLcu.detectMode(lobby)); render(phase);
        }).catch(function(){ render(phase); });
      } else panel.style.display='none';
    }).catch(function(){ panel.style.display='none'; });
  }
  tick(); setInterval(tick,3000);
})();

// Lobby / queue panel (v69): last-game result card, rank + recent
// form filling the between-games blank, queue timer, and this
// patch's champion changes. Hidden during champ select / in game
// so it never competes with matchup info. Unreadable data is
// labelled as such, never invented.
(function(){
  var home=$('page-home'); if(!home||!window.LolLcu) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.id='lobby-panel'; panel.style.display='none';
  panel.style.marginBottom='14px';
  home.insertBefore(panel, home.firstChild.nextSibling);
  // Per-patch notes: update BOTH champion and item changes every
  // patch (Duke requirement); source Riot official, no invented rows.
  var PATCH={ver:'26.24',
    buff:['阿克尚','艾翁','凱能','妮可','夜曲','藍寶','雷茲','汎','希格斯'],
    nerf:['貝爾薇絲','達瑞斯','艾克','凱莎','雷歐娜','悟空','剎雅'],
    items:['冰脈護手（變強）：技能加速 15 → 20']};
  var data=null, dataAt=0, loading=false, queueStart=0;
  try{ queueStart=+localStorage.getItem('queueStartedAt')||0; }catch(e){}
  function champByKey(){ var m={}; if(SNAP)SNAP.champions.forEach(function(c){m[String(c.key)]=c;}); return m; }
  function fmtWait(ms){
    var s=Math.max(0,Math.floor(ms/1000));
    return Math.floor(s/60)+' 分 '+(s%60<10?'0':'')+(s%60)+' 秒';
  }
  function patchHtml(){
    return '<div style="margin-top:12px"><strong>本版本 '+PATCH.ver+' 改版重點（來源 Riot 官方）</strong>'
     +'<div class="sub" style="margin-top:4px"><strong>英雄改動</strong>　<span class="win">變強</span> '+esc(PATCH.buff.join('、'))+'</div>'
     +'<div class="sub"><span class="lose">變弱</span> '+esc(PATCH.nerf.join('、'))+'</div>'
     +'<div class="sub" style="margin-top:4px"><strong>裝備改動</strong>　'+esc(PATCH.items.join('；'))+'</div></div>';
  }
  function render(phase){
    var queueing=(phase==='Matchmaking'||phase==='ReadyCheck');
    var head=queueing
      ?'<h3>排隊中'+(window.__gameMode&&window.__gameMode.known?' · '+esc(window.__gameMode.label):'')+' · 已等 <span id="queue-timer">'+fmtWait(Date.now()-queueStart)+'</span></h3>'
      :'<h3>上一場與近期狀態</h3>';
    var body;
    if(!data){
      body='<p class="sub">'+(loading?'讀取上一場與牌位中…':'上一場與牌位讀不到（確認客戶端已登入）。')+'</p>';
    } else {
      var m=data.matches[0], rank=data.rank;
      var wins=data.matches.filter(function(x){return x.result==='W';}).length;
      var streak=0;
      if(data.matches.length){ var r0=data.matches[0].result;
        for(var i=0;i<data.matches.length&&data.matches[i].result===r0;i++) streak++;
        streak=(r0==='W'?streak:-streak); }
      var icon='';
      if(m&&SNAP){ var cc=SNAP.champions.find(function(c){return String(c.key)===String(m.championId);});
        if(cc) icon='<img src="https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/'+cc.id+'.png" width="56" height="56" style="border-radius:10px;vertical-align:middle;margin-right:10px" onerror="this.remove()">'; }
      body='<div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center">'
       +(m?'<div>'+icon+'<span class="'+(m.result==='W'?'win':'lose')+'" style="font-size:22px;font-weight:800">上一場 '+(m.result==='W'?'勝':'敗')+'</span>'
          +' <strong>'+esc(m.championName)+'</strong> <span class="sub">'+m.k+'/'+m.d+'/'+m.a
          +(m.role?' · '+esc(m.role):'')+' · '+m.minutes+' 分</span></div>'
          :'<div class="sub">上一場讀不到（尚無紀錄或讀取失敗）。</div>')
       +(rank?'<div><strong>'+esc(rank.tier+' '+rank.division)+'</strong> <span class="sub">'+rank.lp+' LP · '+rank.wins+'勝 '+rank.losses+'敗</span></div>'
             :'<div class="sub">牌位讀不到。</div>')
       +(data.matches.length?'<div><strong>近 '+data.matches.length+' 場 '+wins+'勝 '+(data.matches.length-wins)+'敗</strong>'
          +' <span class="sub">勝率 '+Math.round(wins/data.matches.length*100)+'%'
          +(streak>=2?' · '+streak+' 連勝':streak<=-2?' · '+(-streak)+' 連敗':'')+'</span></div>':'')
       +'</div>';
    }
    panel.innerHTML=head+body+patchHtml();
  }
  function loadData(force){
    if(loading||(!force&&Date.now()-dataAt<30000)) return;
    loading=true;
    Promise.all([
      window.LolLcu.get('/ranked').catch(function(){return null;}),
      window.LolLcu.get('/matches').catch(function(){return null;})
    ]).then(function(r){
      loading=false; dataAt=Date.now();
      var matches=window.LolLcu.normalizeMatches(r[1],champByKey());
      if(matches.length) window.__realMatches=matches;
      data={rank:window.LolLcu.rankedSummary(r[0]),matches:matches};
      if(panel.style.display!=='none') render(panel.dataset.phase);
    }).catch(function(){ loading=false; });
  }
  function tick(){
    window.LolLcu.get('/status').then(function(st){
      var phase=st&&st.connected?st.phase:null;
      var show=['None','Lobby','Matchmaking','ReadyCheck','WaitingForStats','EndOfGame']
        .indexOf(phase)>=0;
      panel.style.display=show?'block':'none';
      if(!show){ if(queueStart){ queueStart=0;
        try{ localStorage.removeItem('queueStartedAt'); }catch(e){} } return; }
      if(phase==='Matchmaking'||phase==='ReadyCheck'){
        if(!queueStart){ queueStart=Date.now();
          try{ localStorage.setItem('queueStartedAt',String(queueStart)); }catch(e){} }
      } else if(queueStart){ queueStart=0;
        try{ localStorage.removeItem('queueStartedAt'); }catch(e){} }
      var changed=panel.dataset.phase!==phase;
      panel.dataset.phase=phase;
      if(changed||!data) loadData(changed);
      render(phase);
    }).catch(function(){ panel.style.display='none'; });
  }
  tick(); setInterval(tick,3000);
  setInterval(function(){
    var el=$('queue-timer');
    if(el&&queueStart) el.textContent=fmtWait(Date.now()-queueStart);
  },1000);
})();


// Auto champ-select panel on home: team, bans, composition advice.
(function(){
  var home=$('page-home'); if(!home||!window.LolCompanion) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px'; panel.style.display='none';
  panel.innerHTML='<h3>選角即時狀況</h3><div id="home-cs"></div>';
  var hero=home.firstChild;
  home.insertBefore(panel, hero.nextSibling);
  function champByKey(){ var m={}; if(SNAP)SNAP.champions.forEach(function(c){m[String(c.key)]=c;}); return m; }

  // OP.GG real guide (skill order / starter / core) for my champion;
  // generic guide only as labelled fallback while loading or unreadable.
  var guideCache={};
  function itemZh(it){
    if(SNAP&&SNAP.items){ var hit=SNAP.items.find(function(x){return String(x.id)===String(it.id);});
      if(hit) return hit.name; }
    return it.name;
  }
  function comboText(c){
    if(!c||!c.items||!c.items.length) return null;
    return c.items.map(itemZh).join('＋')+'（選用率 '+c.pickRate+'%・'+c.games+' 場・勝率 '+c.winRate+'%）';
  }
  function guideHtml(champ,lane,g){
    var key=champ.id+'|'+lane, d=guideCache[key];
    var generic='<p><strong>技能加點：</strong>'+esc(g.skill)+'</p>'
      +'<p><strong>起始裝備：</strong>'+esc(g.start)+'</p>'
      +'<p><strong>核心裝備：</strong>'+esc(g.core)+'</p>';
    if(d===undefined){
      guideCache[key]=null;
      fetch('/opgg/champion?champion='+encodeURIComponent(champ.id)+'&lane='+encodeURIComponent(lane))
        .then(function(r){return r.json();})
        .then(function(x){ guideCache[key]=x||false; refresh(); })
        .catch(function(){ guideCache[key]=false; });
      return '<p class="sub">讀取 OP.GG 推薦玩法中，先顯示通用推薦（非 OP.GG 資料）：</p>'+generic;
    }
    var skill=d&&d.skillOrder, start=d&&comboText((d.starterItems||[])[0]),
        core=d&&comboText((d.coreBuilds||[])[0]);
    if(!d||(!skill&&!start&&!core))
      return '<p class="sub">OP.GG 推薦玩法讀不到，以下為通用推薦（非 OP.GG 資料，不編造數字）：</p>'+generic;
    var counts={}; if(skill) skill.order.split(' ').forEach(function(k){counts[k]=(counts[k]||0)+1;});
    var ranked=['Q','W','E'].sort(function(a,b){return (counts[b]||0)-(counts[a]||0);});
    return (skill?'<p><strong>技能加點：</strong>主 '+ranked[0]+' 副 '+ranked[1]
        +'（'+esc(skill.order)+'，選用率 '+skill.pickRate+'%・'+skill.games+' 場・勝率 '+skill.winRate+'%）</p>'
        :'<p><strong>技能加點：</strong>'+esc(g.skill)+' <span class="sub">（通用推薦，OP.GG 未讀到）</span></p>')
      +(start?'<p><strong>起始裝備：</strong>'+esc(start)+'</p>'
        :'<p><strong>起始裝備：</strong>'+esc(g.start)+' <span class="sub">（通用推薦，OP.GG 未讀到）</span></p>')
      +(core?'<p><strong>核心裝備：</strong>'+esc(core)+'</p>'
        :'<p><strong>核心裝備：</strong>'+esc(g.core)+' <span class="sub">（通用推薦，OP.GG 未讀到）</span></p>')
      +'<p class="sub">來源：OP.GG'+(d.patch?'（'+esc(d.patch)+'）':'')
      +'，取得 '+esc((d.fetchedAt||'').slice(0,16).replace('T',' '))+'</p>';
  }
  function refresh(){
    window.LolLcu.get('/champ-select').then(function(session){
      var s=window.LolCompanion.champSelectSummary(session,champByKey());
      if(!s||!s.myTeam.length){
        panel.style.display='none';
        // v68: between games, warm the strong-pick cache ONE candidate
        // per cycle so the serialized OP.GG queue stays near-empty and
        // champ select never waits behind 20 prefetch requests for the
        // counter data Duke actually needs in ~10s.
        var warmLane=POS[Math.floor(strongWarmRotate/4)%POS.length];
        var warmCands=strongCandidatesFor(warmLane[0]);
        var warmPick=warmCands[strongWarmRotate%Math.max(warmCands.length,1)];
        strongWarmRotate++;
        if(warmPick) fetchStrong(warmPick,warmLane[0]);
        return; }
      panel.style.display='block';
      var advice=window.LolCompanion.champSelectAdvice(s, SNAP?SNAP.champions:[]);
      $('home-cs').innerHTML='<p class="status-hero">選角中 · 剩餘約 '+s.timeLeft+' 秒</p>'
       +'<h3 style="color:#ff6b6b">敵方英雄</h3><p>'
       +((s.theirTeam||[]).filter(function(p){return p.championId;})
         .map(function(p){
           var lane=(!window.__gameMode||window.__gameMode.features.lanes)
             ?window.LolCompanion.inferEnemyLane(p.championName):null;
           var tag=lane?'（推測'+({top:'上路',jungle:'打野',middle:'中路',bottom:'下路 AD',utility:'輔助'}[lane]||lane)+'）':'';
           return esc(p.championName)+tag;}).join('、')||'尚未選出')+'</p>'
       +'<p class="sub">各路與團隊勝率在首頁最上方「選角比對分析」（OP.GG 對線數據加權）。</p>'
       +(function(){
           var ORDER={top:0,jungle:1,middle:2,bottom:3,utility:4};
           var ZH={top:'上路',jungle:'打野',middle:'中路',bottom:'下路',utility:'輔助'};
           function icon(name){ var c=SNAP&&SNAP.champions.filter(function(x){return x.name===name;})[0];
             return c?'<img src="https://ddragon.leagueoflegends.com/cdn/'+SNAP.version+'/img/champion/'+c.id+'.png" width="28" height="28" style="border-radius:6px;vertical-align:middle" alt=""> ':''; }
           var mine=s.myTeam.slice().sort(function(x,y){return (ORDER[x.position]??9)-(ORDER[y.position]??9);});
           var theirs=window.LolCompanion.assignEnemyLanes(s.theirTeam||[]).sort(function(x,y){return (ORDER[x.position]??9)-(ORDER[y.position]??9);});
           return mine.map(function(p,i){
             var q=theirs.find(function(x){return x.position===p.position;})||{};
             return '<div style="display:grid;grid-template-columns:1fr 70px 1fr;gap:8px;align-items:center;margin:4px 0">'
               +'<div style="text-align:right;color:#4da3ff;font-weight:700">'+icon(p.championName)+(p.isMe?'你 · ':'')+esc(p.championName||'未選')+'</div>'
               +'<div style="text-align:center;font-weight:800">'+esc(ZH[p.position]||'—')+'</div>'
               +'<div style="color:#ff6b6b;font-weight:700">'+icon(q.championName)+esc(q.championName||'未選')+'</div></div>';
           }).join('');
         })()+'<p class="sub">我方 Ban：'+esc(s.myBans.join('、')||'無')+'｜敵方 Ban：'+esc(s.theirBans.join('、')||'無')+'</p>'
       +'<h3 style="margin-top:12px">教練建議</h3>'
       +advice.map(function(x){return '<p>• '+esc(x)+'</p>';}).join('');
    }).catch(function(){ panel.style.display='none'; });
  }
  refresh(); setInterval(refresh, 3000);
})();


// Team cards in champ select (Akari-style info, original layout):
// ID, rank, recent matches, met-before tracking (local only).
(function(){
  var home=$('page-home'); if(!home) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px'; panel.style.display='none';
  panel.innerHTML='<h3>隊友資訊</h3><div id="team-cards" class="grid"></div>';
  home.insertBefore(panel, home.firstChild.nextSibling);
  var cache={};
  function metBefore(puuid, name){
    try{
      var seen=JSON.parse(localStorage.getItem('metPlayers')||'{}');
      var prev=seen[puuid];
      if(!prev){ seen[puuid]={name:name,first:new Date().toISOString().slice(0,10),count:1};
        localStorage.setItem('metPlayers',JSON.stringify(seen)); return null; }
      return prev;
    }catch(e){ return null; }
  }
  function card(p, data){
    var me=data&&data.summoner, rank=data&&window.LolLcu.rankedSummary(
      data.ranked&&data.ranked.queues?{queues:data.ranked.queues}:data.ranked);
    var matches=data?window.LolLcu.normalizeMatches(data.matches,
      (function(){var m={};if(SNAP)SNAP.champions.forEach(function(c){m[String(c.key)]=c;});return m;})()):[];
    var wins=matches.filter(function(m){return m.result==='W';}).length;
    var name=me?(me.gameName||me.displayName||'玩家')+(me.tagLine?' #'+me.tagLine:''):(p.puuid||p.summonerId?'讀取中…':'匿名玩家（官方隱藏，進遊戲後公開）');
    var met=(p.puuid&&!p.isMe)?metBefore(p.puuid,name):null;
    var posZh={top:'上路',jungle:'打野',middle:'中路',bottom:'下路',utility:'輔助'}[p.position]||p.position||'';
    var icon=me&&me.profileIconId!=null
      ?'<img src="https://ddragon.leagueoflegends.com/cdn/16.24.1/img/profileicon/'+me.profileIconId+'.png" width="40" height="40" style="border-radius:50%;vertical-align:middle;margin-right:8px">':'';
    var streak=0;
    if(matches.length){ var r0=matches[0].result;
      for(var i=0;i<matches.length&&matches[i].result===r0;i++) streak++;
      streak=(r0==='W'?streak:-streak); }
    return '<div class="card"><h3>'+esc(posZh)+(p.isMe?' · 你':'')+'</h3>'
     +'<div style="font-size:19px;font-weight:800">'+icon+esc(name)+'</div>'
     +(streak>=2?'<div class="sub" style="color:#2ecc71;font-weight:800">'+streak+' 連勝</div>':'')
     +(streak<=-2?'<div class="sub" style="color:#e74c3c;font-weight:800">'+(-streak)+' 連敗</div>':'')
     +'<div class="sub">英雄：'+esc(p.championName)
     +(me?' · 等級 '+me.summonerLevel:'')
     +(rank?' · '+esc(rank.tier+' '+rank.division)+' '+rank.lp+'LP':'')+'</div>'
     +(window.LolStats?'<div class="sub">'+(function(){
         var mk=null; try{ mk=JSON.parse(localStorage.getItem('playerMarks')||'[]')
           .find(function(m){return m.name===p.name;})||null; }catch(e){}
         var met=false; try{ met=!!JSON.parse(localStorage.getItem('metPlayers')||'{}')[p.name]; }catch(e){}
         var sum=window.LolStats.playerCardSummary({name:p.name,matches:matches,
           rank:rank?rank.tier+' '+rank.division+' '+rank.lp+'LP':null,mark:mk,metBefore:met});
         var parts=[];
         if(sum.streak) parts.push(sum.streak);
         if(sum.topChampions.length) parts.push('常用 '+sum.topChampions.map(function(c){return c.key+' '+c.games+'場';}).join('、'));
         if(sum.rolePreference) parts.push('常打 '+sum.rolePreference.role+'（推估）');
         if(mk) parts.push('標記：'+mk.tag+(mk.note?' '+mk.note:''));
         if(met) parts.push('曾經同隊');
         return parts.join('・'); })()+'</div>':'')
     +(matches.length?'<div class="sub">近 '+matches.length+' 場勝率 '+Math.round(wins/matches.length*100)+'%</div>'
       +matches.slice(0,4).map(function(m){
         return '<div class="sub '+(m.result==='W'?'win':'lose')+'">'+(m.result==='W'?'勝':'敗')+' '+esc(m.championName)+' '+m.k+'/'+m.d+'/'+m.a+'</div>';}).join(''):'')
     +(met?'<div class="sub" style="color:var(--accent)">曾經同隊過（首次 '+esc(met.first)+'）</div>':'')
     +'</div>';
  }
  function refresh(){
    window.LolLcu.get('/champ-select').then(function(session){
      var byKey={}; if(SNAP)SNAP.champions.forEach(function(c){byKey[String(c.key)]=c;});
      var s=window.LolCompanion.champSelectSummary(session,byKey);
      if(!s||!s.myTeam.length){
        panel.style.display='none';
        // v68: between games, warm the strong-pick cache ONE candidate
        // per cycle so the serialized OP.GG queue stays near-empty and
        // champ select never waits behind 20 prefetch requests for the
        // counter data Duke actually needs in ~10s.
        var warmLane=POS[Math.floor(strongWarmRotate/4)%POS.length];
        var warmCands=strongCandidatesFor(warmLane[0]);
        var warmPick=warmCands[strongWarmRotate%Math.max(warmCands.length,1)];
        strongWarmRotate++;
        if(warmPick) fetchStrong(warmPick,warmLane[0]);
        return; }
      panel.style.display='block';
      $('team-cards').innerHTML=s.myTeam.map(function(p){
        return card(p, cache[p.puuid||('id'+p.summonerId)]);
      }).join('');
      // Fallback: champ-select chat participants reveal teammate identities.
      if(s.myTeam.some(function(p){return !p.puuid&&!p.summonerId;})){
        window.LolLcu.get('/champ-select-players').then(function(list){
          if(!Array.isArray(list)) return;
          var idx=0;
          s.myTeam.forEach(function(p){
            if(!p.puuid&&!p.summonerId&&list[idx]){ p.puuid=list[idx].puuid; }
            idx++;
          });
          s.myTeam.forEach(function(p){
            if(p.puuid&&!cache[p.puuid]){
              cache[p.puuid]='loading';
              window.LolLcu.get('/player?puuid='+encodeURIComponent(p.puuid))
                .then(function(d){ cache[p.puuid]=d; refresh(); })
                .catch(function(){ cache[p.puuid]=null; });
            }
          });
        }).catch(function(){});
      }
      s.myTeam.forEach(function(p){
        var key=p.puuid||('id'+p.summonerId);
        if((p.puuid||p.summonerId)&&!cache[key]){
          cache[key]='loading';
          var url=p.puuid?'/player?puuid='+encodeURIComponent(p.puuid)
            :'/player?summonerId='+encodeURIComponent(p.summonerId);
          window.LolLcu.get(url)
            .then(function(d){ cache[key]=d; if(p.puuid)cache[p.puuid]=d; refresh(); })
            .catch(function(){ cache[key]=null; });
        }
      });
    }).catch(function(){ panel.style.display='none'; });
  }
  refresh(); setInterval(refresh, 5000);
})();


// Voice settings (v29 voices + v30 personalities): every Chinese
// system voice, female labelled, persona select with preview;
// volume/pitch/rate sliders, preview; saved choice drives __speakCfg,
// which every broadcast path uses.
(function(){
  var home=$('page-home'); if(!home) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px';
  panel.innerHTML='<h3>語音設定</h3>'
   +'<label class="toggle"><span>聲音（系統所有中文聲音）</span><select id="v-voice"></select></label>'
   +'<p class="sub" id="v-count"></p>'
   +'<label class="toggle"><span>播報個性</span><select id="v-persona"></select></label>'
   +'<p class="sub" id="v-persona-desc"></p>'
   +'<label class="toggle"><span>音量 <b id="v-vol-val"></b></span><input type="range" id="v-vol" min="0" max="1" step="0.05"></label>'
   +'<label class="toggle"><span>音調（高一點比較不僵硬） <b id="v-pitch-val"></b></span><input type="range" id="v-pitch" min="0.5" max="2" step="0.05"></label>'
   +'<label class="toggle"><span>語速 <b id="v-rate-val"></b></span><input type="range" id="v-rate" min="0.5" max="1.8" step="0.02"></label>'
   +'<button id="v-test">試聽（目前聲音＋個性）</button>'
   +'<p class="sub">個性只改音調語速，不加固定口頭禪，播報只講有用資訊；不冒充真人或英雄聲音；你說「安靜」或「講重點」時指令優先，個性不會讓它多講。聲音數量依 Windows／瀏覽器已安裝的語音而定；想要更多女聲，可在 Windows 設定＞時間與語言＞語音 新增中文語音包後回來選。</p>';
  home.appendChild(panel);
  var cfg=window.LolVoice?window.LolVoice.normalizeCfg(window.__voiceCfg())
    :window.__voiceCfg();
  $('v-vol').value=cfg.volume!=null?cfg.volume:1;
  $('v-pitch').value=cfg.pitch!=null?cfg.pitch:1.1;
  $('v-rate').value=cfg.rate!=null?cfg.rate:1.02;
  var personas=window.LolVoice?window.LolVoice.PERSONALITIES:[];
  $('v-persona').innerHTML=personas.map(function(p){
    return '<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>';}).join('');
  $('v-persona').value=cfg.persona||'calm';
  function showPersona(){
    var p=window.LolVoice?window.LolVoice.personalityOf($('v-persona').value):null;
    $('v-persona-desc').textContent=p?p.desc:'';
  }
  function fillVoices(){
    var vs=[]; try{ vs=speechSynthesis.getVoices(); }catch(e){}
    var list=window.LolVoice?window.LolVoice.chineseVoices(vs)
      :vs.filter(function(v){return /^zh/i.test(v.lang);});
    var sel=$('v-voice');
    if(!list.length){
      sel.innerHTML='<option value="">（系統尚無中文聲音）</option>';
      $('v-count').textContent='目前讀不到中文聲音，請確認 Windows 已安裝中文語音包。';
      return;
    }
    var females=list.filter(function(v){
      return window.LolVoice&&window.LolVoice.genderOf(v)==='female';}).length;
    var unknown=list.filter(function(v){
      return !window.LolVoice||window.LolVoice.genderOf(v)==='unknown';}).length;
    $('v-count').textContent='共 '+list.length+' 個中文聲音，其中女聲 '+females+' 個'
      +(unknown?'，未標示 '+unknown+' 個（名稱看不出性別，不亂猜）':'')+'。';
    sel.innerHTML=list.map(function(v){
      var text=window.LolVoice?window.LolVoice.label(v)
        :v.name+'（'+v.lang+'）';
      return '<option value="'+esc(v.name)+'">'+esc(text)+'</option>';}).join('');
    var saved=window.__voiceCfg().voice;
    if(saved&&list.some(function(v){return v.name===saved;})) sel.value=saved;
  }
  fillVoices();
  try{ speechSynthesis.addEventListener('voiceschanged',fillVoices); }catch(e){}
  function showVals(){
    $('v-vol-val').textContent=Math.round(Number($('v-vol').value)*100)+'%';
    $('v-pitch-val').textContent=Number($('v-pitch').value).toFixed(2);
    $('v-rate-val').textContent=Number($('v-rate').value).toFixed(2)+'x';
  }
  function save(){
    var c={volume:Number($('v-vol').value),pitch:Number($('v-pitch').value),
      rate:Number($('v-rate').value),voice:$('v-voice').value,
      persona:$('v-persona').value};
    if(window.LolVoice) c=window.LolVoice.normalizeCfg(c);
    try{ localStorage.setItem('voiceCfg',JSON.stringify(c)); }catch(e){}
    showVals(); showPersona();
  }
  ['v-vol','v-pitch','v-rate','v-voice','v-persona'].forEach(function(id){
    $(id).addEventListener('input',save);
    $(id).addEventListener('change',save); });
  showVals(); showPersona();
  $('v-test').addEventListener('click',function(){ save();
    var line=window.LolVoice?window.LolVoice.previewText($('v-persona').value)
      :'小龍將在六十秒後刷新，準備視野。';
    try{ speechSynthesis.cancel();
      speechSynthesis.speak(window.__speakCfg(
        new SpeechSynthesisUtterance(line))); }catch(e){} });
})();
// Summoner spell tracker: tap or say it, coach reminds when back.
(function(){
  var home=$('page-home'); if(!home||!window.LolCompanion) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px';
  var lanes=['上路','打野','中路','下路','輔助'];
  panel.innerHTML='<h3>敵方召喚師技能計時</h3>'
   +'<p class="sub">看到對方交閃現就點一下，或用講的：「對面下路閃現用了」。技能好之前 30 秒與好時會播報。</p>'
   +lanes.map(function(l){
     return '<div style="margin:6px 0"><strong>'+l+'</strong> '
      +['閃現','傳送','治療','屏障','點燃','虛弱'].map(function(sp){
        return '<button data-lane="'+l+'" data-spell="'+sp+'" style="margin:2px">'+sp+'</button>';}).join('')
      +'</div>';}).join('')
   +'<div id="spell-list" class="sub"></div>';
  home.appendChild(panel);
  window.__spells=window.__spells||[];
  panel.addEventListener('click',function(e){
    var b=e.target.closest('button[data-spell]'); if(!b) return;
    var cd=window.LolCompanion.SPELL_CD[b.dataset.spell];
    window.__spells.push({lane:b.dataset.lane,spell:b.dataset.spell,
      readyAt:Date.now()+cd*1000,warned:false});
    render();
  });
  function render(){
    var now=Date.now();
    $('spell-list').innerHTML=window.__spells.filter(function(s){return s.readyAt>now;})
      .map(function(s){return '敵方'+s.lane+' '+s.spell+' 剩 '+Math.ceil((s.readyAt-now)/1000)+' 秒';})
      .join('<br>')||'目前沒有計時中';
  }
  setInterval(function(){
    var now=Date.now();
    window.__spells.forEach(function(s){
      if(!s.warned&&s.readyAt-now<=30000&&s.readyAt>now){ s.warned=true;
        window.__speakBroadcast('敵方'+s.lane+'的'+s.spell+'三十秒後就好。'); }
      if(!s.done&&s.readyAt<=now){ s.done=true;
        window.__speakBroadcast('敵方'+s.lane+'的'+s.spell+'已經好了。'); }
    });
    render();
  },1000);
  render();
})();


// Enemy jungler last-seen tracker with travel-time warnings.
(function(){
  var home=$('page-home'); if(!home||!window.LolCompanion) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px';
  panel.innerHTML='<h3>敵方打野位置追蹤</h3>'
   +'<p class="sub">看到敵方打野露頭就點他出現的位置，或用講的：「打野在上路」。我會估算他走到你這路的時間並提前警告。</p>'
   +'<label class="toggle"><span>我這局的位置</span><select id="my-lane">'
   +['上路','打野','中路','下路','輔助'].map(function(l){
     return '<option'+(l==='下路'?' selected':'')+'>'+l+'</option>';}).join('')
   +'</select></label><div>'
   +['上路','上半野區','中路','下半野區','下路'].map(function(l){
     return '<button data-jg="'+l+'" style="margin:2px">打野在'+l+'</button>';}).join('')
   +'</div><div id="jg-status" class="sub"></div>';
  home.appendChild(panel);
  window.__jgMark=null; var warned={};
  function mark(lane){
    window.__jgMark={lane:lane,at:Date.now()}; warned={};
    $('jg-status').textContent='已記錄：敵方打野在'+lane+'（'+new Date().toLocaleTimeString('zh-TW',{hour12:false})+'）';
  }
  panel.addEventListener('click',function(e){
    var b=e.target.closest('button[data-jg]'); if(b) mark(b.dataset.jg);
  });
  window.__markJungle=mark;
  setInterval(function(){
    if(!window.__jgMark) return;
    if(window.__gameTime!=null&&window.__gameTime<150) return;
    var lane=$('my-lane').value;
    var ws=window.LolCompanion.jungleWarnings(window.__jgMark,Date.now(),lane);
    if(Date.now()-window.__jgMark.at>60000){ window.__jgMark=null;
      $('jg-status').textContent='打野記錄已過期（60 秒），需要時重新標記。'; return; }
    ws.forEach(function(w){
      var key=w.indexOf('90 秒')>=0?'unknown':'travel';
      if(!warned[key]){ warned[key]=1;
        window.__speakBroadcast(w);
        $('jg-status').textContent=w;
      }
    });
  },3000);
})();


// Periodic minimap-check reminder while laning (user-visible info only).
(function(){
  var home=$('page-home'); if(!home) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px';
  panel.innerHTML='<h3>看小地圖提醒</h3>'
   +'<label class="toggle"><span>對線時定期提醒我看小地圖</span><input type="checkbox" id="tg-minimap"></label>'
   +'<label class="toggle"><span>提醒間隔</span><select id="minimap-sec">'
   +[15,20,30,45].map(function(n){return '<option value="'+n+'"'+(n===20?' selected':'')+'>每 '+n+' 秒</option>';}).join('')
   +'</select></label>';
  home.appendChild(panel);
  var timer=null, phrases=['看一下小地圖。','小地圖，打野在哪？','瞄一眼小地圖再補兵。'];
  var i=0;
  $('minimap-sec').addEventListener('change',function(){
    if($('tg-minimap').checked) $('tg-minimap').dispatchEvent(new Event('change'));
  });
  $('tg-minimap').addEventListener('change',function(){
    clearInterval(timer);
    if(this.checked){
      timer=setInterval(function(){
        window.LolLcu.get('/live').then(function(live){
          if(!live||!live.gameData) return;
          if(window.LolLcu.detectMode
             &&!window.LolLcu.detectMode(live).features.lanes) return;
          var mins=live.gameData.gameTime/60;
          if(mins<1||mins>20) return; // laning phase only
          window.__speakBroadcast(phrases[i++%phrases.length]);
        }).catch(function(){});
      }, Number($('minimap-sec').value)*1000);
    }
  });
})();


// Simplify home: game info first, secondary tools collapsed, undo buttons.
(function(){
  var home=$('page-home'); if(!home) return;
  var style=document.createElement('style');
  style.textContent='details.tool{margin-bottom:10px}details.tool>summary{cursor:pointer;'
   +'font-weight:800;font-size:18px;padding:14px;background:var(--card);'
   +'border:1px solid var(--border);border-radius:14px}details.tool .card{margin-top:8px}';
  document.head.appendChild(style);
  var keepTitles=['對戰玩家資訊','選角即時狀況','隊友資訊','選角比對分析'];
  Array.prototype.slice.call(home.children).forEach(function(el){
    var h=el.querySelector&&el.querySelector('h3');
    if(!h) return;
    var title=h.textContent.trim();
    if(keepTitles.indexOf(title)>=0) return;
    if(el.classList&&el.classList.contains('card')){
      var d=document.createElement('details'); d.className='tool';
      var s=document.createElement('summary'); s.textContent=title;
      home.insertBefore(d,el); d.appendChild(s); d.appendChild(el);
    }
  });
  // Undo/clear for spell + jungle marks
  var spellList=$('spell-list');
  if(spellList&&spellList.parentNode){
    var b=document.createElement('button'); b.textContent='清除全部技能計時';
    b.style.marginTop='8px';
    b.addEventListener('click',function(){ window.__spells=[]; spellList.textContent='已清除'; });
    spellList.parentNode.appendChild(b);
  }
  var jg=$('jg-status');
  if(jg&&jg.parentNode){
    var b2=document.createElement('button'); b2.textContent='取消打野記錄';
    b2.style.marginTop='8px';
    b2.addEventListener('click',function(){ window.__jgMark=null; jg.textContent='已取消記錄'; });
    jg.parentNode.appendChild(b2);
  }
})();


// Auto-apply runes + summoner spells once on lock-in (toggle, default off).
(function(){
  var home=$('page-home'); if(!home||!window.LolCompanion) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px';
  panel.innerHTML='<h3>鎖定自動設定符文與技能</h3>'
   +'<label class="toggle"><span>鎖定英雄時自動套用一次（之後不覆蓋你的調整）</span>'
   +'<input type="checkbox" id="tg-loadout"></label>'
   +'<p class="sub">使用依英雄定位的通用預設，非全球勝率資料（我們沒有統計後端）。套用後你可自由修改。</p>'
   +'<div id="loadout-status" class="sub"></div>';
  home.appendChild(panel);
  var appliedFor=null;
  setInterval(function(){
    if(!$('tg-loadout').checked) return;
    if(window.__gameMode&&window.__gameMode.known
       &&!window.__gameMode.features.lanes){
      $('loadout-status').textContent='此模式（'+window.__gameMode.label+'）不自動套用召喚峽谷符文/技能預設。';
      return; }
    window.LolLcu.get('/champ-select').then(function(session){
      var byKey={}; if(SNAP)SNAP.champions.forEach(function(c){byKey[String(c.key)]=c;});
      var s=window.LolCompanion.champSelectSummary(session,byKey);
      if(!s) return;
      var me=s.myTeam.find(function(p){return p.isMe;});
      if(!me||!me.championId||appliedFor===me.championId) return;
      var champ=byKey[String(me.championId)];
      var preset=window.LolCompanion.presetFor(champ);
      if(!preset) return;
      appliedFor=me.championId;
      fetch(window.LolLcu.HELPER+'/apply-loadout',{method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({spell1Id:preset.spell1Id,spell2Id:preset.spell2Id,
          runePage:{name:preset.name,primaryStyleId:preset.primaryStyleId,
            subStyleId:preset.subStyleId,selectedPerkIds:preset.selectedPerkIds,
            current:true}})})
        .then(function(r){return r.json();})
        .then(function(out){
          $('loadout-status').textContent='已套用「'+preset.name+'」'
            +(out.spellsError?'（技能失敗：'+out.spellsError+'）':'')
            +(out.runesError?'（符文失敗：'+out.runesError+'）':'');
        }).catch(function(e){ $('loadout-status').textContent='套用失敗：'+e.message; });
    }).catch(function(){ appliedFor=null; });
  },3000);
})();


// In-game full player cards for both teams (identities known in game).
(function(){
  var home=$('page-home'); if(!home||!window.LolCompanion) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.id='ingame-panel'; panel.style.display='none';
  panel.innerHTML='<h3>即時差距</h3><div id="ingame-cards"></div>'; panel.style.marginBottom='4px';
  home.insertBefore(panel, home.firstChild.nextSibling);
  var cache={};
  function keyOf(p){ return p.puuid||(p.summonerId?'id'+p.summonerId:'name'+p.name); }
  function card(p){
    var d=cache[keyOf(p)];
    var me=d&&d.summoner;
    var rank=d&&window.LolLcu.rankedSummary(d.ranked);
    var matches=d?window.LolLcu.normalizeMatches(d.matches,
      (function(){var m={};if(SNAP)SNAP.champions.forEach(function(c){m[String(c.key)]=c;});return m;})()):[];
    var wins=matches.filter(function(m){return m.result==='W';}).length;
    var icon=me&&me.profileIconId!=null
      ?'<img src="https://ddragon.leagueoflegends.com/cdn/16.24.1/img/profileicon/'+me.profileIconId+'.png" width="36" height="36" style="border-radius:50%;vertical-align:middle;margin-right:6px">':'';
    var champIcon='';
    if(SNAP){ var cc=SNAP.champions.find(function(x){return x.name===p.champion;});
      if(cc) champIcon='<img class="ingame-champ-icon" src="https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/'+cc.id+'.png" width="64" height="64" style="width:64px;height:64px;border-radius:10px;vertical-align:middle">'; }
    // v58: rank / item value / recent win-rate on ONE meta line under
    // the 80px portrait (was three stacked lines; support row was cut).
    var meta=[];
    if(rank) meta.push(esc(rank.tier+' '+rank.division)+' '+rank.lp+'LP');
    meta.push('裝備價值 '+p.itemValue);
    if(matches.length) meta.push('近 '+matches.length+' 場勝率 '+Math.round(wins/matches.length*100)+'%');
    else if(!rank) meta.push(d==='loading'?'牌位讀取中…':'牌位讀不到');
    // v60: portrait centred as the card's main element, name and meta
    // as two neat centred lines UNDER it (was icon+name on one row,
    // so icon x shifted with name length — looked crooked).
    if(!champIcon) champIcon='<span class="ingame-champ-empty" title="英雄圖示讀不到">?</span>';
    var isMe=!!(window.__myName&&p.name===window.__myName);
    return '<div class="card ingame-card'+(isMe?' ingame-me':'')+'">'
     +(isMe?'<span class="ingame-me-badge">你</span>':'')
     +'<div class="ingame-portrait">'+champIcon+'</div>'
     +'<div class="ingame-name">'+esc(p.name)+' · '+esc(p.champion)+'</div>'
     +'<div class="ingame-meta">'+meta.join(' · ')+'</div>'
     +'</div>';
  }
  function refresh(){
    Promise.all([
      window.LolLcu.get('/live'),
      window.LolLcu.get('/game-players').catch(function(){ return null; })
    ]).then(function(res){
      var live=res[0], gamePlayers=res[1];
      var t=window.LolCompanion.teamsFromLive(live);
      var byKey={}; if(SNAP)SNAP.champions.forEach(function(c){byKey[String(c.key)]=c;});
      window.LolCompanion.attachGameIdentities(t, gamePlayers, byKey);
      if(live.gameData) window.__gameTime=live.gameData.gameTime;
      if(live.activePlayer) window.__myName=live.activePlayer.riotIdGameName||live.activePlayer.summonerName;
      if(window.__gameMode&&window.__gameMode.features.tft){
        panel.style.display='none'; return; }
      if(!t.order.length&&!t.chaos.length){ panel.style.display='none'; return; }
      panel.style.display='block';
      var an=window.LolCompanion.teamAnalysis(t, live.gameData&&live.gameData.gameTime);
      $('ingame-cards').innerHTML='<div class="ingame-team"><span>團隊經濟差 <span style="color:'+(an.goldDiff>=0?'#4da3ff':'#ff6b6b')+'">'+(an.goldDiff>=0?'藍隊 +':'紅隊 +')+Math.abs(an.goldDiff)+'</span> <span class="sub">藍 '+an.orderGold+' vs 紅 '+an.chaosGold+'</span></span>'
        +'<span class="ingame-team-win">團戰勝率估算：<span class="'+(an.orderWin>an.chaosWin?'win-lead-blue':an.orderWin<an.chaosWin?'win-trail':'win-even')+'">藍隊 '+an.orderWin+'%</span> vs <span class="'+(an.chaosWin>an.orderWin?'win-lead-red':an.chaosWin<an.orderWin?'win-trail':'win-even')+'">紅隊 '+an.chaosWin+'%</span></span></div>'
        +'<div class="split-bar"><i class="sb-blue" style="width:'+an.orderWin+'%"></i><i class="sb-red" style="width:'+an.chaosWin+'%"></i></div>'
        +t.order.map(function(p,i){
            var q=t.chaos[i]||{};
            var LANES=['上路','打野','中路','下路','輔助'];
            var laneLabel=(!window.__gameMode||window.__gameMode.features.lanes)
              ?(LANES[i]||''):('對位 '+(i+1));
            var win=window.LolCompanion.laneWinRate(p,q);
            var myLane=!!(window.__myName&&(p.name===window.__myName||q.name===window.__myName));
            return '<div class="ingame-row'+(myLane?' ingame-row-me':'')+'">'
              +card(p)
              +'<div class="ingame-center"><div class="ingame-lane">'+laneLabel+(myLane?' · 你':'')+'</div><div class="ingame-win"><span class="'+(win>50?'win-lead-blue':win<50?'win-trail':'win-even')+'">'+win+'%</span><span class="win-colon"> : </span><span class="'+(win<50?'win-lead-red':win>50?'win-trail':'win-even')+'">'+(100-win)+'%</span></div><div class="ingame-label">目前裝備價值</div><div class="ingame-values"><span style="color:#4da3ff">'+(p.itemValue||0)+'</span> <span class="ingame-vs">vs</span> <span style="color:#ff6b6b">'+(q.itemValue||0)+'</span></div></div>'
              +(q.name?card(q):'<div class="card">—</div>')+'</div>';
          }).join('');
      // Enemy respawn reminder (visible Live Client info)
      window.__deadState=window.__deadState||{};
      var myTeamIsOrder=t.order.some(function(p){return window.__myName&&p.name===window.__myName;});
      var enemies=myTeamIsOrder?t.chaos:t.order;
      enemies.forEach(function(p){
        var was=window.__deadState[p.name];
        if(was&&!p.dead
           &&document.getElementById('tg-companion')
           &&document.getElementById('tg-companion').checked){
          window.__speakBroadcast('敵方'+p.champion+'已復活。');
        }
        window.__deadState[p.name]=p.dead;
      });
      t.order.concat(t.chaos).forEach(function(p){
        var key=keyOf(p);
        if((p.puuid||p.summonerId||p.name)&&!cache[key]){
          cache[key]='loading';
          var url=p.puuid?'/player?puuid='+encodeURIComponent(p.puuid)
            :p.summonerId?'/player?summonerId='+encodeURIComponent(p.summonerId)
            :'/player?name='+encodeURIComponent(p.name);
          window.LolLcu.get(url)
            .then(function(d){ cache[key]=d;
              if(d&&d.error&&!d.summoner&&!d.ranked&&!d.matches){
                setTimeout(function(){ if(cache[key]===d) cache[key]=null; },30000);
              }
              refresh(); })
            .catch(function(){ cache[key]=null; });
        }
      });
    }).catch(function(){ panel.style.display='none'; });
  }
  refresh(); setInterval(refresh, 8000);
})();


// Hands-free voice mode: continuous listening, no window switching.
(function(){
  var home=$('page-home'); if(!home) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px';
  panel.innerHTML='<h3>免切換語音模式</h3>'
   +'<label class="toggle"><span>遊戲中一直聽我說話（不用切換視窗按按鈕）</span>'
   +'<input type="checkbox" id="tg-handsfree"></label>'
   +'<p class="sub">直接講：「打野在上路」「對面下路閃現用了」「安靜」「講重點」「兵線怎麼處理」。麥克風只在本機瀏覽器辨識。</p>'
   +'<div id="hf-status" class="sub"></div>';
  home.insertBefore(panel, home.firstChild.nextSibling);
  var rec=null, on=false;
  function start(){
    var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){ $('hf-status').textContent='此瀏覽器不支援語音辨識，請用 Chrome。'; return; }
    rec=new SR(); rec.lang='zh-TW'; rec.continuous=true; rec.interimResults=false;
    rec.onresult=function(e){
      var t=e.results[e.results.length-1][0].transcript.trim();
      $('hf-status').textContent='聽到：「'+t+'」';
      if(window.__handleVoice) window.__handleVoice(t);
    };
    rec.onend=function(){ if(on){ try{rec.start();}catch(e){} } };
    rec.onerror=function(e){ $('hf-status').textContent='語音辨識：'+e.error; };
    try{ rec.start(); $('hf-status').textContent='聆聽中…直接說話就好。'; }catch(e){}
  }
  $('tg-handsfree').addEventListener('change',function(){
    on=this.checked;
    if(on) start();
    else if(rec){ try{rec.stop();}catch(e){} $('hf-status').textContent='已停止聆聽。'; }
  });
})();


// Layout per user: home = game dynamics only; automation page = toggles;
// settings page = voice/settings. Move panels by title.
(function(){
  var home=$('page-home'), auto=$('page-auto'), settings=$('page-settings');
  if(!home||!auto||!settings) return;
  var autoTitles=['免切換語音模式','鎖定自動設定符文與技能','敵方召喚師技能計時',
    '敵方打野位置追蹤','看小地圖提醒'];
  var setTitles=['語音設定'];
  Array.prototype.slice.call(home.querySelectorAll('details.tool, .card')).forEach(function(el){
    var h=el.querySelector&&el.querySelector('h3, summary');
    if(!h) return;
    var t=h.textContent.trim();
    if(autoTitles.indexOf(t)>=0) auto.appendChild(el);
    else if(setTitles.indexOf(t)>=0){
      // Settings panels show directly: unwrap the collapsed <details>
      // so no stale collapsed title sits above the visible panel.
      var card=el.querySelector&&el.querySelector('.card');
      settings.appendChild(card||el);
      if(card&&el.parentNode) el.parentNode.removeChild(el);
    }
  });
  // Big switches stay on home (game dynamics + status), tools moved out.
  if(!auto.children.length) auto.innerHTML='<div class="card">自動化工具載入中…</div>';
})();


// Champion guide panel on home when locked/selected (generic, no fake winrate).
(function(){
  var home=$('page-home'); if(!home||!window.LolCompanion) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px'; panel.style.display='none';
  panel.innerHTML='<h3>英雄推薦玩法</h3><div id="champ-guide"></div>';
  home.insertBefore(panel, home.firstChild.nextSibling);
  // OP.GG counter data, cached per champion+lane (core also caches 6h).
  // v68: counter data persists in localStorage (6h, like strong picks)
  // so repeat matchups show instantly instead of queueing behind the
  // serialized OP.GG fetches again after every page refresh. Stale
  // entries keep showing while a refresh runs behind them.
  var counterCache={}, counterCacheAt={}, counterFetching={};
  try{
    var savedCounters=JSON.parse(localStorage.getItem('opggCounterCacheV68')||'{}')||{};
    Object.keys(savedCounters).forEach(function(k){
      if(savedCounters[k]&&savedCounters[k].data){
        counterCache[k]=savedCounters[k].data;
        counterCacheAt[k]=savedCounters[k].at||0; } });
  }catch(e){ counterCache={}; }
  function persistCounters(){
    try{
      var keys=Object.keys(counterCache).filter(function(k){return counterCache[k];})
        .sort(function(a,b){return (counterCacheAt[b]||0)-(counterCacheAt[a]||0);})
        .slice(0,60);
      var out={};
      keys.forEach(function(k){ out[k]={data:counterCache[k],at:counterCacheAt[k]||0}; });
      localStorage.setItem('opggCounterCacheV68',JSON.stringify(out));
    }catch(e){}
  }
  function fetchCounter(key,champ,lane){
    if(counterFetching[key]) return;
    counterFetching[key]=true;
    fetch('/opgg/champion?champion='+encodeURIComponent(champ.id)+'&lane='+encodeURIComponent(lane))
      .then(function(r){return r.json();})
      .then(function(x){
        counterFetching[key]=false;
        if(x){ counterCache[key]=x; counterCacheAt[key]=Date.now(); persistCounters(); }
        else if(!counterCache[key]) counterCache[key]=false;
        else counterCacheAt[key]=Date.now()-6*3600*1000+10*60*1000;
        refresh(); if(window.__laneCounterRefresh) window.__laneCounterRefresh(); })
      .catch(function(){
        counterFetching[key]=false;
        if(!counterCache[key]) counterCache[key]=false;
        else counterCacheAt[key]=Date.now()-6*3600*1000+10*60*1000; });
  }
  function counterHtml(champ, lane, otherChamp, compact, side){
    side=side==='mine'?'mine':'theirs';
    var key=champ.id+'|'+lane;
    var d=counterCache[key];
    if(d===undefined||counterFetching[key]&&!d){
      if(d===undefined) counterCache[key]=null;
      fetchCounter(key,champ,lane);
      return compact?'<div class="counter-board counter-placeholder '+side+'"><p class="sub" style="margin:2px 0">'+(side==='mine'?'我方':'敵方')+'優劣勢讀取中…</p></div>':'<p class="sub">讀取 OP.GG 克制資料中…</p>';
    }
    if(d&&Date.now()-(counterCacheAt[key]||0)>6*3600*1000)
      fetchCounter(key,champ,lane);
    if(!d||(!((d.weakAgainstDetail||[]).length)&&!((d.strongAgainstDetail||[]).length)))
      return compact?'<div class="counter-board counter-placeholder '+side+'"><p class="sub" style="margin:2px 0">'+(side==='mine'?'我方':'敵方')+' OP.GG 優劣勢讀不到，不編造數字。</p></div>':'<p class="sub">OP.GG 克制資料讀不到，先看版本強勢推薦；不編造數字。</p>';
    var src='<p class="sub">來源：OP.GG'+(d.patch?'（'+esc(d.patch)+'）':'')+'，取得 '+esc((d.fetchedAt||'').slice(0,16).replace('T',' '))+'</p>';
    if(compact) return counterBoard(d,champ,side);
    if(otherChamp){
      var all=(d.weakAgainstDetail||[]).concat(d.strongAgainstDetail||[]);
      var hit=all.find(function(x){return x.name===otherChamp.id||x.name===otherChamp.name;});
      if(hit) return '<p style="font-size:18px;font-weight:800">OP.GG 對線勝率：'+esc(champ.name)+' 對 '+esc(otherChamp.name)+' '+hit.winRate+'%（'+hit.games+' 場）→ '+esc(otherChamp.name)+' '+(hit.winRate<50?'佔優':'劣勢')+'</p>'+counterBoard(d,champ,side)+src;
      return '<p class="sub">OP.GG 樣本裡沒有 '+esc(otherChamp.name)+' 的直接對線數據，以下為相對優劣勢參考。</p>'+counterBoard(d,champ,side)+src;
    }
    return '<p><strong>'+esc(champ.name)+' 相對優劣勢</strong>（滑鼠移到圖示看名稱）：</p>'+counterBoard(d,champ,side)+src;
  }
  function champByOpggName(name){
    if(!SNAP) return null;
    var norm=function(v){return String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');};
    var alias={wukong:'monkeyking'};
    var key=alias[norm(name)]||norm(name);
    return SNAP.champions.find(function(y){return norm(y.id)===key;})||null;
  }
  function counterIcons(list,cls,metaPrefix){
    // v64: top 3 per side only, name + win rate as small text under
    // the icon (no hover needed); missing icon keeps a ? placeholder
    // so the row never collapses or shifts.
    return (list||[]).slice(0,3).map(function(x){
      var c=champByOpggName(x.name);
      var name=c?c.name:x.name;
      var label=name+'｜'+(metaPrefix||'對方')+'對線勝率 '+x.winRate+'%（'+x.games+' 場）';
      var icon=c
        ? '<span class="counter-icon '+cls+'"><img src="https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/'+c.id+'.png" alt="'+esc(c.name)+'" width="40" height="40" onerror="this.parentNode.classList.add(\'counter-missing\');this.remove()"></span>'
        : '<span class="counter-icon '+cls+' counter-missing" aria-hidden="true"></span>';
      return '<span class="counter-pick" title="'+esc(label)+'" aria-label="'+esc(label)+'">'+icon
        +'<span class="counter-name">'+esc(name)+'</span>'
        +'<span class="counter-meta">'+(metaPrefix||'對方')+' '+x.winRate+'%</span></span>';
    }).join('');
  }
  function counterBoard(d,champ,side){
    // v67: both sides get their own board. OP.GG lists carry THIS
    // champion's lane win rate vs each listed hero: weakAgainst =
    // this champ loses, strongAgainst = this champ wins.
    // Left (mine): good = heroes I beat, bad = heroes that beat me.
    // Right (theirs): good = heroes that beat the enemy (good picks
    // for us), bad = heroes the enemy beats. Meta % is labelled with
    // whose win rate it is so the two boards never confuse.
    var weak=(d.weakAgainstDetail||[]).slice().sort(function(a,b){return a.winRate-b.winRate;});
    var strong=(d.strongAgainstDetail||[]).slice().sort(function(a,b){return b.winRate-a.winRate;});
    var mine=side==='mine';
    var good=mine?strong:weak, bad=mine?weak:strong;
    var prefix=mine?'我方':'對方';
    return '<div class="counter-board '+(mine?'mine':'theirs')+'">'
      +'<div class="counter-title">'+(mine?'我方':'敵方')+' '+esc(champ.name)+' 優劣勢</div>'
      +'<div class="counter-row"><span class="counter-label good">優勢<br><small>'+(mine?'我克制':'克制他')+'</small></span><span class="counter-icons">'+counterIcons(good,'good',prefix)+'</span></div>'
      +'<div class="counter-row"><span class="counter-label bad">劣勢<br><small>'+(mine?'克制我':'被他克制')+'</small></span><span class="counter-icons">'+counterIcons(bad,'bad',prefix)+'</span></div>'
      +'</div>';
  }
  window.__counterHtml=counterHtml;
  window.__counterData=function(champ,lane){
    return counterCache[champ.id+'|'+lane]; };
  function refresh(){
    window.LolLcu.get('/champ-select').then(function(session){
      var byKey={}; if(SNAP)SNAP.champions.forEach(function(c){byKey[String(c.key)]=c;});
      var s=window.LolCompanion.champSelectSummary(session,byKey);
      if(!s) { panel.style.display='none'; return; }
      var me=s.myTeam.find(function(p){return p.isMe;});
      if(!me){ panel.style.display='none'; return; }
      if(!me.championId){
        var posZh={top:'上路',jungle:'打野',middle:'中路',bottom:'下路',utility:'輔助'}[me.position]||'下路';
        panel.style.display='block';
        $('champ-guide').innerHTML='<p>你這局是 <strong>'+posZh+'</strong>，版本強勢推薦（編輯精選，非勝率資料）：</p>'
         +window.LolCompanion.lanePicks(me.position).map(function(n){
           return '<p>• <strong>'+esc(n)+'</strong></p>';}).join('')
         +'<p class="sub">選定英雄後，這裡會換成該英雄的裝備與符文推薦。</p>';
        return;
      }
      var champ=byKey[String(me.championId)];
      var g=window.LolCompanion.guideFor(champ);
      var preset=window.LolCompanion.presetFor(champ);
      panel.style.display='block';
      $('champ-guide').innerHTML='<div style="display:flex;gap:14px;align-items:center">'
       +'<img src="https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/'+champ.id+'.png" width="72" height="72" style="border-radius:12px">'
       +'<div><div style="font-size:24px;font-weight:800">'+esc(champ.name)+' '+esc(champ.title||'')+'</div>'
       +'<div class="sub">'+esc(champ.tags.join(' / '))+'</div></div></div>'
       +guideHtml(champ, me.position||'bottom', g)
       +'<div id="rune-rec" style="border:2px solid #fbbf24;border-radius:10px;padding:10px;margin:10px 0">'
       +'<strong style="font-size:18px">推薦符文</strong> <span class="sub">讀取 OP.GG 真實資料中…</span>'
       +'<div id="rune-rec-body"><p>通用預設：'+esc(preset.name)+'</p></div>'
       +'<button class="btn primary" id="rune-apply">一鍵套用符文＋技能</button> <span id="rune-apply-status" class="sub"></span></div>'
       +'<p><strong>教練提醒：</strong>'+esc(g.tip)+'</p>'
       +'<p class="sub">對位勝率與優劣勢圖示在首頁最上方「選角比對分析」同一區顯示。</p>';
    }).catch(function(){ panel.style.display='none'; });
  }
  refresh(); setInterval(refresh,4000);
})();
// Automation page: Akari-style settings list (original layout).
(function(){
  var auto=$('page-auto'); if(!auto) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px';
  function row(id,title,desc){
    return '<label class="toggle"><span><strong>'+title+'</strong><br><small class="sub">'+desc+'</small></span>'
     +'<input type="checkbox" id="'+id+'"></label>';
  }
  panel.innerHTML='<h3>自動化設定</h3>'
   +row('auto-voice','遊戲中自動語音提醒','小龍/巴龍/預示者 60 秒與 30 秒前播報')
   +row('auto-companion','陪玩教練自動講評','遊戲中即時講評與陪玩互動')
   +'<p class="sub">這兩個開關與首頁/連線頁同步（同一設定）；鎖定自動套符文在下方「鎖定自動設定符文與技能」面板，不重複放開關。自動返回房間、自動按讚、重新配對提醒在下方「自動化功能」面板。</p>';
  auto.insertBefore(panel, auto.firstChild);
  // Wire to the real toggles (live page) and keep both sides in sync.
  var map={'auto-voice':'tg-voice','auto-companion':'tg-companion'};
  Object.keys(map).forEach(function(id){
    var el=$(id), t=$(map[id]); if(!el||!t) return;
    el.checked=t.checked;
    el.addEventListener('change',function(){
      t.checked=el.checked; t.dispatchEvent(new Event('change')); });
    t.addEventListener('change',function(){ el.checked=t.checked; });
  });
})();

// Connection probe (passive, official Live Client only; LCU disabled)
if(window.LolClient){window.LolClient.liveClient().probe().then(function(r){
  var el=$('conn-state');if(el)el.textContent=window.LolClient.STATE_LABELS[r.state]+(r.reason?'（'+r.reason+'）':'');
});}
})();
// Helpers for panels appended after the main IIFE (its $/esc are scoped inside).
var $=function(id){return document.getElementById(id);};
function esc(s){return String(s).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
var D=window.LolData,C=window.LolCoach;


// Layout priority: player info + comp first, switches secondary, sidebar collapsed.
(function(){
  var home=$('page-home'); if(!home) return;
  setTimeout(function(){
    var cards=Array.prototype.slice.call(home.children);
    function find(txt){ return cards.find(function(c){return c.textContent.indexOf(txt)>=0;}); }
    var ingame=find('對戰玩家資訊');
    var cs=find('選角即時狀況');
    var lane=find('選角比對分析');
    var hero=cards.find(function(c){return c.textContent.indexOf('自動接受對局')>=0;})||cards[0];
    [cs,ingame].forEach(function(c){ if(c&&hero) home.insertBefore(c, hero.nextSibling); });
    if(lane) home.insertBefore(lane, home.firstChild);
  },800);
  var nav=document.querySelector('nav');
  if(nav){
    var keep=['首頁','自動化','設定'];
    var btns=Array.prototype.slice.call(nav.querySelectorAll('button'));
    var more=document.createElement('button'); more.textContent='更多工具 ▸';
    var hidden=[];
    btns.forEach(function(b){
      if(keep.indexOf(b.textContent.trim())<0){ b.style.display='none'; hidden.push(b); }
    });
    more.addEventListener('click',function(){
      var show=hidden[0]&&hidden[0].style.display==='none';
      hidden.forEach(function(b){ b.style.display=show?'':'none'; });
      more.textContent=show?'更多工具 ▾':'更多工具 ▸';
    });
    nav.appendChild(more);
  }
})();

// Per-lane matchup + counter icons in ONE area: every lane whose
// enemy has picked shows the advantage/disadvantage icon board right
// under that lane's matchup row (not only Duke's lane, not split
// into a separate panel above/below).
(function(){
  var home=$('page-home'); if(!home) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.id='lane-panel'; panel.style.display='none';
  panel.innerHTML='<h3>選角比對分析 <span id="lane-countdown" style="color:#fbbf24;font-size:16px"></span></h3><div id="lane-matchups"></div>';
  home.insertBefore(panel, home.firstChild);
  var POS=[['top','上路'],['jungle','打野'],['middle','中路'],['bottom','下路'],['utility','輔助']];
  // v63: version-strong recommendations per lane while the enemy has
  // not picked (once they pick, the counter board takes priority).
  // Candidate pool is editorial; Tier / win rate are real OP.GG data
  // via the existing core endpoint (serialized + 6h cache in core).
  // Results also persist in localStorage so later champ selects show
  // instantly with source + fetch time; stale (>6h) refreshes behind.
  var strongCache={};
  try{ strongCache=JSON.parse(localStorage.getItem('opggStrongCacheV63')||'{}')||{}; }catch(e){ strongCache={}; }
  var strongState={}; // key -> undefined loading | record | false unavailable
  var strongWarmRotate=0;
  Object.keys(strongCache).forEach(function(k){
    if(strongCache[k]&&strongCache[k].data) strongState[k]=strongCache[k].data; });
  function strongKey(c,lane){ return c.id+'|'+lane; }
  function fetchStrong(c,lane){
    var key=strongKey(c,lane);
    var hit=strongCache[key];
    var fresh=hit&&hit.at&&(Date.now()-hit.at<6*3600*1000);
    if(fresh||strongState[key]===false) return;
    if(strongState[key]&&strongState[key].__fetching) return;
    if(strongState[key]&&strongState[key].ok&&strongState[key].__session) return;
    if(hit&&hit.data) strongState[key]=Object.assign({__fetching:true},hit.data);
    else strongState[key]={__fetching:true,ok:false};
    fetch('/opgg/champion?champion='+encodeURIComponent(c.id)+'&lane='+encodeURIComponent(lane))
      .then(function(r){return r.json();})
      .then(function(x){
        if(x&&x.ok){
          x.__session=true; strongState[key]=x;
          strongCache[key]={data:x,at:Date.now()};
          try{ localStorage.setItem('opggStrongCacheV63',JSON.stringify(strongCache)); }catch(e){}
        } else if(!(hit&&hit.data)) strongState[key]=false;
        else strongState[key]=hit.data;
        refresh();
      })
      .catch(function(){
        strongState[key]=(hit&&hit.data)?hit.data:false; });
  }
  function strongCandidatesFor(lane){
    var champs=(window.LolSnapshot&&window.LolSnapshot.champions)||[];
    return window.LolCompanion.strongCandidates(lane).map(function(n){
      return champs.find(function(c){return c.name===n;})||null;
    }).filter(Boolean);
  }
  function strongBoard(lane,excluded,title){
    var cands=strongCandidatesFor(lane);
    var dataById={};
    cands.forEach(function(c){
      var st=strongState[strongKey(c,lane)];
      dataById[c.id]=(st&&st.__fetching&&!st.ok)?undefined:st; });
    var rows=window.LolCompanion.rankStrongPicks(cands,dataById,excluded);
    if(!rows.length)
      return '<div class="strong-board"><div class="strong-title">'+esc(title||'版本強勢推薦')+'</div>'
        +'<p class="sub" style="margin:2px 0">候選已被 Ban／選走。</p></div>';
    var anyData=rows.some(function(r){return r.hasData;});
    var anyLoading=rows.some(function(r){return r.loading;});
    var patch=null,at=null;
    rows.forEach(function(r){ if(r.patch)patch=r.patch; if(r.fetchedAt)at=r.fetchedAt; });
    var picks=rows.map(function(r){
      var c=cands.find(function(x){return x.id===r.id;});
      var meta=r.hasData
        ? ((r.tier?('Tier '+esc(r.tier)):'Tier —')
          +(r.winRate!=null?(' · 勝率 '+r.winRate+'%'):''))
        : (r.loading?'OP.GG 讀取中…':'OP.GG 讀不到');
      var label=r.name+'｜'+meta+'（來源 OP.GG）';
      return '<span class="strong-pick" title="'+esc(label)+'" aria-label="'+esc(label)+'">'
        +'<span class="strong-icon"><img src="'+esc((c&&c.icon)||'')+'" alt="'+esc(r.name)+'" width="36" height="36" loading="lazy" onerror="this.parentNode.classList.add(\'strong-missing\');this.remove()"></span>'
        +'<span class="strong-name">'+esc(r.name)+'</span>'
        +'<span class="strong-meta">'+meta+'</span></span>';
    }).join('');
    return '<div class="strong-board"><div class="strong-title">'+esc(title||'版本強勢推薦')
      +'<small>候選編輯精選 · Tier/勝率 OP.GG'
      +(patch?(' '+esc(patch)):'')
      +(at?(' · 取得 '+esc(String(at).slice(0,16).replace('T',' '))):'')
      +'</small></div><div class="strong-picks">'+picks+'</div>'
      +(!anyData&&!anyLoading?'<p class="sub" style="margin:2px 0">OP.GG 數據讀不到，不編造 Tier／勝率。</p>':'')
      +'</div>';
  }
  function refresh(){
    window.LolLcu.get('/champ-select').then(function(session){
      var byKey={}; if(window.LolSnapshot)window.LolSnapshot.champions.forEach(function(c){byKey[String(c.key)]=c;});
      var s=window.LolCompanion.champSelectSummary(session,byKey);
      if(!s||!s.myTeam.length){
        panel.style.display='none';
        // v68: between games, warm the strong-pick cache ONE candidate
        // per cycle so the serialized OP.GG queue stays near-empty and
        // champ select never waits behind 20 prefetch requests for the
        // counter data Duke actually needs in ~10s.
        var warmLane=POS[Math.floor(strongWarmRotate/4)%POS.length];
        var warmCands=strongCandidatesFor(warmLane[0]);
        var warmPick=warmCands[strongWarmRotate%Math.max(warmCands.length,1)];
        strongWarmRotate++;
        if(warmPick) fetchStrong(warmPick,warmLane[0]);
        return; }
      panel.style.display='block';
      var cd=$('lane-countdown');
      if(cd) cd.textContent='· 選角中，剩餘約 '+s.timeLeft+' 秒';
      // v70: non-SR modes have no lanes/counters — show both teams
      // (and the ARAM bench) instead of five fake lane rows.
      var md=window.__gameMode;
      if(md&&md.known&&!md.features.lanes){
        function teamHtml(list,title,color){
          return '<div><h3 style="color:'+color+';margin:6px 0">'+title+'</h3>'
            +(list.filter(function(x){return x.championId;}).map(function(x){
              var c=byKey[String(x.championId)];
              return '<span style="display:inline-block;text-align:center;margin:4px">'
                +(c?'<img width="56" height="56" style="border-radius:10px" src="'+esc(c.icon||'')+'" alt="'+esc(c.name)+'" onerror="this.remove()">':'')
                +'<br><span class="sub">'+esc(x.championName)+(x.isMe?'（你）':'')+'</span></span>';
            }).join('')||'<p class="sub">尚未選出</p>')+'</div>';
        }
        var bench=(session&&session.benchChampions)||[];
        var benchHtml=(md.features.bench&&bench.length)
          ?'<h3 style="margin:8px 0 2px">備選席（可交換）</h3><p>'
            +bench.map(function(b){ var c=byKey[String(b.championId)];
              return esc(c?c.name:('英雄 '+b.championId)); }).join('、')+'</p>'
          :(md.features.bench?'<p class="sub">備選席目前無英雄（或讀不到）。</p>':'');
        $('lane-matchups').innerHTML='<p class="sub">'+esc(md.label)
          +'：無分路對位與 OP.GG 克制，以下為雙方陣容。</p>'
          +teamHtml(s.myTeam,'我方','#4da3ff')
          +teamHtml(s.theirTeam||[],'敵方','#ff6b6b')+benchHtml;
        return;
      }
      var assigned=window.LolCompanion.assignEnemyLanes(s.theirTeam||[]);
      // Champion portrait next to the name so a pick is recognized at a
      // glance without hunting for text (Duke 2026/12/16).
      function champIcon(c,side){
        if(!c) return '<span class="lane-champ-icon lane-champ-empty" title="尚未選角" aria-label="尚未選角">?</span>';
        return '<img class="lane-champ-icon '+side+'" width="80" height="80" style="width:80px;height:80px" src="'+esc(c.icon||'')+'" alt="'+esc(c.name)+'" title="'+esc(c.name)+'" loading="lazy" onerror="this.parentNode.classList.add(\'lane-portrait-missing\');this.remove()">';
      }
      function laneSide(c,side,fallback){
        var name='<span class="lane-champ-name">'+esc(c?c.name:fallback)+'</span>';
        // v60: portrait centred, name centred under it — identical
        // structure both sides (mirror-symmetric, icon position no
        // longer shifts with name length).
        return '<div class="lane-side '+side+'"><div class="lane-portrait">'+champIcon(c,side)+'</div>'+name+'</div>';
      }
      var laneResults=[];
      // Excluded from recommendations: banned or already picked.
      var excluded=(s.myBans||[]).concat(s.theirBans||[])
        .concat(s.myTeam.map(function(x){return x.championName;}))
        .concat((s.theirTeam||[]).map(function(x){return x.championName;}));
      var me=s.myTeam.find(function(x){return x.isMe;});
      // v68: queue Duke's own lane counters FIRST. OP.GG requests are
      // serialized (2s apart) in core, so trigger order is display
      // order; his board must not wait behind other lanes or prefetches.
      if(me&&window.__counterHtml){
        var myMine=s.myTeam.find(function(x){return x.position===me.position&&x.championId;});
        var myTheirs=assigned.find(function(x){return x.position===me.position&&x.championId;});
        var myMc=myMine?byKey[String(myMine.championId)]:null;
        var myTc=myTheirs?byKey[String(myTheirs.championId)]:null;
        if(myTc) window.__counterHtml(myTc,me.position,myMc,true,'theirs');
        if(myMc) window.__counterHtml(myMc,me.position,myTc,true,'mine');
      }
      var rows=POS.map(function(p){
        var mine=s.myTeam.find(function(x){return x.position===p[0];});
        var theirs=assigned.find(function(x){return x.position===p[0]&&x.championId;});
        var mc=(mine&&mine.championId)?byKey[String(mine.championId)]:null;
        var tc=(theirs&&theirs.championId)?byKey[String(theirs.championId)]:null;
        // v67: left AND right both show advantage/disadvantage
        // heroes — each side independently: picked -> that champion's
        // OP.GG counter board; not picked yet -> version-strong
        // recommendations for that side.
        var leftBoard=mc
          ? (window.__counterHtml?window.__counterHtml(mc,p[0],tc,true,'mine')
             :'<p class="sub">我方優劣勢載入中…</p>')
          : strongBoard(p[0],excluded,'我方版本強勢推薦');
        var rightBoard=tc
          ? (window.__counterHtml?window.__counterHtml(tc,p[0],mc,true,'theirs')
             :'<p class="sub">敵方優劣勢載入中…</p>')
          : strongBoard(p[0],excluded,'敵方版本強勢推薦');
        if(!tc)
          return '<div class="lane-matchup lane-with-board" data-lane="'+p[0]+'">'
            +leftBoard
            +'<div class="lane-header">'
            +laneSide(mc,'mine','我方未選')
            +'<div class="lane-center"><div class="lane-name">'+p[1]+'</div>'
            +'<div class="lane-wait">等待對方選角</div></div>'
            +laneSide(null,'theirs','對方未選')
            +'</div>'+rightBoard+'</div>';
        var cdata=window.__counterData?window.__counterData(tc,p[0]):undefined;
        var res=window.LolCompanion.champSelectLaneWin(mc,tc,
          cdata===undefined?null:cdata);
        laneResults.push(res);
        var win=res?Math.round(res.win):null;
        var header='<div class="lane-header">'
          +laneSide(mc,'mine','我方未選')
          +'<div class="lane-center"><div class="lane-name">'+p[1]+'</div>'
          +'<div class="lane-win">'+(win!=null?win+'% : '+(100-win)+'%':'對方已選')+'</div>'
          +(res?'<div class="lane-src">'+esc(res.label)+'</div>':'')+'</div>'
          +laneSide(tc,'theirs','對方未選')
          +(win!=null?'<div class="split-bar" style="grid-column:1/4"><i class="sb-blue" style="width:'+win+'%"></i><i class="sb-red" style="width:'+(100-win)+'%"></i></div>':'')+'</div>';
        return '<div class="lane-matchup lane-with-board" data-lane="'+p[0]+'">'+leftBoard+header+rightBoard+'</div>';
      }).join('');
      // v68: strong-pick prefetch runs after counters are queued and
      // only for Duke's lane during champ select; other lanes use the
      // between-games warm cache (names/icons still show if cold).
      if(me){
        var meTheirs=assigned.find(function(x){return x.position===me.position&&x.championId;});
        var meMine=s.myTeam.find(function(x){return x.position===me.position&&x.championId;});
        if(!(meTheirs&&meMine))
          strongCandidatesFor(me.position).forEach(function(c){
            if(excluded.indexOf(c.name)<0) fetchStrong(c,me.position); });
      }
      var team=window.LolCompanion.teamWinFromLanes(laneResults);
      var mp=team.win;
      $('lane-matchups').innerHTML=rows
        +'<div style="font-size:17px;font-weight:800;margin-top:6px">整個團隊：<span style="color:#4da3ff">我方 '+mp+'%</span> vs <span style="color:#ff6b6b">敵方 '+(100-mp)+'%</span></div>'
        +'<div class="split-bar"><i class="sb-blue" style="width:'+mp+'%"></i><i class="sb-red" style="width:'+(100-mp)+'%"></i></div>'
        +'<p class="sub" style="margin:2px 0">團隊勝率：各路 OP.GG 加權（已計 '+team.known+'/5 路）。</p>';
    }).catch(function(){ panel.style.display='none'; });
  }
  window.__laneCounterRefresh=refresh;
  refresh(); setInterval(refresh,4000);
})();

// Hide demo stat cards on home; normal web font size.
(function(){
  var home=$('page-home'); if(!home) return;
  Array.prototype.slice.call(home.querySelectorAll('.card')).forEach(function(c){
    if(c.textContent.indexOf('示範')>=0 && c.textContent.indexOf('Demo')>=0) c.style.display='none';
    if(c.textContent.indexOf('遊戲狀態')>=0 && c.textContent.indexOf('Live Client 無回應')>=0) c.style.display='none';
  });
})();

// Champ select priority: paired info first, switches last.
(function(){
  var home=$('page-home'); if(!home) return;
  function reorder(){
    var cards=Array.prototype.slice.call(home.children);
    function find(t){ return cards.find(function(c){return c.textContent.indexOf(t)>=0;}); }
    var cs=find('選角即時狀況'), lane=find('選角比對分析');
    var hero=cards.find(function(c){return c.textContent.indexOf('自動接受對局')>=0;})||cards[0];
    if(cs&&hero) home.insertBefore(cs, hero.nextSibling);
    if(lane) home.insertBefore(lane, home.firstChild);
    var quick=home.querySelector('.quick');
    var anchor=find('對戰玩家資訊')||cs||lane||hero;
    if(quick&&anchor&&anchor.nextSibling!==quick)
      home.insertBefore(quick, anchor.nextSibling);
  }
  setTimeout(reorder,1000);
})();


// Nav note: bp/coach/review/matches reachable via 更多工具.
// Champion tier list by lane (editorial, OP.GG-style presentation).
(function(){
  var page=$('page-champions'); if(!page) return;
  var panel=document.createElement('div'); panel.className='card'; panel.id='tier-panel';
  var TIERS={top:[['OP','達瑞斯'],['T1','菲歐拉'],['T2','賈克斯']],
    jungle:[['OP','李星'],['T1','菲艾'],['T2','卡力斯']],
    middle:[['OP','阿璃'],['T1','犽宿'],['T2','奧莉安娜']],
    bottom:[['OP','吉茵珂絲'],['T1','凱莎'],['T2','伊澤瑞爾']],
    utility:[['OP','瑟雷西'],['T1','露璐'],['T2','納帝魯斯']]};
  function render(lane){
    panel.innerHTML='<h3>版本強勢英雄（編輯精選，參考 OP.GG 呈現方式）</h3>'
      +[['top','上路'],['jungle','打野'],['middle','中路'],['bottom','下路'],['utility','輔助']]
        .map(function(p){return '<button class="btn'+(p[0]===lane?' primary':'')+'" data-lane="'+p[0]+'">'+p[1]+'</button>';}).join(' ')
      +TIERS[lane].map(function(t){
        return '<p><strong style="color:#fbbf24">'+t[0]+'</strong> '+esc(t[1])
          +' <a href="https://op.gg/lol/champions" target="_blank" rel="noopener">OP.GG 查看</a></p>';}).join('')
      +'<p class="sub">資訊參考 OP.GG 公開頁面；分級為編輯精選，非即時統計。</p>';
    panel.querySelectorAll('[data-lane]').forEach(function(b){
      b.addEventListener('click',function(){ render(b.dataset.lane); });
    });
  }
  render('bottom');
  function ensureTier(){ if(!document.getElementById('tier-panel'))
    page.insertBefore(panel, page.firstChild); }
  ensureTier(); setInterval(ensureTier,2000);
})();

// Persistent patch panel (version stamp lives in index.html only;
// champion tier list is the switchable panel above — no duplicates).
(function(){
  function ensure(){
    var ip=$('page-database');
    if(ip && !document.getElementById('patch-panel')){
      var q=document.createElement('div'); q.className='card'; q.id='patch-panel';
      q.innerHTML='<h3>本版本 26.24 改版重點（來源 Riot 官方）</h3><p><strong>英雄改動</strong>　變強：阿克尚、艾翁、凱能、妮可、夜曲、藍寶、雷茲、汎、希格斯</p><p>變弱：貝爾薇絲、達瑞斯、艾克、凱莎、雷歐娜、悟空、剎雅</p><p><strong>裝備改動</strong>　冰脈護手（變強）：技能加速 15 → 20</p>';
      ip.insertBefore(q, ip.firstChild);
    }
  }
  ensure(); setInterval(ensure,1500);
})();

// Settings center: only controls with real wiring (theme + emergency stop).
(function(){
  function ensure(){
    var page=$('page-settings'); if(!page||document.getElementById('settings-center')) return;
    var p=document.createElement('div'); p.className='card'; p.id='settings-center';
    p.innerHTML='<p class="emergency-row"><button class="btn emergency-stop" id="set-emergency">緊急停止全部自動化</button> '
      +'<span class="sub" id="set-emergency-msg"></span></p>'
      +'<h3>設定中心</h3>'
      +'<p class="sub">淺色／深色在右上角切換，這裡不重複放。連線和重新連線會自動處理，不用開關。</p>';
    page.insertBefore(p, page.firstChild);
    $('set-emergency').addEventListener('click',function(){
      fetch('/automation/emergency-stop',{method:'POST'}).then(function(){
        $('set-emergency-msg').textContent='已送出緊急停止';
      }).catch(function(){ $('set-emergency-msg').textContent='核心未連接'; });
    });
  }
  ensure(); setInterval(ensure,2000);
})();


// Advanced features & risk management (default off, confirm on first enable).
(function(){
  var WARN='此功能涉及第三方遊戲客戶端介接，可能因Riot Games政策、遊戲版本或介面變更而失效，亦可能存在帳號使用風險。\n\n本軟體並非Riot Games官方產品，無法保證帳號不受處分。\n\n請確認功能用途及相關政策後再決定是否啟用。';
  var FEATURES=[
    {id:'ddragon',name:'英雄/裝備資料',use:'查英雄、裝備、符文',src:'Riot Data Dragon 官方',policy:'官方允許',risk:'green',label:'綠色',status:'可用'},
    {id:'player-cards',name:'玩家資訊卡片',use:'牌位、近場勝率、連勝連敗、曾經同隊',src:'本機客戶端公開欄位',policy:'官方沒明說，保守使用',risk:'yellow',label:'黃色',status:'可用（官方隱藏身分時只顯示匿名玩家，公開後自動更新）'},
    {id:'auto-accept',name:'自動接受對局',use:'排到後延遲自動同意',src:'本機客戶端介接',policy:'官方沒明說，保守使用',risk:'yellow',label:'黃色',status:'可用，預設關閉'},
    {id:'auto-loadout',name:'鎖定後套符文技能',use:'鎖定英雄後套用通用預設',src:'本機客戶端介接',policy:'官方沒明說，保守使用',risk:'orange',label:'橘色',status:'需使用者確認後啟用'},
    {id:'auto-select',name:'自動選/Ban 英雄',use:'依偏好自動預選/禁用',src:'本機客戶端介接',policy:'需要官方額外確認',risk:'orange',label:'橘色',status:'僅偏好建議，不自動執行'},
    {id:'deanonymize',name:'揭露匿名玩家身分',use:'看官方刻意隱藏的玩家是誰',src:'未公開的管道',policy:'不符合官方規定',risk:'red',label:'紅色',status:'禁止啟用，不實作'},
    {id:'opgg-data',name:'OP.GG 數據整合',use:'低頻抓取公開英雄統計（Tier/勝率/選用/Ban）',src:'OP.GG 公開頁面',policy:'官方說明原則不禁止爬取，須標來源、不得過量請求',risk:'yellow',label:'黃色',status:'可用（快取6小時、間隔2秒、失敗降級連結）'}
  ];
  var COLORS={green:'#34d399',yellow:'#fbbf24',orange:'#fb923c',red:'#f87171'};
  function log(msg){ try{ var l=JSON.parse(localStorage.getItem('riskLog')||'[]'); l.push(new Date().toISOString()+' '+msg); localStorage.setItem('riskLog',JSON.stringify(l.slice(-50))); }catch(e){} }
  function ensure(){
    var page=$('page-settings'); if(!page||document.getElementById('risk-panel')) return;
    var p=document.createElement('div'); p.className='card'; p.id='risk-panel';
    p.innerHTML='<h3>進階功能與風險管理</h3>'
      +'<p class="sub">綠色＝官方允許；黃色＝有使用風險；橘色＝官方沒明說，要小心；紅色＝不符合規定，不能開。按了警告確認也不等於官方同意。</p>'
      +FEATURES.map(function(f){
        var dis=f.risk==='red'?' disabled':'';
        return '<div style="border-top:1px solid #333;padding:8px 0">'
          +'<label class="toggle"><span><strong style="color:'+COLORS[f.risk]+'">● '+f.label+'</strong> '+esc(f.name)+'</span>'
          +'<input type="checkbox" data-risk="'+f.id+'"'+dis+'></label>'
          +'<div class="sub">做什麼：'+esc(f.use)+'｜資料從哪來：'+esc(f.src)+'｜官方態度：'+esc(f.policy)+'｜目前：'+esc(f.status)+'</div>'
          +(f.risk==='red'?'':'<button class="btn" data-off="'+f.id+'">立即停用</button>')
          +'</div>';}).join('')
      +'<button class="btn" id="risk-all-off">全部立即停用</button>';
    page.appendChild(p);
    p.querySelectorAll('[data-risk]').forEach(function(c){
      c.checked=localStorage.getItem('risk:'+c.dataset.risk)==='1';
      c.addEventListener('change',function(){
        if(c.checked && localStorage.getItem('riskAck:'+c.dataset.risk)!=='1'){
          if(!confirm(WARN)){ c.checked=false; log('declined '+c.dataset.risk); return; }
          localStorage.setItem('riskAck:'+c.dataset.risk,'1');
        }
        localStorage.setItem('risk:'+c.dataset.risk,c.checked?'1':'0');
        log((c.checked?'enabled ':'disabled ')+c.dataset.risk);
      });
    });
    p.querySelectorAll('[data-off]').forEach(function(b){
      b.addEventListener('click',function(){
        localStorage.setItem('risk:'+b.dataset.off,'0');
        var c=p.querySelector('[data-risk="'+b.dataset.off+'"]'); if(c)c.checked=false;
        log('immediate-off '+b.dataset.off);
      });
    });
    var all=$('risk-all-off');
    if(all) all.addEventListener('click',function(){
      FEATURES.forEach(function(f){ localStorage.setItem('risk:'+f.id,'0'); });
      p.querySelectorAll('[data-risk]').forEach(function(c){ c.checked=false; });
      log('all-off');
    });
  }
  ensure(); setInterval(ensure,2000);
})();


// Batch1 v21: C-class automation backend wiring (default off, risk ack).
(function(){
  var WARN='此功能涉及第三方遊戲客戶端介接，可能因Riot Games政策、遊戲版本或介面變更而失效，亦可能存在帳號使用風險。\n\n本軟體並非Riot Games官方產品，無法保證帳號不受處分。\n\n請確認功能用途及相關政策後再決定是否啟用。';
  var FEATS=[['returnToLobby','自動返回房間','結算後延遲返回房間'],
    ['honor','自動按讚','結算時讚一位隊友'],
    ['preselectSuggestion','預選建議','只顯示建議，不會幫你選角'],
    ['replyTemplate','回覆模板','先預覽，你確認才送出'],
    ['rematchReminder','重新配對提醒','回房間時提醒，你確認才排隊']];
  function post(path,body){
    return fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body||{})}).then(function(r){return r.json();});
  }
  function ensure(){
    var page=$('page-auto'); if(!page||document.getElementById('auto-backend')) return;
    var p=document.createElement('div'); p.className='card'; p.id='auto-backend';
    p.innerHTML='<p class="emergency-row"><button class="btn emergency-stop" id="auto-stop">緊急停止全部自動化</button></p>'
      +'<h3>自動化功能（預設關閉）</h3>'
      +FEATS.map(function(f){
        return '<label class="toggle"><span><strong>'+f[1]+'</strong><br><small class="sub">'+f[2]+'</small></span>'
          +'<input type="checkbox" data-auto="'+f[0]+'"></label>';}).join('')
      +'<div id="auto-status" class="sub">狀態讀取中…</div>'
      +'<div id="rematch-box" style="display:none"><p><strong>要再來一場嗎？</strong></p>'
      +'<button class="btn primary" id="rematch-yes">確認開始配對</button> '
      +'<button class="btn" id="rematch-no">不用</button></div>'
      +'<h4>預選建議（編輯精選，非統計）</h4><div id="preselect-box">'
      +[['top','上路'],['jungle','打野'],['middle','中路'],['bottom','下路'],['utility','輔助']]
        .map(function(l){return '<button class="btn" data-lane2="'+l[0]+'">'+l[1]+'</button>';}).join(' ')
      +'<div id="preselect-out" class="sub"></div></div>'
      +'<h4>回覆模板（人工確認）</h4>'
      +'<select id="reply-tpl"><option value="gg">GG</option><option value="lane">報路</option><option value="wait">稍等</option></select> '
      +'<button class="btn" id="reply-preview">預覽</button> '
      +'<span id="reply-out"></span> <button class="btn" id="reply-copy">複製</button>';
    page.insertBefore(p, page.firstChild);
    p.querySelectorAll('[data-auto]').forEach(function(c){
      c.addEventListener('change',function(){
        if(c.checked && !confirm(WARN)){ c.checked=false; return; }
        post('/automation/config',{feature:c.dataset.auto,enabled:c.checked,ackRisk:true})
          .then(refresh).catch(function(){});
      });
    });
    $('auto-stop').addEventListener('click',function(){
      post('/automation/emergency-stop').then(refresh).catch(function(){});
    });
    $('rematch-yes').addEventListener('click',function(){
      post('/automation/rematch-confirm').then(refresh).catch(function(){});
    });
    $('rematch-no').addEventListener('click',function(){
      post('/automation/rematch-dismiss').then(refresh).catch(function(){});
    });
    p.querySelectorAll('[data-lane2]').forEach(function(b){
      b.addEventListener('click',function(){
        fetch('/automation/preselect?lane='+b.dataset.lane2)
          .then(function(r){return r.json();})
          .then(function(d){ $('preselect-out').textContent=
            d.suggestions.join('、')+'｜'+d.note; }).catch(function(){});
      });
    });
    $('reply-preview').addEventListener('click',function(){
      post('/automation/reply-preview',{templateId:$('reply-tpl').value,vars:{lane:'下路'}})
        .then(function(d){ $('reply-out').textContent=d.text||d.error||''; })
        .catch(function(){});
    });
    $('reply-copy').addEventListener('click',function(){
      if(navigator.clipboard) navigator.clipboard.writeText($('reply-out').textContent);
    });
    function refresh(){
      fetch('/automation/status').then(function(r){return r.json();}).then(function(s){
        p.querySelectorAll('[data-auto]').forEach(function(c){
          c.checked=!!(s.config[c.dataset.auto]&&s.config[c.dataset.auto].enabled); });
        var last=s.log&&s.log[s.log.length-1];
        var phaseZh={None:'大廳',Lobby:'房間',Matchmaking:'排隊中',ReadyCheck:'等你接受',
          ChampSelect:'選角中',GameStart:'遊戲開始',InProgress:'遊戲中',
          PreEndOfGame:'結算中',EndOfGame:'結算畫面',WaitingForStats:'結算中'}[s.phase]||'未連接';
        var featZh={returnToLobby:'自動返回房間',honor:'自動按讚',
          preselectSuggestion:'預選建議',replyTemplate:'回覆模板',
          rematchReminder:'重新配對提醒'};
        $('auto-status').textContent='目前：'+phaseZh
          +(last?'｜最近一次：'+(featZh[last.feature]||'自動化')+' '+(last.result==='ok'?'完成':last.result==='skipped'?'略過':'沒成功'):'');
        $('rematch-box').style.display=s.pendingRematch?'block':'none';
      }).catch(function(){ $('auto-status').textContent='還沒連上遊戲，先開遊戲再回來看。'; });
    }
    refresh(); setInterval(refresh,4000);
  }
  ensure(); setInterval(ensure,2000);
})();

// v22: stream mode, settings backup, player marks, item-set import, diagnostics.
(function(){
  var T=window.LolTools; if(!T) return;
  function download(name,text){
    var a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
    a.download=name; a.click();
    setTimeout(function(){URL.revokeObjectURL(a.href);},500);
  }
  function marks(){ try{return JSON.parse(localStorage.getItem('playerMarks')||'[]');}catch(e){return[];} }
  function ensure(){
    var page=$('page-settings'); if(!page||document.getElementById('tools-v22')) return;
    var p=document.createElement('div'); p.className='card'; p.id='tools-v22';
    p.innerHTML='<h3>工具箱</h3>'
      +'<label class="toggle"><span><strong>串流模式</strong><br><small class="sub">把帳號和玩家名稱變模糊（只影響這個畫面，不影響遊戲）</small></span>'
      +'<input type="checkbox" id="stream-mode"></label>'
      +'<h4>設定備份</h4><button class="btn" id="set-export">匯出設定檔</button> '
      +'<label class="btn">匯入設定<input type="file" id="set-import" accept=".json" style="display:none"></label> '
      +'<span id="set-msg" class="sub"></span>'
      +'<h4>玩家標記</h4><input id="mark-name" placeholder="玩家名稱"> '
      +'<input id="mark-tag" placeholder="標籤（如：常同隊）"> '
      +'<input id="mark-note" placeholder="備註"> '
      +'<button class="btn" id="mark-add">新增/更新</button><div id="mark-list"></div>'
      +'<h4>裝備組匯入</h4><textarea id="itemset-json" rows="4" style="width:100%" placeholder="貼上裝備組內容"></textarea>'
      +'<button class="btn" id="itemset-check">驗證預覽</button> '
      +'<button class="btn" id="itemset-apply">確認匯入到客戶端</button> '
      +'<span id="itemset-msg" class="sub"></span>'
      +'<h4>診斷</h4><button class="btn" id="diag-export">匯出診斷報告（遮罩）</button> '
      +'<span id="diag-msg" class="sub"></span>';
    page.appendChild(p);
    var sm=$('stream-mode');
    sm.checked=localStorage.getItem('set:stream-mode')==='1';
    function applyStream(){
      var st=document.getElementById('stream-style');
      if(sm.checked&&!st){
        st=document.createElement('style'); st.id='stream-style';
        st.textContent='#conn-badge,.player-name{filter:blur(6px)}';
        document.head.appendChild(st);
      } else if(!sm.checked&&st) st.remove();
    }
    sm.addEventListener('change',function(){
      localStorage.setItem('set:stream-mode',sm.checked?'1':'0'); applyStream(); });
    applyStream();
    $('set-export').addEventListener('click',function(){
      var store={}; for(var i=0;i<localStorage.length;i++){
        var k=localStorage.key(i); store[k]=localStorage.getItem(k); }
      download('lol-coach-settings-2026-12-16-72.json',
        JSON.stringify(T.exportSettings(store,'2026-12-16-72'),null,2));
      $('set-msg').textContent='已匯出（不含密碼類資料）';
    });
    $('set-import').addEventListener('change',function(){
      var f=this.files[0]; if(!f) return;
      f.text().then(function(text){
        var v; try{ v=T.validateImport(JSON.parse(text)); }
        catch(e){ v={ok:false,error:'檔案內容看不懂，請確認是匯出的設定檔'}; }
        if(!v.ok){ $('set-msg').textContent=v.error; return; }
        if(!confirm('匯入 '+v.count+' 項設定？將覆蓋現有設定。')) return;
        Object.keys(v.accepted).forEach(function(k){
          localStorage.setItem(k,v.accepted[k]); });
        $('set-msg').textContent='已匯入 '+v.count+' 項'
          +(v.rejected.length?'，拒絕 '+v.rejected.length+' 項':'')+'，重新整理生效';
      });
    });
    function renderMarks(){
      $('mark-list').innerHTML=marks().map(function(m){
        return '<p>'+esc(m.name)+' <strong>'+esc(m.tag)+'</strong> '+esc(m.note)
          +' <button class="btn" data-del-mark="'+esc(m.name)+'">刪除</button></p>';
      }).join('')||'<p class="sub">尚無標記</p>';
      p.querySelectorAll('[data-del-mark]').forEach(function(b){
        b.addEventListener('click',function(){
          localStorage.setItem('playerMarks',
            JSON.stringify(T.removeMark(marks(),b.dataset.delMark)));
          renderMarks(); });
      });
    }
    $('mark-add').addEventListener('click',function(){
      var r=T.upsertMark(marks(),{name:$('mark-name').value,
        tag:$('mark-tag').value,note:$('mark-note').value});
      if(!r.ok){ alert(r.error); return; }
      localStorage.setItem('playerMarks',JSON.stringify(r.marks)); renderMarks();
    });
    renderMarks();
    var parsed=null;
    $('itemset-check').addEventListener('click',function(){
      parsed=T.parseItemSetImport($('itemset-json').value);
      $('itemset-msg').textContent=parsed.ok
        ? '驗證通過：'+parsed.count+' 組，'+parsed.itemSets[0].title
        : parsed.error;
    });
    $('itemset-apply').addEventListener('click',function(){
      if(!parsed||!parsed.ok){ $('itemset-msg').textContent='先驗證預覽'; return; }
      if(!confirm('匯入裝備組到 LOL 客戶端？')) return;
      fetch('/item-set',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({confirmed:true,itemSets:parsed.itemSets})})
        .then(function(r){return r.json();})
        .then(function(d){ $('itemset-msg').textContent=d.ok
          ? '已匯入' : '失敗：'+(d.error||d.reason||'未知'); })
        .catch(function(e){ $('itemset-msg').textContent='失敗：'+e.message; });
    });
    $('diag-export').addEventListener('click',function(){
      fetch('/diagnostics').then(function(r){return r.json();}).then(function(d){
        download('lol-coach-diagnostics.json',
          JSON.stringify(T.maskDiagnostic(d),null,2));
        $('diag-msg').textContent='已匯出（密碼類資料已遮住）';
      }).catch(function(){ $('diag-msg').textContent='核心未連接'; });
    });
  }
  ensure(); setInterval(ensure,2000);
})();

// v23: match stats + replay-style review (local data), loot/friends read-only.
(function(){
  function esc2(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function ensureStats(){
    var page=$('page-matches'); if(!page||!window.LolStats) return;
    var matches=window.__realMatches||[];
    var old=document.getElementById('stats-v23');
    if(old&&(old.dataset.done||!matches.length)) return;
    if(old) old.remove();
    var panel=document.createElement('div'); panel.className='card'; panel.id='stats-v23';
    if(matches.length) panel.dataset.done='1';
    if(!matches.length){
      panel.innerHTML='<h3>對局詳細統計</h3><p class="sub">尚無本地戰績資料，連上客戶端後自動聚合。</p>';
    } else {
      var s=window.LolStats.aggregate(matches);
      var rev=window.LolStats.reviewMatch(matches[0]);
      panel.innerHTML='<h3>對局詳細統計（近 '+s.games+' 場，本地資料）</h3>'
        +'<p>勝率 '+s.winRate+'%（'+s.wins+'勝'+s.losses+'敗）・'+s.streak+s.streakType
        +'・KDA '+s.kda+'（'+s.avgK+'/'+s.avgD+'/'+s.avgA+'）</p>'
        +'<p>補兵 '+s.csPerMin+'/分・經濟 '+s.goldPerMin+'/分・傷害 '+s.damagePerMin+'/分・視野 '+s.visionPerMin+'/分</p>'
        +'<p>常用英雄：'+s.byChampion.slice(0,5).map(function(c){
            return esc2(c.key)+' '+c.games+'場 '+c.winRate+'%';}).join('、')+'</p>'
        +'<p>位置：'+s.byRole.map(function(c){
            return esc2(c.key||'未知')+' '+c.games+'場 '+c.winRate+'%';}).join('、')+'</p>'
        +'<h4>最近一場復盤（'+esc2(rev.championName)+' '+rev.kda+'）</h4>'
        +rev.notes.map(function(t){return '<p>・'+esc2(t)+'</p>';}).join('')
        +'<p class="sub">'+esc2(rev.source)+'；不讀取遊戲重播專屬檔。</p>';
    }
    page.appendChild(panel);
  }
  function ensureLootFriends(){
    var page=$('page-settings'); if(!page||!window.LolStats) return;
    if(document.getElementById('loot-v23')) return;
    var panel=document.createElement('div'); panel.className='card'; panel.id='loot-v23';
    panel.innerHTML='<h3>戰利品／好友（只能看）</h3>'
      +'<p class="sub">只顯示清單，不會分解、升級、邀請或刪除。</p>'
      +'<button class="btn" id="loot-load">讀取戰利品與好友</button>'
      +'<div id="loot-out"></div>';
    page.appendChild(panel);
    panel.querySelector('#loot-load').addEventListener('click',function(){
      var out=panel.querySelector('#loot-out'); out.textContent='讀取中…';
      Promise.all([
        fetch('/loot').then(function(r){return r.json();}).catch(function(){return null;}),
        fetch('/friends').then(function(r){return r.json();}).catch(function(){return null;})
      ]).then(function(res){
        var html='';
        if(Array.isArray(res[0])){
          var l=window.LolStats.summarizeLoot(res[0]);
          html+='<p>戰利品共 '+l.total+' 件（'+l.kinds+' 種）</p>'
            +l.items.slice(0,20).map(function(i){
              return '<p>・'+esc2(i.name)+' ×'+i.count+'</p>';}).join('');
        } else html+='<p class="sub">戰利品讀不到（還沒連上遊戲）</p>';
        if(Array.isArray(res[1])){
          var f=window.LolStats.summarizeFriends(res[1]);
          html+='<p>好友 '+f.total+' 人，在線 '+f.online+' 人</p>'
            +f.names.slice(0,20).map(function(x){
              return '<p>・'+esc2(x.name)+'（'+esc2(x.availability)+'）</p>';}).join('');
        } else html+='<p class="sub">好友讀不到（還沒連上遊戲）</p>';
        out.innerHTML=html;
      });
    });
  }
  ensureStats(); ensureLootFriends();
  setInterval(function(){ ensureStats(); ensureLootFriends(); },2000);
})();


// v24: match filter UI + toolbox expansion (reset/cache/version/diagnose).
(function(){
  function esc2(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function ensureFilter(){
    var page=$('page-matches'); if(!page||!window.LolStats) return;
    var matches=window.__realMatches||[];
    var old=document.getElementById('filter-v24');
    if(old&&(old.dataset.done||!matches.length)) return;
    if(old) old.remove();
    var panel=document.createElement('div'); panel.className='card'; panel.id='filter-v24';
    if(matches.length) panel.dataset.done='1';
    if(!matches.length){
      panel.innerHTML='<h3>戰績篩選</h3><p class="sub">尚無本地戰績資料，連上客戶端後可依英雄／位置／隊列／勝敗篩選。</p>';
      page.appendChild(panel); return;
    }
    function opts(vals,label){
      return '<option value="all">'+label+'</option>'+vals.map(function(v){
        return '<option value="'+esc2(v)+'">'+esc2(v)+'</option>';}).join('');
    }
    panel.innerHTML='<h3>戰績篩選（本地近場資料）</h3>'
      +'<select id="f-champ">'+opts(window.LolStats.distinctValues(matches,'championName'),'全部英雄')+'</select> '
      +'<select id="f-role">'+opts(window.LolStats.distinctValues(matches,'role'),'全部位置')+'</select> '
      +'<select id="f-queue">'+opts(window.LolStats.distinctValues(matches,'queueId'),'全部隊列')+'</select> '
      +'<select id="f-result"><option value="all">勝敗全部</option><option value="W">只看勝場</option><option value="L">只看敗場</option></select> '
      +'<select id="f-limit"><option value="0">不限場數</option><option value="5">近5場</option><option value="10">近10場</option><option value="20">近20場</option></select>'
      +'<div id="filter-out"></div>';
    page.appendChild(panel);
    function render(){
      var sel={champion:panel.querySelector('#f-champ').value,
        role:panel.querySelector('#f-role').value,
        queueId:panel.querySelector('#f-queue').value,
        result:panel.querySelector('#f-result').value,
        limit:panel.querySelector('#f-limit').value};
      var list=window.LolStats.filterMatches(matches,sel);
      var out=panel.querySelector('#filter-out');
      if(!list.length){ out.innerHTML='<p class="sub">符合條件 0 場</p>'; return; }
      var a=window.LolStats.aggregate(list);
      out.innerHTML='<p>符合 '+a.games+' 場・勝率 '+a.winRate+'%（'+a.wins+'勝'+a.losses+'敗）'
        +'・KDA '+a.kda+'・補兵 '+a.csPerMin+'/分・視野 '+a.visionPerMin+'/分</p>'
        +list.slice(0,10).map(function(m){
          return '<p class="sub">'+(m.result==='W'?'勝':'敗')+' '+esc2(m.championName)
            +' '+esc2(m.role||'')+' '+m.k+'/'+m.d+'/'+m.a+'</p>';}).join('');
    }
    panel.querySelectorAll('select').forEach(function(sel){
      sel.addEventListener('change',render); });
    render();
  }
  function ensureToolbox(){
    var page=$('page-settings'); if(!page||!window.LolTools) return;
    if(document.getElementById('tools-v24')) return;
    var T=window.LolTools;
    var p=document.createElement('div'); p.className='card'; p.id='tools-v24';
    p.innerHTML='<h3>更多工具</h3>'
      +'<p class="sub">更新會先檢查來源和內容完整性，不符就不更新。</p>'
      +'<div id="storage-summary" class="sub"></div>'
      +'<h4>連線診斷</h4><button class="btn" id="conn-diag">檢查連線</button> '
      +'<span id="conn-diag-out" class="sub"></span>'
      +'<h4>快取</h4><button class="btn" id="cache-clear">清除暫存資料</button> '
      +'<span id="cache-msg" class="sub"></span>'
      +'<h4>設定重置（只清本軟體設定，不動帳號）</h4>'
      +[['automation','自動化'],['voice','語音'],['risk','風險確認'],['marks','玩家標記'],['ui','介面'],['all','全部設定']]
        .map(function(x){return '<button class="btn" data-reset="'+x[0]+'">重置'+x[1]+'</button> ';}).join('')
      +'<div id="reset-msg" class="sub"></div>';
    page.appendChild(p);
    function store(){ var o={}; for(var i=0;i<localStorage.length;i++){
      var k=localStorage.key(i); o[k]=localStorage.getItem(k); } return o; }
    function summary(){
      var s=T.storageSummary(store());
      p.querySelector('#storage-summary').textContent='這台電腦存了約 '
        +Math.round(s.approxBytes/102.4)/10+' KB（設定 '
        +s.settingsKeys+' 項、暫存資料 '+s.cacheKeys+' 項）';
    }
    summary();
    p.querySelector('#conn-diag').addEventListener('click',function(){
      var out=p.querySelector('#conn-diag-out'); out.textContent='檢查中…';
      fetch('/diagnostics').then(function(r){return r.json();}).then(function(d){
        var ph={None:'大廳',Lobby:'房間',Matchmaking:'排隊中',ReadyCheck:'等你接受',
          ChampSelect:'選角中',GameStart:'遊戲開始',InProgress:'遊戲中',
          PreEndOfGame:'結算中',EndOfGame:'結算畫面'}[d.phase||d.gameflow]||'未知';
        out.textContent='目前：'+ph+'・遊戲'
          +((d.connected||d.lcuConnected)?'已連上':'還沒連上');
      }).catch(function(){ out.textContent='還沒連上（請先開啟助手程式）'; });
    });
    p.querySelector('#cache-clear').addEventListener('click',function(){
      var keys=T.cacheKeys(store());
      keys.forEach(function(k){ localStorage.removeItem(k); });
      p.querySelector('#cache-msg').textContent='已清除 '+keys.length+' 項暫存資料，重新整理後會重新載入';
      summary();
    });
    p.querySelectorAll('[data-reset]').forEach(function(b){
      b.addEventListener('click',function(){
        var keys=T.keysForReset(store(),b.dataset.reset);
        if(!keys.length){ p.querySelector('#reset-msg').textContent='這部分沒有已存的設定'; return; }
        if(!confirm('重置將刪除 '+keys.length+' 項設定，確定？')) return;
        keys.forEach(function(k){ localStorage.removeItem(k); });
        p.querySelector('#reset-msg').textContent='已重置 '+keys.length+' 項，重新整理生效';
        summary();
      });
    });
  }
  ensureFilter(); ensureToolbox();
  setInterval(function(){ ensureFilter(); ensureToolbox(); },2000);
})();

// v25 AI coach personalization panel (local long-term record).
(function(){
  function ensure(){
    var page=$('page-coach'); if(!page||!window.LolPersonal) return;
    if(document.getElementById('personal-panel')) return;
    var P=window.LolPersonal, state=P.load(localStorage);
    var panel=document.createElement('div'); panel.className='card'; panel.id='personal-panel';
    function render(){
      var matches=(window.__realMatches||[]);
      panel.innerHTML='<h3>AI 教練個人化（本地長期紀錄）</h3>'
        +'<p>'+esc(P.personalSummary(state,matches))+'</p>'
        +'<label>主路線 <input id="pp-lane" value="'+esc(state.profile.mainLane)+'"></label> '
        +'<label>目標 <input id="pp-goal" value="'+esc(state.profile.goal)+'"></label> '
        +'<button class="btn" id="pp-save">儲存</button> '
        +'<button class="btn" id="pp-snap">記錄今日快照</button>'
        +P.planWithProgress(state,matches).map(function(x){
          return '<p>'+esc(x.focus)+'｜'+esc(x.drill)+'（已完成 '+x.doneCount+' 天） '
            +'<button class="btn" data-drill="'+esc(x.key)+'">今天完成</button></p>';}).join('')
        +'<p class="sub">紀錄只存本機瀏覽器，不上傳；樣本不足時不下結論。</p>';
      panel.querySelector('#pp-save').onclick=function(){
        state=P.setProfile(state,{mainLane:panel.querySelector('#pp-lane').value,
          goal:panel.querySelector('#pp-goal').value});
        P.save(localStorage,state); render(); };
      panel.querySelector('#pp-snap').onclick=function(){
        state=P.recordSnapshot(state,window.__realMatches||[]);
        P.save(localStorage,state); render(); };
      panel.querySelectorAll('[data-drill]').forEach(function(b){
        b.onclick=function(){ state=P.markDrillDone(state,b.dataset.drill);
          P.save(localStorage,state); render(); }; });
    }
    render(); page.insertBefore(panel,page.firstChild);
  }
  ensure(); setInterval(ensure,2000);
})();


// v26: OP.GG champion data center + settings (low-frequency, cited).
(function(){
  function cfg(k,d){ return localStorage.getItem('opgg:'+k)||d; }
  function counterLine(label,detail,names){
    if(detail&&detail.length) return '<br>'+label+' '+detail.map(function(c){
      return esc(c.name)+(c.winRate!=null?' '+c.winRate+'%':'')
        +(c.games!=null?'（'+c.games+' 場）':'');}).join('、');
    if(names&&names.length) return '<br>'+label+' '+esc(names.join('、'))+'（勝率數字未解析）';
    return '';
  }
  function metaHistory(){
    try{ return JSON.parse(localStorage.getItem('opgg:meta-history')||'[]'); }
    catch(e){ return []; }
  }
  function saveMetaAndRender(d){
    var el=$('opgg-meta-out'); if(!el||!window.LolOpgg) return;
    var snap=window.LolOpgg.metaSnapshot(d);
    if(!snap){ el.textContent=''; return; }
    var hist=window.LolOpgg.mergeMetaHistory(metaHistory(),snap);
    try{ localStorage.setItem('opgg:meta-history',JSON.stringify(hist)); }catch(e){}
    var cmp=window.LolOpgg.compareMetaHistory(hist,window.LolOpgg.metaKey(snap));
    var rows=cmp.entries.slice(-5).map(function(x){
      return esc(x.patch||'?')+' 版｜勝率 '+(x.winRate!=null?x.winRate+'%':'—')
        +'｜選用 '+(x.pickRate!=null?x.pickRate+'%':'—')
        +'｜Ban '+(x.banRate!=null?x.banRate+'%':'—')
        +'｜'+esc(String(x.fetchedAt||'').slice(0,10));}).join('<br>');
    el.innerHTML='<br><strong>Meta 歷史（本地快照，來源 OP.GG）</strong><br>'+rows
      +'<br>'+esc(cmp.note)
      +(cmp.enough?'<br>差值：勝率 '+(cmp.deltas.winRate!=null?(cmp.deltas.winRate>=0?'+':'')+cmp.deltas.winRate+'%':'—')
        +'｜選用 '+(cmp.deltas.pickRate!=null?(cmp.deltas.pickRate>=0?'+':'')+cmp.deltas.pickRate+'%':'—')
        +'｜Ban '+(cmp.deltas.banRate!=null?(cmp.deltas.banRate>=0?'+':'')+cmp.deltas.banRate+'%':'—'):'');
  }
  var auxMode=/[?&]aux=opgg/.test(location.search);
  function ensure(){
    var cp=$('page-champions');
    if(auxMode && !document.getElementById('opgg-aux-root')){
      var layout=document.querySelector('.layout');
      if(layout) layout.style.display='none';
      var root=document.createElement('div'); root.id='opgg-aux-root';
      root.style.cssText='max-width:560px;margin:16px auto;padding:0 12px';
      root.innerHTML='<h2 style="margin:8px 0">OP.GG 輔助視窗</h2>'
        +'<p class="sub">獨立視窗模式（版本 UI 2026-12-16-72）：查英雄數據、克制勝率、搭配與 Meta 歷史。數據來自 OP.GG，低頻請求＋6 小時快取。</p>';
      document.body.appendChild(root);
      cp=root;
    } else if(auxMode){ cp=document.getElementById('opgg-aux-root'); }
    if(cp && !document.getElementById('opgg-panel')){
      var p=document.createElement('div'); p.className='card'; p.id='opgg-panel';
      p.innerHTML='<h3>OP.GG 英雄數據中心</h3>'
        +'<p class="sub">數據來自 OP.GG 公開頁面（官方說明原則不禁止爬取，須標來源、不得過量請求）。快取 6 小時、請求間隔 2 秒；抓不到時降級為來源連結，不編造統計。</p>'
        +'<input id="opgg-champ" placeholder="英雄英文名，如 Jinx" value="'+esc(cfg('champion','Jinx'))+'"> '
        +'<select id="opgg-lane">'+[['top','上路'],['jungle','打野'],['middle','中路'],['bottom','下路'],['utility','輔助']]
          .map(function(l){return '<option value="'+l[0]+'"'+(cfg('lane','bottom')===l[0]?' selected':'')+'>'+l[1]+'</option>';}).join('')+'</select> '
        +'<input id="opgg-region-q" placeholder="伺服器 region（空白預設）" value="'+esc(cfg('region',''))+'" style="width:130px"> '
        +'<input id="opgg-tier-q" placeholder="牌位 tier" value="'+esc(cfg('tier',''))+'" style="width:90px"> '
        +'<input id="opgg-mode-q" placeholder="模式 queue_type" value="'+esc(cfg('mode',''))+'" style="width:110px"> '
        +'<button class="btn primary" id="opgg-go">查詢 OP.GG 數據</button> '
        +'<button class="btn" id="opgg-syn-go">查詢搭配</button> '
        +(auxMode?'':'<button class="btn" id="opgg-aux-open">開啟獨立視窗</button>')
        +'<div id="opgg-out" class="sub">尚未查詢。</div>'
        +'<div id="opgg-syn-out" class="sub"></div>'
        +'<div id="opgg-meta-out" class="sub"></div>';
      cp.insertBefore(p, cp.firstChild);
      $('opgg-go').addEventListener('click',function(){
        var champ=$('opgg-champ').value.trim(), lane=$('opgg-lane').value;
        localStorage.setItem('opgg:champion',champ);
        localStorage.setItem('opgg:lane',lane);
        var out=$('opgg-out'); out.textContent='查詢中（低頻請求）…';
        localStorage.setItem('opgg:region',$('opgg-region-q').value.trim());
        localStorage.setItem('opgg:tier',$('opgg-tier-q').value.trim());
        localStorage.setItem('opgg:mode',$('opgg-mode-q').value.trim());
        fetch('/opgg/champion?champion='+encodeURIComponent(champ)+'&lane='+encodeURIComponent(lane)
          +'&region='+encodeURIComponent(cfg('region',''))+'&tier='+encodeURIComponent(cfg('tier',''))
          +'&mode='+encodeURIComponent(cfg('mode','')))
          .then(function(r){return r.json();})
          .then(function(d){
            if(!d.ok){ out.innerHTML='抓不到數據（'+esc(d.error||'解析失敗')+'）。<a href="'+esc(d.sourceUrl||'https://op.gg/lol/champions')+'" target="_blank" rel="noopener">在 OP.GG 查看</a>（來源：OP.GG）'; return; }
            out.innerHTML='<strong>'+esc(d.champion)+'</strong> '
              +(d.tier?'Tier <strong style="color:#fbbf24">'+esc(d.tier)+'</strong> ':'')
              +(d.patch?'版本 '+esc(d.patch)+' ':'')
              +'勝率 '+(d.winRate!=null?d.winRate+'%':'—')
              +'｜選用率 '+(d.pickRate!=null?d.pickRate+'%':'—')
              +'｜Ban率 '+(d.banRate!=null?d.banRate+'%':'—')
              +(d.sampleGames?'｜樣本（最大組合）'+d.sampleGames+' 場':'')
              +'<br>來源：<a href="'+esc(d.sourceUrl)+'" target="_blank" rel="noopener">OP.GG</a>'
              +'｜取得時間 '+esc(d.fetchedAt||'')+(d.cached?'（快取）':'')+(d.stale?'（舊快取）':'')
              +(d.skillOrder?'<br>技能順序 '+esc(d.skillOrder.order)+'（選用 '+d.skillOrder.pickRate+'%・'+d.skillOrder.games+' 場・勝率 '+d.skillOrder.winRate+'%）':'')
              +(d.spells&&d.spells[0]?'<br>召喚師技能 '+esc(d.spells[0].spellNames.join(' + '))+'（選用 '+d.spells[0].pickRate+'%・勝率 '+d.spells[0].winRate+'%）':'')
              +(d.coreBuilds&&d.coreBuilds[0]?'<br>核心裝備 '+d.coreBuilds.slice(0,3).map(function(b){return esc(b.items.map(function(i){return i.name;}).join(' → '))+'（'+b.pickRate+'%・'+b.games+'場・勝率'+b.winRate+'%）';}).join('；'):'')
              +(d.runes&&d.runes.length?'<br>熱門符文 '+d.runes.slice().sort(function(x,y){return y.pickRate-x.pickRate;}).slice(0,6).map(function(r){return esc(r.name)+' '+r.pickRate+'%';}).join('、'):'')
              +counterLine('弱勢對局（對線勝率）',d.weakAgainstDetail,d.weakAgainst)
              +counterLine('強勢對局（對線勝率）',d.strongAgainstDetail,d.strongAgainst)
              +'<br><button class="btn" id="opgg-apply">一鍵套用 OP.GG 符文＋技能</button> <span id="opgg-apply-status"></span>';
            saveMetaAndRender(d);
            var ab=$('opgg-apply');
            if(ab) ab.addEventListener('click',function(){
              var lo=window.LolOpgg&&window.LolOpgg.buildLoadout(d);
              if(!lo){ $('opgg-apply-status').textContent='符文資料不足，無法套用（不編造）'; return; }
              if(!confirm('套用 OP.GG 符文與召喚師技能？會覆寫目前符文頁。')) return;
              fetch('/apply-loadout',{method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({spell1Id:lo.spell1Id,spell2Id:lo.spell2Id,
                  runePage:{name:lo.name,primaryStyleId:lo.primaryStyleId,
                    subStyleId:lo.subStyleId,selectedPerkIds:lo.selectedPerkIds,current:true}})})
                .then(function(r){return r.json();})
                .then(function(o){ $('opgg-apply-status').textContent=
                  (o.spellsError||o.runesError)?('部分失敗：'+(o.spellsError||'')+' '+(o.runesError||''))
                  :'已套用 OP.GG 配置（來源 OP.GG）'; })
                .catch(function(e){ $('opgg-apply-status').textContent='套用失敗：'+e.message; });
            });
          })
          .catch(function(){ out.innerHTML='核心未連線，無法查詢。<a href="https://op.gg/lol/champions" target="_blank" rel="noopener">在 OP.GG 查看</a>'; });
      });
      var synBtn=$('opgg-syn-go');
      if(synBtn) synBtn.addEventListener('click',function(){
        var champ=$('opgg-champ').value.trim(), lane=$('opgg-lane').value;
        var out=$('opgg-syn-out'); out.textContent='查詢搭配中（另一次低頻請求）…';
        fetch('/opgg/synergies?champion='+encodeURIComponent(champ)+'&lane='+encodeURIComponent(lane)
          +'&region='+encodeURIComponent(cfg('region',''))+'&tier='+encodeURIComponent(cfg('tier',''))
          +'&mode='+encodeURIComponent(cfg('mode','')))
          .then(function(r){return r.json();})
          .then(function(d){
            if(!d.ok){ out.innerHTML='搭配抓不到（'+esc(d.error||'解析失敗')+'）。<a href="'+esc(d.sourceUrl||'https://op.gg/lol/champions')+'" target="_blank" rel="noopener">在 OP.GG 查看搭配</a>（來源：OP.GG）'; return; }
            var laneZh={top:'上路',jungle:'打野',middle:'中路',bottom:'下路',support:'輔助'};
            out.innerHTML='<br><strong>英雄搭配</strong>'+(d.patch?'（版本 '+esc(d.patch)+'）':'')
              +Object.keys(d.synergies).map(function(k){
                return '<br>配'+laneZh[k]+'：'+d.synergies[k].map(function(r){
                  return esc(r.name)+' 勝率 '+r.winRate+'%（選用 '+r.pickRate+'%・'+r.games+' 場）';
                }).join('、');}).join('')
              +'<br>來源：<a href="'+esc(d.sourceUrl)+'" target="_blank" rel="noopener">OP.GG</a>'
              +'｜取得時間 '+esc(d.fetchedAt||'')+(d.cached?'（快取）':'')+(d.stale?'（舊快取）':'');
          })
          .catch(function(){ out.innerHTML='核心未連線，無法查詢搭配。<a href="https://op.gg/lol/champions" target="_blank" rel="noopener">在 OP.GG 查看</a>'; });
      });
      var auxBtn=$('opgg-aux-open');
      if(auxBtn) auxBtn.addEventListener('click',function(){
        window.open('/?aux=opgg','lol-opgg-aux','width=560,height=820');
      });
      if(auxMode) $('opgg-go').click();
    }
    var sp=$('page-settings');
    if(!auxMode && sp && !document.getElementById('opgg-settings')){
      var s=document.createElement('div'); s.className='card'; s.id='opgg-settings';
      s.innerHTML='<h3>OP.GG 數據來源設定</h3>'
        +'<label class="toggle"><span>預設伺服器（留空＝OP.GG 預設）</span><input id="opgg-region" value="'+esc(cfg('region',''))+'"></label>'
        +'<label class="toggle"><span>預設牌位（留空＝預設）</span><input id="opgg-tier" value="'+esc(cfg('tier',''))+'"></label>'
        +'<p><button class="btn" id="opgg-clear">清除 OP.GG 暫存資料</button></p>'
        +'<p class="sub">資料存 6 小時、慢慢查不造成負擔；不繞過登入或限制。來源：OP.GG 官方說明。</p>';
      sp.appendChild(s);
      $('opgg-region').addEventListener('change',function(){ localStorage.setItem('opgg:region',this.value.trim()); });
      $('opgg-tier').addEventListener('change',function(){ localStorage.setItem('opgg:tier',this.value.trim()); });
      $('opgg-clear').addEventListener('click',function(){
        fetch('/opgg/champion?clearCache=1').catch(function(){});
      });
    }
  }
  ensure(); setInterval(ensure,2000);
})();

// Rune recommendation: OP.GG real data first, labelled source.
(function(){
  var lastChamp='';
  setInterval(function(){
    var body=$('rune-rec-body'); if(!body) return;
    var title=document.querySelector('#champ-guide strong');
    var champName=(document.querySelector('#champ-guide div div')||{}).textContent||'';
    var key=champName.split(' ')[0];
    if(!key||key===lastChamp) return; lastChamp=key;
    fetch('/opgg/champion?champion='+encodeURIComponent(key)+'&lane=bottom')
      .then(function(r){return r.json();}).then(function(d){
        if(d&&d.runes&&d.runes.length){
          body.innerHTML='<p>來源：OP.GG（'+esc(d.patch||'')+'，取得 '+esc((d.fetchedAt||'').slice(0,16).replace('T',' '))+'）</p>'
            +'<p>'+d.runes.slice().sort(function(x,y){return y.pickRate-x.pickRate;}).slice(0,6)
              .map(function(r){return esc(r.name)+' '+r.pickRate+'%';}).join('、')+'</p>'
            +(d.spells&&d.spells.length?'<p>召喚師技能：'+esc(d.spells[0].name||'')+'</p>':'');
          window.__opggRunes=d;
        } else {
          body.innerHTML='<p class="sub">OP.GG 資料讀不到，先用通用預設；不編造數字。</p>';
        }
      }).catch(function(){ body.innerHTML='<p class="sub">OP.GG 資料讀不到，先用通用預設。</p>'; });
    var btn=$('rune-apply');
    if(btn&&!btn.__wired){ btn.__wired=1;
      btn.addEventListener('click',function(){
        var st=$('rune-apply-status'); st.textContent='套用中…';
        fetch('/apply-loadout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({})})
          .then(function(r){return r.json();}).then(function(o){
            st.textContent=(o.spellsError||o.runesError)?'部分失敗，請在選角手動確認':'已套用，請在選角畫面確認';
          }).catch(function(){ st.textContent='套用失敗，請手動設定'; });
      });
    }
  },2000);
})();

// v66 settings/automation tidy: every checkbox toggle gets the same
// 開/關 pill (synced even when changed programmatically), and any
// change on the settings/automation pages shows a 已儲存 toast so
// silent saves (voice, OP.GG defaults, marks...) give feedback.
(function(){
  var toast=null, toastTimer=null;
  function showSaved(){
    if(!toast){
      toast=document.createElement('div'); toast.id='saved-toast';
      toast.textContent='已儲存'; document.body.appendChild(toast);
    }
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer=setTimeout(function(){ toast.classList.remove('show'); },1400);
  }
  function decorate(){
    ['page-settings','page-auto'].forEach(function(pid){
      var page=$(pid); if(!page) return;
      page.querySelectorAll('label.toggle input[type="checkbox"]').forEach(function(c){
        var pill=c.parentNode.querySelector('.toggle-state');
        if(!pill){
          pill=document.createElement('span'); pill.className='toggle-state';
          c.parentNode.insertBefore(pill,c);
        }
        pill.textContent=c.checked?'開':'關';
        pill.classList.toggle('on',!!c.checked);
      });
    });
  }
  ['page-settings','page-auto'].forEach(function(pid){
    var page=$(pid); if(!page) return;
    page.addEventListener('change',function(e){
      decorate();
      if(e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) showSaved();
    });
  });
  decorate(); setInterval(decorate,1500);
})();


// Augment recommendations (v71): Arena / ARAM-Mayhem priority.
// Riot official: both modes have NO runes -- augments replace them
// (some augments are former keystones). Data: OP.GG mode pages via
// the core provider (serialized, 2s interval, 6h cache, cited).
// Shown in champ select and in game; includes an in-game choice
// ranker: type the augment names on screen, get them sorted by
// OP.GG rank. The game does not expose augment options through any
// official API, so options are never auto-read or invented.
(function(){
  var home=$('page-home'); if(!home||!window.LolLcu) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.id='augment-panel'; panel.style.display='none';
  panel.style.marginBottom='14px';
  // v72: Duke's 大亂鬥 = 海克斯大亂鬥 (ARAM Mayhem); augment choice is
  // the whole point of the mode, so the panel goes first on home.
  home.insertBefore(panel, home.firstChild);
  var cache={}, loading={}, lastSig='';
  try{ cache=JSON.parse(localStorage.getItem('augmentCacheV71')||'{}')||{}; }
  catch(e){ cache={}; }
  function snap(){ return window.LolSnapshot||null; }
  function champById(id){
    var S=snap(); if(!S||!id) return null;
    return S.champions.find(function(c){return c.id===id;})||null;
  }
  function champByKey(key){
    var S=snap(); if(!S||!key) return null;
    return S.champions.find(function(c){return String(c.key)===String(key);})||null;
  }
  function itemZh(it){
    var S=snap();
    if(S&&S.items){ var hit=S.items.find(function(x){
      return String(x.id)===String(it.id); }); if(hit) return hit.name; }
    return it.name;
  }
  function fetchData(champ,mode){
    var key=mode+'|'+champ.id, hit=cache[key];
    if(hit&&Date.now()-hit.at<6*3600*1000) return hit.data;
    if(loading[key]) return undefined;
    loading[key]=1;
    fetch('/opgg/champion?champion='+encodeURIComponent(champ.id)
        +'&mode='+encodeURIComponent(mode))
      .then(function(r){return r.json();})
      .then(function(d){
        delete loading[key];
        // Old core (not restarted since update) answers with the SR
        // page; never present that as augment-mode data.
        if(!d||!Array.isArray(d.augments)
           ||String(d.sourceUrl||'').indexOf('/modes/')<0){
          cache[key]={at:Date.now(),data:{coreStale:true,
            sourceUrl:'https://op.gg/lol/modes/'
              +(mode==='arena'?'arena':'aram-mayhem')+'/'
              +champ.id.toLowerCase()+'/build'}};
        } else {
          cache[key]={at:Date.now(),data:d};
        }
        try{ localStorage.setItem('augmentCacheV71',JSON.stringify(cache)); }
        catch(e){}
        lastSig=''; tick();
      })
      .catch(function(){ delete loading[key];
        cache[key]={at:Date.now()-5*3600*1000,data:false}; lastSig=''; tick(); });
    return undefined;
  }
  function augIcon(a,mode){
    var kind=mode==='arena'?'augment':'aram-augment';
    return '<img src="https://opgg-static.akamaized.net/meta/images/lol/latest/'
      +kind+'/'+esc(a.id)+'.png" width="40" height="40" '
      +'style="border-radius:8px;vertical-align:middle" alt="" '
      +'onerror="this.remove()"> ';
  }
  function render(champ,mode,phase){
    var label=mode==='arena'?'競技場大亂鬥':'海克斯大亂鬥';
    var head='<h3 style="margin:0">'+label+' · 增幅推薦'
      +(champ?' · '+esc(champ.name):'')+'</h3>'
      +'<p class="sub" style="margin:4px 0 8px">官方設定：此模式<b>沒有符文</b>，'
      +'增幅取代符文（部分增幅就是加強版基石符文）。增幅分銀／金／稜鏡三級，'
      +'出現時優先對照下面排名。</p>';
    if(!champ){
      panel.innerHTML=head+'<p class="sub">選定英雄後，這裡會顯示該英雄的 '
        +'OP.GG 增幅推薦排名（選角與遊戲中都看得到）。</p>';
      return;
    }
    var d=fetchData(champ,mode);
    var icon='<img src="https://ddragon.leagueoflegends.com/cdn/'
      +((snap()&&snap().version)||'16.24.1')+'/img/champion/'+champ.id
      +'.png" width="56" height="56" style="border-radius:10px;'
      +'vertical-align:middle;margin-right:10px" onerror="this.remove()">';
    if(d===undefined){
      panel.innerHTML=head+'<div>'+icon+'<strong style="font-size:20px">'
        +esc(champ.name)+'</strong></div>'
        +'<p class="sub">讀取 OP.GG 增幅資料中（低頻請求，稍等幾秒）…</p>';
      return;
    }
    if(!d){
      panel.innerHTML=head+'<p class="sub">OP.GG 增幅資料讀不到，不編造排名。'
        +'可點來源查看：<a href="https://op.gg/lol/modes/'
        +(mode==='arena'?'arena':'aram-mayhem')+'/'
        +champ.id.toLowerCase()+'/build" target="_blank" rel="noopener">'
        +'OP.GG '+esc(champ.name)+'</a></p>';
      return;
    }
    if(d.coreStale){
      panel.innerHTML=head+'<p class="sub">增幅資料需要重開核心才會啟用：'
        +'關閉黑色視窗，再雙擊 start-coach.bat（不用下載 ZIP）。'
        +'先看來源：<a href="'+esc(d.sourceUrl)+'" target="_blank" '
        +'rel="noopener">OP.GG 增幅頁</a></p>';
      return;
    }
    var meta=[];
    if(d.tier) meta.push(d.tier+' Tier');
    if(d.avgPlace!=null) meta.push('平均名次 '+d.avgPlace);
    if(d.firstPlaceRate!=null) meta.push('第一名率 '+d.firstPlaceRate+'%');
    if(d.winRate!=null) meta.push('勝率 '+d.winRate+'%');
    if(d.pickRate!=null) meta.push('選用率 '+d.pickRate+'%');
    // Mayhem build page lists a top-10 (verified Singed 2026/12/16);
    // show all of it. Arena rows carry stats, top 8 is enough there.
    var augs=(d.augments||[]).slice(0,mode==='mayhem'?10:8);
    var augHtml=augs.length
      ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px">'
        +augs.map(function(a,i){
          return '<div class="card" style="padding:8px 10px">'
            +'<span style="font-size:20px;font-weight:800;color:var(--accent)">'
            +(i+1)+'</span> '+augIcon(a,mode)
            +'<strong>'+esc(a.name)+'</strong>'
            +(a.pickRate!=null
              ?'<div class="sub">選用率 '+a.pickRate+'%'
                +(a.games?' · '+a.games.toLocaleString()+' 場':'')
                +(a.winRate!=null?' · 勝率 '+a.winRate+'%':'')+'</div>'
              :'<div class="sub">OP.GG 推薦順序（該頁未公布選用率）</div>')
            +'</div>';
        }).join('')+'</div>'
      : '<p class="sub">OP.GG 未解析到增幅排名，不編造。點下方來源查看。</p>';
    var extra=[];
    if(d.skillOrder){
      var counts={};
      d.skillOrder.order.split(' ').forEach(function(k){
        counts[k]=(counts[k]||0)+1; });
      var ranked=['Q','W','E'].sort(function(a,b){
        return (counts[b]||0)-(counts[a]||0); });
      extra.push('<strong>技能加點</strong> 主 '+ranked[0]+' 副 '+ranked[1]
        +'（選用率 '+d.skillOrder.pickRate+'%）');
    }
    if(d.prismItems&&d.prismItems.length)
      extra.push('<strong>稜鏡裝備</strong> '+d.prismItems.slice(0,3)
        .map(function(it){return esc(itemZh(it))+' '+it.pickRate+'%';})
        .join('、'));
    if(d.coreBuilds&&d.coreBuilds[0])
      extra.push('<strong>核心裝備</strong> '+d.coreBuilds[0].items
        .map(function(it){return esc(itemZh(it));}).join('＋')
        +'（選用率 '+d.coreBuilds[0].pickRate+'%）');
    if(d.bootsList&&d.bootsList[0])
      extra.push('<strong>鞋子</strong> '+esc(itemZh(d.bootsList[0]))
        +' '+d.bootsList[0].pickRate+'%');
    panel.innerHTML=head
      +'<div>'+icon+'<strong style="font-size:20px">'+esc(champ.name)
      +'</strong> <span class="sub">'+esc(meta.join(' · '))+'</span></div>'
      +'<h4 style="margin:10px 0 6px">增幅優先順序（OP.GG 排名）</h4>'
      +augHtml
      +(extra.length?'<p style="margin:10px 0 0">'+extra.join('<br>')+'</p>':'')
      +'<div style="margin-top:12px"><strong>不知道選哪個？</strong> '
      +'<span class="sub">把畫面上 3 個增幅的英文名稱打進來（逗號分隔），'
      +'馬上幫你排序：</span><br>'
      +'<input id="aug-choice-input" placeholder="例：Dual Wield, Firebrand, Mystic Punch" '
      +'style="width:min(520px,90%);margin-top:6px"> '
      +'<button class="btn primary" id="aug-choice-go">排序推薦</button>'
      +'<div id="aug-choice-out" style="margin-top:8px"></div></div>'
      +'<p class="sub" style="margin-top:10px">來源：<a href="'
      +esc(d.sourceUrl||'https://op.gg')+'" target="_blank" rel="noopener">'
      +'OP.GG</a>'+(d.patch?'（Patch '+esc(d.patch)+'）':'')
      +'，取得 '+esc((d.fetchedAt||'').slice(0,16).replace('T',' '))
      +'。增幅選項遊戲不提供官方讀取，排序以你輸入的名稱對照 OP.GG 排名。</p>';
    var input=$('aug-choice-input'), out=$('aug-choice-out');
    function rank(){
      if(!input||!out||!window.LolOpgg) return;
      var rows=window.LolOpgg.rankAugmentChoices(d.augments||[],input.value);
      if(!rows.length){ out.innerHTML=''; return; }
      out.innerHTML=rows.map(function(r,i){
        return '<div style="font-size:'+(i===0?'19':'16')+'px;'
          +(i===0?'font-weight:800':'')+'">'
          +(i===0?'推薦選：':'　次選：')+esc(r.match||r.input)
          +(r.rank!=null
            ?' <span class="sub">OP.GG 第 '+r.rank+' 名'
              +(r.pickRate!=null?' · 選用率 '+r.pickRate+'%':'')
              +(r.games?' · '+r.games.toLocaleString()+' 場':'')+'</span>'
            :' <span class="sub">未進 OP.GG 前 '
              +((d.augments||[]).length)+' 名（無數據，不編造）</span>')
          +'</div>';
      }).join('');
    }
    if(input){ input.addEventListener('input',rank);
      input.addEventListener('keydown',function(e){
        if(e.key==='Enter') rank(); }); }
    var go=$('aug-choice-go'); if(go) go.addEventListener('click',rank);
  }
  function myChampFromLive(live){
    if(!live||!live.activePlayer||!Array.isArray(live.allPlayers)) return null;
    var myName=live.activePlayer.riotIdGameName||live.activePlayer.summonerName;
    var me=live.allPlayers.find(function(p){
      return p.riotIdGameName===myName||p.summonerName===myName; });
    if(!me) return null;
    var raw=String(me.rawChampionName||'');
    var id=raw.indexOf('_')>=0?raw.slice(raw.lastIndexOf('_')+1):raw;
    return champById(id)||(snap()&&snap().champions.find(function(c){
      return c.name===me.championName; }))||null;
  }
  function tick(){
    var m=window.__gameMode;
    if(!m||!m.known||(m.id!=='arena'&&m.id!=='mayhem')){
      panel.style.display='none'; lastSig=''; return;
    }
    window.LolLcu.get('/status').then(function(st){
      var phase=st&&st.connected?st.phase:null;
      var show=['Lobby','Matchmaking','ReadyCheck','ChampSelect',
        'GameStart','InProgress'].indexOf(phase)>=0;
      if(!show){ panel.style.display='none'; lastSig=''; return; }
      panel.style.display='block';
      var champP;
      if(phase==='ChampSelect'){
        champP=window.LolLcu.get('/champ-select').then(function(session){
          var me=(session.myTeam||[]).find(function(p){
            return p.cellId===session.localPlayerCellId; });
          return me?champByKey(me.championId):null;
        }).catch(function(){ return null; });
      } else if(phase==='InProgress'||phase==='GameStart'){
        champP=window.LolLcu.get('/live').then(myChampFromLive)
          .catch(function(){ return null; });
      } else champP=Promise.resolve(null);
      champP.then(function(champ){
        var key=champ?(m.id+'|'+champ.id):'';
        var dataState=!champ?'none'
          :(cache[key]?(cache[key].data?'data':'fail'):'loading');
        var sig=m.id+'|'+(champ?champ.id:'-')+'|'+dataState;
        if(sig===lastSig) return; // keep choice input untouched
        lastSig=sig;
        render(champ,m.id,phase);
      });
    }).catch(function(){ panel.style.display='none'; });
  }
  tick(); setInterval(tick,3000);
})();


// Anonymous online-presence count (v72, Duke authorized free cloud
// counting): random anonymous id heartbeat via free public MQTT
// brokers (see src/client.js presence notes). Header badge shows
// 約 X 人; failure shows 暫時讀不到, never a made-up number.
// Settings toggle can turn it off (stops heartbeat + disconnects).
// The count itself is hidden from normal users (see render()).
(function(){
  var P=window.LolClient&&window.LolClient.presence;
  var badge=$('presence-badge'); if(!P||!badge) return;
  var cfg=P.config, tracker=P.createTracker(cfg.windowMs);
  var ws=null, connected=false, brokerIdx=0, retryMs=5000;
  var timers=[], stopped=false;
  function anonId(){
    try{
      var id=localStorage.getItem('presenceAnonId')||'';
      if(!P.ANON_ID_RE.test(id)){
        var bytes=new Uint8Array(12);
        if(window.crypto&&crypto.getRandomValues)
          crypto.getRandomValues(bytes);
        else for(var i=0;i<bytes.length;i++)
          bytes[i]=Math.floor(Math.random()*256);
        id=Array.prototype.map.call(bytes,function(b){
          return ('0'+b.toString(16)).slice(-2); }).join('');
        localStorage.setItem('presenceAnonId',id);
      }
      return id;
    }catch(e){ return 'anon'+Math.random().toString(36).slice(2,18); }
  }
  var myId=anonId();
  function optedOut(){
    try{ return localStorage.getItem('presenceOptOut')==='1'; }
    catch(e){ return false; }
  }
  // Count is NOT shown publicly: only Duke sees it, via a hidden
  // gesture (click version stamp 5x, or Ctrl+Shift+O). Reveal state
  // persists on his machine only; same gesture hides it again.
  // This is concealment, not access control -- anyone reading the
  // app code could find the gesture, but normal users never see it.
  function adminShown(){
    try{ return localStorage.getItem('presenceAdmin')==='1'; }
    catch(e){ return false; }
  }
  function render(){
    if(!adminShown()){ badge.style.display='none'; return; }
    badge.style.display='';
    if(optedOut()){ badge.textContent='即時在線：已關閉'; return; }
    if(!connected){ badge.textContent='即時在線：暫時讀不到'; return; }
    badge.textContent='即時在線：約 '+tracker.count(Date.now())+' 人';
  }
  function toggleAdmin(){
    try{ localStorage.setItem('presenceAdmin',adminShown()?'0':'1'); }
    catch(e){}
    render();
  }
  (function(){
    var stamp=$('version-stamp'), clicks=0, clickTimer=null;
    if(stamp) stamp.addEventListener('click',function(){
      clicks++; clearTimeout(clickTimer);
      clickTimer=setTimeout(function(){ clicks=0; },2000);
      if(clicks>=5){ clicks=0; toggleAdmin(); }
    });
    document.addEventListener('keydown',function(e){
      if(e.ctrlKey&&e.shiftKey&&(e.key==='O'||e.key==='o')){
        e.preventDefault(); toggleAdmin();
      }
    });
  })();
  function clearTimers(){ timers.forEach(clearInterval); timers=[]; }
  function heartbeat(){
    if(!ws||ws.readyState!==1) return;
    try{
      ws.send(P.mqtt.publish(cfg.topic,P.payload(myId)));
      tracker.note(myId,Date.now()); render();
    }catch(e){}
  }
  function connect(){
    if(stopped||optedOut()){ render(); return; }
    var url=cfg.brokers[brokerIdx%cfg.brokers.length];
    var decoder=P.mqtt.createDecoder();
    try{ ws=new WebSocket(url,'mqtt'); }catch(e){ scheduleRetry(); return; }
    ws.binaryType='arraybuffer';
    ws.onopen=function(){
      try{ ws.send(P.mqtt.connect('lc-'+myId.slice(0,16),
        cfg.keepAliveSec)); }catch(e){}
    };
    ws.onmessage=function(ev){
      var packets=decoder.feed(new Uint8Array(ev.data));
      packets.forEach(function(pkt){
        if(pkt.type===2){ // CONNACK
          if(pkt.returnCode!==0){ try{ws.close();}catch(e){} return; }
          connected=true; retryMs=5000;
          try{ ws.send(P.mqtt.subscribe(1,cfg.topic)); }catch(e){}
          heartbeat();
          clearTimers();
          timers.push(setInterval(heartbeat,cfg.heartbeatMs));
          timers.push(setInterval(function(){
            if(ws&&ws.readyState===1){
              try{ ws.send(P.mqtt.ping()); }catch(e){}
            }
            render();
          },30000));
          timers.push(setInterval(render,5000));
          render();
        } else if(pkt.type===3&&pkt.topic===cfg.topic){
          var id=P.parsePayload(pkt.payload);
          if(id){ tracker.note(id,Date.now()); render(); }
        }
      });
    };
    ws.onclose=function(){
      connected=false; clearTimers(); render();
      if(!stopped&&!optedOut()) scheduleRetry();
    };
    ws.onerror=function(){ try{ws.close();}catch(e){} };
  }
  function scheduleRetry(){
    brokerIdx++; // alternate EMQX / HiveMQ on failure
    setTimeout(connect,retryMs);
    retryMs=Math.min(retryMs*2,60000);
  }
  function stop(){
    stopped=true; connected=false; clearTimers();
    if(ws){ try{ ws.send(P.mqtt.disconnect()); }catch(e){}
      try{ ws.close(); }catch(e){} ws=null; }
    render();
  }
  function start(){ stopped=false; retryMs=5000; connect(); }
  window.addEventListener('beforeunload',function(){
    if(ws){ try{ ws.send(P.mqtt.disconnect()); }catch(e){} }
  });
  // Settings opt-out toggle (privacy: heartbeat is anonymous, but
  // the user can always turn it off).
  (function(){
    var page=$('page-settings'); if(!page) return;
    var card=document.createElement('div');
    card.className='card'; card.id='presence-settings';
    card.innerHTML='<h3>匿名使用統計</h3>'
      +'<p class="sub">只送一組隨機匿名編號的心跳，不傳帳號、英雄或'
      +'遊戲資料；服務商看得到連線 IP（任何連網都一樣）。'
      +'關閉後立即停止心跳。</p>'
      +'<label class="toggle"><input type="checkbox" '
      +'id="presence-toggle"> 匿名使用統計（心跳）</label>';
    page.appendChild(card);
    var toggle=$('presence-toggle');
    if(toggle){
      toggle.checked=!optedOut();
      toggle.addEventListener('change',function(){
        try{ localStorage.setItem('presenceOptOut',
          toggle.checked?'0':'1'); }catch(e){}
        if(toggle.checked) start(); else stop();
      });
    }
  })();
  if(optedOut()) render(); else start();
})();
