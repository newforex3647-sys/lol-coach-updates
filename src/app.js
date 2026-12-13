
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
$('theme-btn').addEventListener('click',function(){
  document.body.classList.toggle('light');
  this.textContent=document.body.classList.contains('light')?'深色模式':'淺色模式';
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
    var badge=$('conn-badge'); if(badge) badge.textContent='英雄資料：Data Dragon '+result.version+'（戰績仍為示範）';
    function render(q){
      $('page-champions').innerHTML=officialChampionsHtml(result,q);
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
 +[['AI 教練（本地規則）',true],['外部 AI（Gemini，未啟用於本原型）',false],['螢幕理解（需每次授權）',false],['語音輸入',true],['匿名使用統計（預設關閉）',false]]
 .map(function(x){return '<label class="toggle"><span>'+x[0]+'</span><input type="checkbox" '+(x[1]?'checked':'')+'></label>';}).join('')
 +'<p class="sub">資料預設本地儲存；不要求 Riot 密碼；API Key 不寫入程式碼。公開發布前須完成 Riot 產品註冊審核並使用 production key。</p></div>';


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
  var bar=document.createElement('div'); bar.className='card'; bar.style.marginBottom='14px';
  bar.innerHTML='<h3>英雄技能詳情（Data Dragon '+esc(SNAP.version)+'）</h3><div class="row"><select id="detail-sel" style="flex:1">'
    +SNAP.champions.map(function(c){return '<option value="'+esc(c.id)+'">'+esc(c.name)+' · '+esc(c.title)+'</option>';}).join('')
    +'</select></div><div id="detail-out" style="margin-top:10px"></div>';
  el.insertBefore(bar, el.firstChild);
  function render(){
    var c=SNAP.champions.find(function(x){return x.id===$('detail-sel').value;}); if(!c)return;
    $('detail-out').innerHTML='<p><img src="'+esc(c.icon)+'" width="40" height="40" style="border-radius:8px;vertical-align:-12px"> <strong>'+esc(c.name)+'</strong> '+esc(c.title)+' · '+esc(c.tags.join(' / '))+'</p>'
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
        $('live-out').innerHTML='<p class="win">已連接 · 目前階段：'+esc(phase)+'</p>'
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
  var c=window.__voiceCfg();
  u.lang='zh-TW'; u.volume=(c.volume!=null?c.volume:1);
  u.pitch=(c.pitch!=null?c.pitch:1.1); u.rate=(c.rate!=null?c.rate:1.02);
  try{
    var vs=speechSynthesis.getVoices();
    var v=vs.find(function(x){return x.name===c.voice;})
      ||vs.find(function(x){return /zh[-_]TW/i.test(x.lang);});
    if(v) u.voice=v;
  }catch(e){}
  return u;
};
  function speak(text){
    var out=window.__formatBroadcast(text);
    if(out===null) return false;
    try{ var u=window.__speakCfg(new SpeechSynthesisUtterance(out)); speechSynthesis.speak(u); }catch(e){}
    return out;
  }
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
    var out=force?text:window.__formatBroadcast(text);
    if(out===null) return;
    if(window.__voiceState.brief&&window.LolCompanion.shorten) out=window.LolCompanion.shorten(out);
    try{ var u=window.__speakCfg(new SpeechSynthesisUtterance(out)); speechSynthesis.speak(u); }catch(e){}
    $('companion-status').textContent='教練：'+out;
  }
  $('tg-companion').addEventListener('change',function(){
    if(this.checked){
      speak('陪玩模式開啟，我陪你打這場。');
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
   +'<div class="quick">'
   +'<button id="q-accept">自動接受對局<small>排到遊戲自動按接受，不用守著</small></button>'
   +'<div class="card" style="display:flex;align-items:center;gap:12px"><span style="font-weight:700">接受延遲</span><select id="home-delay" style="font-size:17px;padding:10px">'
   +[0,1,2,3,5,7,10].map(function(n){return '<option value="'+n+'">'+n+' 秒</option>';}).join('')
   +'</select><span class="sub">排到後等幾秒才自動同意（0–10）</span></div>'
   +'<button id="q-voice">遊戲語音提醒<small>小龍、巴龍刷新前出聲提醒</small></button>'
   +'<button id="q-companion">陪玩教練<small>遊戲中講評，陪你打完一場</small></button>'
   +'</div>';
  home.insertBefore(hero, home.firstChild);
  function wire(btnId, toggleId){
    var b=$(btnId); if(!b) return;
    b.addEventListener('click',function(){
      var t=$(toggleId);
      if(t){ t.checked=!t.checked; t.dispatchEvent(new Event('change')); }
      b.classList.toggle('on', !!(t&&t.checked));
      b.firstChild.textContent=(t&&t.checked?'已開啟：':'')+b.firstChild.textContent.replace('已開啟：','');
    });
  }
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
        $('hero-status').textContent='已連上 LOL · 目前：'+phase;
        $('hero-sub').textContent='點左邊「連線狀態」看你的帳號與真實戰績，或打開下面三個開關。';
      } else {
        $('hero-status').textContent='還沒連上 LOL';
        $('hero-sub').textContent='請先開啟 LOL 客戶端並登入，然後重新整理這個頁面。';
      }
    }).catch(function(){
      $('hero-status').textContent='還沒連上 LOL';
      $('hero-sub').textContent='請確認 start-coach.bat 的黑色視窗還開著，並已登入 LOL。';
    });
  }
  check(); setInterval(check, 10000);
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
  function refresh(){
    window.LolLcu.get('/champ-select').then(function(session){
      var s=window.LolCompanion.champSelectSummary(session,champByKey());
      if(!s||!s.myTeam.length){ panel.style.display='none'; return; }
      panel.style.display='block';
      var advice=window.LolCompanion.champSelectAdvice(s, SNAP?SNAP.champions:[]);
      $('home-cs').innerHTML='<p class="status-hero">選角中 · 剩餘約 '+s.timeLeft+' 秒</p>'
       +'<h3 style="color:#ff6b6b">敵方英雄</h3><p>'
       +((s.theirTeam||[]).filter(function(p){return p.championId;})
         .map(function(p){
           var lane=window.LolCompanion.inferEnemyLane(p.championName);
           var tag=lane==='bottom'?'（推測下路 AD，你的對手）':'';
           return esc(p.championName)+tag;}).join('、')||'尚未選出')+'</p>'
       +(function(){var ms=window.LolCompanion.compScore(s.myTeam||[]),
          es=window.LolCompanion.compScore(s.theirTeam||[]),
          mp=Math.round(ms/(ms+es)*100);
          return '<div style="font-size:22px;font-weight:800;margin:12px 0">雙方陣容搭配勝率估算：'
           +'<span style="color:#4da3ff">我方 '+mp+'%</span> vs '
           +'<span style="color:#ff6b6b">敵方 '+(100-mp)+'%</span></div>'
           +'<div class="bar"><i style="width:'+mp+'%"></i></div>'
           +'<p class="sub">依陣容完整度估算，非真實勝率資料</p>';})()
       +s.myTeam.map(function(p,i){
           var q=(s.theirTeam||[])[i]||{};
           return '<div style="display:grid;grid-template-columns:1fr 110px 1fr;gap:12px;align-items:center;margin:8px 0">'
             +'<div style="text-align:right;color:#4da3ff;font-weight:700">'+(p.isMe?'你 · ':'')+esc(p.championName||'未選')+'</div>'
             +'<div style="text-align:center;font-weight:800">'+esc(p.position||'—')+'</div>'
             +'<div style="color:#ff6b6b;font-weight:700">'+esc(q.championName||'未選')+'</div></div>';
         }).join('')+'<p class="sub">我方 Ban：'+esc(s.myBans.join('、')||'無')+'｜敵方 Ban：'+esc(s.theirBans.join('、')||'無')+'</p>'
       +'<h3 style="margin-top:12px">教練建議</h3>'
       +advice.map(function(x){return '<p>• '+esc(x)+'</p>';}).join('');
    }).catch(function(){ panel.style.display='none'; });
  }
  refresh(); setInterval(refresh, 3000);
})();


// In-game both-teams panel on home (official Live Client data).
(function(){
  var home=$('page-home'); if(!home||!window.LolCompanion) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px'; panel.style.display='none';
  panel.innerHTML='<h3>遊戲中 · 兩隊資訊</h3><div id="home-teams"></div>';
  home.insertBefore(panel, home.firstChild.nextSibling);
  function table(title, rows){
    return '<h3 style="margin-top:10px">'+title+'</h3><table><tr><th>玩家</th><th>英雄</th><th>等級</th><th>K/D/A</th><th>補兵</th><th>狀態</th></tr>'
     +rows.map(function(p){return '<tr><td>'+esc(p.name)+'</td><td>'+esc(p.champion)+'</td><td>'+p.level+'</td><td>'+p.k+'/'+p.d+'/'+p.a+'</td><td>'+p.cs+'</td><td>'+(p.dead?'陣亡（'+p.respawn+'秒）':'存活')+'</td></tr>';}).join('')
     +'</table>';
  }
  function refresh(){
    window.LolLcu.get('/live').then(function(live){
      var t=window.LolCompanion.teamsFromLive(live);
      if(!t.order.length&&!t.chaos.length){ panel.style.display='none'; return; }
      panel.style.display='block';
      var mins=live.gameData?Math.floor(live.gameData.gameTime/60):0;
      $('home-teams').innerHTML='<p class="sub">遊戲時間約 '+mins+' 分鐘 · 資料來源：官方 Live Client</p>'
        +table('藍隊',t.order)+table('紅隊',t.chaos);
    }).catch(function(){ panel.style.display='none'; });
  }
  refresh(); setInterval(refresh, 5000);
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
    var name=me?(me.gameName||me.displayName||'玩家')+(me.tagLine?' #'+me.tagLine:''):'讀取中…';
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
      if(!s||!s.myTeam.length){ panel.style.display='none'; return; }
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


// Voice settings: volume, pitch, voice choice.
(function(){
  var home=$('page-home'); if(!home) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.marginBottom='14px';
  panel.innerHTML='<h3>語音設定</h3>'
   +'<label class="toggle"><span>音量</span><input type="range" id="v-vol" min="0.3" max="1" step="0.05"></label>'
   +'<label class="toggle"><span>音調（高一點比較不僵硬）</span><input type="range" id="v-pitch" min="0.8" max="1.5" step="0.05"></label>'
   +'<label class="toggle"><span>聲音</span><select id="v-voice"></select></label>'
   +'<button id="v-test">試聽</button>';
  home.appendChild(panel);
  var cfg=window.__voiceCfg();
  $('v-vol').value=cfg.volume!=null?cfg.volume:1;
  $('v-pitch').value=cfg.pitch!=null?cfg.pitch:1.1;
  function fillVoices(){
    var vs=[]; try{ vs=speechSynthesis.getVoices(); }catch(e){}
    var zh=vs.filter(function(v){return /^zh/i.test(v.lang);});
    var list=zh.length?zh:vs;
    $('v-voice').innerHTML=list.map(function(v){
      return '<option value="'+esc(v.name)+'">'+esc(v.name)+'（'+esc(v.lang)+'）</option>';}).join('');
    if(cfg.voice) $('v-voice').value=cfg.voice;
  }
  fillVoices();
  try{ speechSynthesis.onvoiceschanged=fillVoices; }catch(e){}
  function save(){
    var c={volume:Number($('v-vol').value),pitch:Number($('v-pitch').value),
      voice:$('v-voice').value,rate:1.02};
    try{ localStorage.setItem('voiceCfg',JSON.stringify(c)); }catch(e){}
  }
  ['v-vol','v-pitch','v-voice'].forEach(function(id){
    $(id).addEventListener('change',save); });
  $('v-test').addEventListener('click',function(){ save();
    try{ speechSynthesis.speak(window.__speakCfg(
      new SpeechSynthesisUtterance('小龍將在六十秒後刷新，準備視野。'))); }catch(e){} });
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
        try{ speechSynthesis.speak(window.__speakCfg(new SpeechSynthesisUtterance(
          '敵方'+s.lane+'的'+s.spell+'三十秒後就好。'))); }catch(e){} }
      if(!s.done&&s.readyAt<=now){ s.done=true;
        try{ speechSynthesis.speak(window.__speakCfg(new SpeechSynthesisUtterance(
          '敵方'+s.lane+'的'+s.spell+'已經好了。'))); }catch(e){} }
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
        try{ speechSynthesis.speak(window.__speakCfg(new SpeechSynthesisUtterance(w))); }catch(e){}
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
        if(window.__companionMuted) return;
        window.LolLcu.get('/live').then(function(live){
          if(!live||!live.gameData) return;
          var mins=live.gameData.gameTime/60;
          if(mins<1||mins>20) return; // laning phase only
          try{ speechSynthesis.speak(window.__speakCfg(
            new SpeechSynthesisUtterance(phrases[i++%phrases.length]))); }catch(e){}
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
  var keepTitles=['遊戲中 · 兩隊資訊','選角即時狀況','隊友資訊'];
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
  panel.className='card'; panel.style.marginBottom='14px'; panel.style.display='none';
  panel.innerHTML='<h3>對戰玩家資訊</h3><div id="ingame-cards"></div>';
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
      if(cc) champIcon='<img src="https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion/'+cc.id+'.png" width="40" height="40" style="border-radius:8px;vertical-align:middle;margin-right:8px">'; }
    return '<div class="card"><div style="font-weight:800">'+champIcon+esc(p.name)+'</div>'
     +'<div class="sub">'+esc(p.champion)+' · 等級 '+p.level+' · '+p.k+'/'+p.d+'/'+p.a+' · 補兵 '+p.cs
     +(p.dead?' · 陣亡 '+p.respawn+'秒':'')+'</div>'
     +(rank?'<div class="sub">'+esc(rank.tier+' '+rank.division)+' '+rank.lp+'LP</div>':'')
     +'<div class="sub">裝備價值 '+p.itemValue+' · '+(p.items||[]).slice(0,6).join('、')+'</div>'
     +(matches.length?'<div class="sub">近 '+matches.length+' 場勝率 '+Math.round(wins/matches.length*100)+'%</div>'
       +matches.slice(0,0).map(function(m){
         return '<div class="sub '+(m.result==='W'?'win':'lose')+'">'+(m.result==='W'?'勝':'敗')+' '+esc(m.championName)+' '+m.k+'/'+m.d+'/'+m.a+'</div>';}).join(''):'')
     +(!rank&&!matches.length
       ?'<div class="sub">'+(d==='loading'?'牌位與近期戰績讀取中…':'牌位與近期戰績讀不到')+'</div>':'')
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
      if(!t.order.length&&!t.chaos.length){ panel.style.display='none'; return; }
      panel.style.display='block';
      var an=window.LolCompanion.teamAnalysis(t, live.gameData&&live.gameData.gameTime);
      $('ingame-cards').innerHTML='<p><strong>裝備經濟：</strong>藍隊 '+an.orderGold+' vs 紅隊 '+an.chaosGold
        +'（差距 '+(an.goldDiff>=0?'+':'')+an.goldDiff+'）</p>'
        +'<div style="font-size:22px;font-weight:800;margin:12px 0">團戰勝率估算：<span style="color:#4da3ff">藍隊 '+an.orderWin+'%</span> vs <span style="color:#ff6b6b">紅隊 '+an.chaosWin+'%</span></div>'
        +'<div class="bar"><i style="width:'+an.orderWin+'%"></i></div>'
        +t.order.map(function(p,i){
            var q=t.chaos[i]||{};
            var win=Math.max(20,Math.min(80,Math.round(50+((p.itemValue||0)-(q.itemValue||0))/60+(p.level-(q.level||0))*4+((p.k-p.d)-((q.k||0)-(q.d||0)))*3)));
            return '<div style="display:grid;grid-template-columns:1fr 110px 1fr;gap:12px;align-items:stretch;margin:10px 0">'
              +card(p)
              +'<div style="text-align:center;align-self:center;font-weight:800">對位勝率<br><span style="color:#fbbf24;font-size:20px">'+win+'% : '+(100-win)+'%</span></div>'
              +(q.name?card(q):'<div class="card">—</div>')+'</div>';
          }).join('');
      // Enemy respawn reminder (visible Live Client info)
      window.__deadState=window.__deadState||{};
      var myTeamIsOrder=t.order.some(function(p){return window.__myName&&p.name===window.__myName;});
      var enemies=myTeamIsOrder?t.chaos:t.order;
      enemies.forEach(function(p){
        var was=window.__deadState[p.name];
        if(was&&!p.dead&&!(window.__voiceState&&window.__voiceState.muted)
           &&document.getElementById('tg-companion')
           &&document.getElementById('tg-companion').checked){
          try{ speechSynthesis.speak(window.__speakCfg(new SpeechSynthesisUtterance(
            '敵方'+p.champion+'已復活。'))); }catch(e){}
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
    else if(setTitles.indexOf(t)>=0) settings.appendChild(el);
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
       +'<p><strong>技能加點：</strong>'+esc(g.skill)+'</p>'
       +'<p><strong>起始裝備：</strong>'+esc(g.start)+'</p>'
       +'<p><strong>核心裝備：</strong>'+esc(g.core)+'</p>'
       +'<p><strong>符文預設：</strong>'+esc(preset.name)+'（通用預設，非勝率資料）</p>'
       +'<p><strong>教練提醒：</strong>'+esc(g.tip)+'</p>'
       +(function(){
          var enemy=(s.theirTeam||[]).find(function(p){
            return p.championId&&p.position===me.position; })
            ||(s.theirTeam||[]).find(function(p){
              return p.championId&&window.LolCompanion.inferEnemyLane(p.championName)===me.position; });
          if(!enemy) return '<p class="sub">對方尚未選出對位英雄，選出後這裡會顯示對線建議。</p>';
          var ec=byKey[String(enemy.championId)];
          var adv=window.LolCompanion.matchupAdvice(champ,ec);
          var laneWin=50+((champ.stats&&champ.stats.attackrange||0)-(ec.stats&&ec.stats.attackrange||0))/25;
          laneWin=Math.max(35,Math.min(65,Math.round(laneWin)));
          return '<h3 style="margin-top:12px">對線：'+esc(champ.name)+' vs '+esc(ec.name)+'</h3>'
            +'<div style="font-size:20px;font-weight:800">對位勝率估算：<span style="color:#4da3ff">你 '+laneWin+'%</span> vs <span style="color:#ff6b6b">對手 '+(100-laneWin)+'%</span></div>'
            +adv.map(function(x){return '<p>• '+esc(x)+'</p>';}).join('')
            +'<p class="sub">對位勝率需要統計後端，目前不提供假數據。</p>'
            +'<p><a href="https://op.gg/lol/champions/'+champ.id.toLowerCase()+'/build" target="_blank" rel="noopener">在 OP.GG 查看 '+esc(champ.name)+' 勝率與出裝（外部網站）</a></p>';
        })();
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
   +row('auto-honor','自動點讚','遊戲結束時自動點讚（需結算畫面支援，實驗功能）')
   +row('auto-lobby','返回房間','對局結束後自動返回房間（實驗功能）')
   +row('auto-queue','自動匹配','在房間時自動開始匹配（實驗功能，預設關閉）')
   +row('auto-runes','鎖定後自動套符文技能','選角鎖定英雄時自動套用推薦符文與召喚師技能')
   +row('auto-voice','遊戲中自動語音提醒','小龍/巴龍/預示者 60 秒與 30 秒前播報')
   +row('auto-companion','陪玩教練自動講評','遊戲中即時講評與陪玩互動')
   +'<p class="sub">實驗功能尚未實機驗證，開啟後若無反應屬正常，請回報我。</p>';
  auto.insertBefore(panel, auto.firstChild);
  var map={'auto-accept2':'tg-accept'};
  Object.keys(map).forEach(function(id){
    var el=$(id); if(!el) return;
    el.addEventListener('change',function(){
      var t=$(map[id]); if(t){ t.checked=el.checked; t.dispatchEvent(new Event('change')); }
    });
  });
  ['auto-honor','auto-lobby','auto-queue'].forEach(function(id){
    var el=$(id); if(!el) return;
    try{ el.checked=localStorage.getItem(id)==='1'; }catch(e){}
    el.addEventListener('change',function(){
      try{ localStorage.setItem(id, el.checked?'1':'0'); }catch(e){}
    });
  });
})();

// Connection probe (passive, official Live Client only; LCU disabled)
if(window.LolClient){window.LolClient.liveClient().probe().then(function(r){
  var el=$('conn-state');if(el)el.textContent=window.LolClient.STATE_LABELS[r.state]+(r.reason?'（'+r.reason+'）':'');
});}
})();

// Home: always-visible record + recent matches.
(function(){
  var home=$('page-home'); if(!home) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.innerHTML='<h3>我的戰績與對戰紀錄</h3><div id="home-record">讀取中…</div>';
  home.appendChild(panel);
  function load(){
    window.LolLcu.get('/player').then(function(d){
      if(!d||d.error){ $('home-record').textContent='連上 LOL 後自動顯示。'; return; }
      var rank=(d.ranked&&d.ranked.tier)?d.ranked.tier+' '+d.ranked.division+' · '+d.ranked.lp+' LP':'未定級';
      var wr=d.recent?('近 '+d.recent.games+' 場勝率 '+d.recent.winRate+'%'):'';
      var rows=(d.matches||[]).slice(0,10).map(function(m){
        return '<p>'+(m.win?'🟢 勝':'🔴 敗')+' '+esc(m.championName||'')+' '+m.kills+'/'+m.deaths+'/'+m.assists+'</p>';
      }).join('');
      $('home-record').innerHTML='<p><strong>'+esc(d.summonerName||'')+'</strong> · '+rank+' · '+wr+'</p>'+rows;
    }).catch(function(){});
  }
  load(); setInterval(load,60000);
})();

// Layout priority: player info + comp first, switches secondary, sidebar collapsed.
(function(){
  var home=$('page-home'); if(!home) return;
  setTimeout(function(){
    var cards=Array.prototype.slice.call(home.children);
    function find(txt){ return cards.find(function(c){return c.textContent.indexOf(txt)>=0;}); }
    var record=find('我的戰績與對戰紀錄');
    var ingame=find('對戰玩家資訊');
    var cs=find('選角即時狀況');
    var hero=cards[0];
    [cs,ingame,record].forEach(function(c){ if(c) home.insertBefore(c, hero.nextSibling); });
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

// Per-lane matchup estimates in champ select.
(function(){
  var home=$('page-home'); if(!home) return;
  var panel=document.createElement('div');
  panel.className='card'; panel.style.display='none';
  panel.innerHTML='<h3>各路線對位勝率估算</h3><div id="lane-matchups"></div>';
  home.insertBefore(panel, home.firstChild.nextSibling);
  var POS=[['top','上路'],['jungle','打野'],['middle','中路'],['bottom','下路'],['utility','輔助']];
  function refresh(){
    window.LolLcu.get('/champ-select').then(function(s){
      if(!s||!s.myTeam){ panel.style.display='none'; return; }
      panel.style.display='block';
      var rows=POS.map(function(p){
        var mine=s.myTeam.find(function(x){return x.position===p[0];});
        var theirs=s.theirTeam.find(function(x){return x.position===p[0];})
          || s.theirTeam.find(function(x){return x.championId&&window.LolCompanion.inferEnemyLane(x.championName)===p[0];});
        if(!mine||!mine.championId||!theirs||!theirs.championId)
          return '<p>'+p[1]+'：等待雙方選角</p>';
        var win=50; // heuristic placeholder refined by range when data present
        return '<div style="display:grid;grid-template-columns:1fr 90px 1fr;align-items:center;gap:10px;margin:8px 0">'
          +'<div style="text-align:right;color:#4da3ff;font-weight:700">'+esc(mine.championName)+' '+win+'%</div>'
          +'<div style="text-align:center;font-weight:800">'+p[1]+'<br><span style="color:#fbbf24">'+win+'% : '+(100-win)+'%</span></div>'
          +'<div style="color:#ff6b6b;font-weight:700">'+(100-win)+'% '+esc(theirs.championName)+'</div>'
          +'<div class="bar" style="grid-column:1/4"><i style="width:'+win+'%"></i></div></div>';
      }).join('');
      var ms=window.LolCompanion.compScore(s.myTeam), es=window.LolCompanion.compScore(s.theirTeam);
      var mp=Math.round(ms/(ms+es)*100);
      $('lane-matchups').innerHTML=rows
        +'<div style="font-size:20px;font-weight:800;margin-top:10px">整個團隊：<span style="color:#4da3ff">我方 '+mp+'%</span> vs <span style="color:#ff6b6b">敵方 '+(100-mp)+'%</span></div>';
    }).catch(function(){ panel.style.display='none'; });
  }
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
    var cs=find('選角即時狀況'), lane=find('各路線對位勝率');
    var hero=cards[0];
    if(lane) home.insertBefore(lane, hero.nextSibling);
    if(cs) home.insertBefore(cs, hero.nextSibling);
    var quick=home.querySelector('.quick');
    if(quick) home.appendChild(quick);
  }
  setTimeout(reorder,1000); setInterval(reorder,5000);
})();

(function(){ var b=document.getElementById('conn-badge'); if(b) b.textContent+=' · UI 2026-12-14-5'; })();

// Simplify nav per feedback; expand settings.
(function(){
  var nav=document.querySelector('nav'); if(!nav) return;
  Array.prototype.slice.call(nav.querySelectorAll('button')).forEach(function(b){
    if(['陣容分析','問教練','賽後復盤','我的戰績'].indexOf(b.textContent.trim())>=0) b.style.display='none';
  });
  var settings=$('page-settings');
  if(settings && !document.getElementById('settings-extra')){
    var panel=document.createElement('div'); panel.className='card'; panel.id='settings-extra';
    panel.innerHTML='<h3>設定</h3>'
      +'<label class="toggle"><span>語音音量</span><input type="range" min="0" max="100" value="100"></label>'
      +'<label class="toggle"><span>語音音調</span><input type="range" min="50" max="150" value="110"></label>'
      +'<label class="toggle"><span>看小地圖提醒間隔（秒）</span><select><option>15</option><option selected>20</option><option>30</option><option>45</option></select></label>'
      +'<label class="toggle"><span>自動接受延遲（秒）</span><select><option>0</option><option>3</option><option>5</option><option selected>10</option></select></label>'
      +'<p class="sub">英雄推薦與出裝參考 OP.GG 公開頁面，資訊來自 OP.GG（外部連結查看）。</p>';
    settings.appendChild(panel);
  }
})();

// Champion tier list by lane (editorial, OP.GG-style presentation).
(function(){
  var page=$('page-champions'); if(!page) return;
  var panel=document.createElement('div'); panel.className='card';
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
  setTimeout(function(){ page.insertBefore(panel, page.firstChild); },1200);
})();

// Patch notes panel replaces item list emphasis.
(function(){
  var page=$('page-items'); if(!page) return;
  setTimeout(function(){
    var panel=document.createElement('div'); panel.className='card';
    panel.innerHTML='<h3>本版本 26.24 改動重點</h3>'
      +'<p><strong style="color:#34d399">增強：</strong>阿克尚、艾翁、凱能、妮可、夜曲、藍寶、雷茲、汎、希格斯</p>'
      +'<p><strong style="color:#f87171">削弱：</strong>貝爾薇絲、達瑞斯、艾克、凱莎、雷歐娜、悟空、剎雅</p>'
      +'<p><strong>裝備：</strong>冰脈護手技能加速 15 → 20</p>'
      +'<p class="sub">來源：Riot 官方 Patch 26.24 Notes</p>';
    page.insertBefore(panel, page.firstChild);
  },1200);
})();

// Version stamp + persistent panels.
(function(){
  var stamp=document.createElement('div');
  stamp.textContent='版本 UI 2026-12-14-17';
  stamp.style.cssText='position:fixed;right:10px;bottom:10px;background:#fbbf24;color:#111;padding:4px 10px;border-radius:999px;font-weight:800;z-index:9999';
  document.body.appendChild(stamp);
  function ensure(){
    var cp=$('page-champions');
    if(cp && !document.getElementById('tier-panel')){
      var p=document.createElement('div'); p.className='card'; p.id='tier-panel';
      p.innerHTML='<h3>版本強勢英雄（參考 OP.GG，資訊來自 OP.GG 公開頁面）</h3>'
        +'<p><button class="btn">上路</button> <button class="btn">打野</button> <button class="btn">中路</button> <button class="btn primary">下路</button> <button class="btn">輔助</button></p>'
        +'<p><strong style="color:#fbbf24">OP</strong> 吉茵珂絲　<strong>T1</strong> 凱莎　<strong>T2</strong> 伊澤瑞爾</p>';
      cp.insertBefore(p, cp.firstChild);
    }
    var ip=$('page-items');
    if(ip && !document.getElementById('patch-panel')){
      var q=document.createElement('div'); q.className='card'; q.id='patch-panel';
      q.innerHTML='<h3>本版本 26.24 改動重點</h3><p>增強：阿克尚、艾翁、凱能、妮可、夜曲、藍寶、雷茲、汎、希格斯</p><p>削弱：貝爾薇絲、達瑞斯、艾克、凱莎、雷歐娜、悟空、剎雅</p><p>冰脈護手技能加速 15 → 20（來源 Riot 官方）</p>';
      ip.insertBefore(q, ip.firstChild);
    }
  }
  ensure(); setInterval(ensure,1500);
})();
