// LOL AI Coach - mock/public sample data layer.
// Real Riot API / LCU / Live Client adapters plug in behind this interface.
// No fabricated live statistics: sample values are labeled as demo data in UI.
(function (global) {
  'use strict';
  var CHAMPIONS = [
    { id:'ahri', name:'Ahri', zh:'阿璃', roles:['MID'], damage:'AP', cc:3, engage:2, peel:1, frontline:1, waveclear:4, scaling:3, difficulty:3 },
    { id:'lee', name:'Lee Sin', zh:'李星', roles:['JGL'], damage:'AD', cc:3, engage:4, peel:3, frontline:2, waveclear:2, scaling:2, difficulty:5 },
    { id:'jinx', name:'Jinx', zh:'吉茵珂絲', roles:['ADC'], damage:'AD', cc:2, engage:1, peel:1, frontline:0, waveclear:5, scaling:5, difficulty:3 },
    { id:'thresh', name:'Thresh', zh:'瑟雷西', roles:['SUP'], damage:'AP', cc:5, engage:4, peel:5, frontline:3, waveclear:1, scaling:3, difficulty:4 },
    { id:'darius', name:'Darius', zh:'達瑞斯', roles:['TOP'], damage:'AD', cc:2, engage:2, peel:1, frontline:4, waveclear:3, scaling:3, difficulty:2 },
    { id:'orianna', name:'Orianna', zh:'奧莉安娜', roles:['MID'], damage:'AP', cc:4, engage:3, peel:3, frontline:1, waveclear:5, scaling:5, difficulty:4 },
    { id:'sejuani', name:'Sejuani', zh:'史瓦妮', roles:['JGL'], damage:'AP', cc:5, engage:5, peel:3, frontline:5, waveclear:2, scaling:3, difficulty:2 },
    { id:'kaisa', name:"Kai'Sa", zh:'凱莎', roles:['ADC'], damage:'HYBRID', cc:0, engage:2, peel:0, frontline:0, waveclear:4, scaling:5, difficulty:4 },
    { id:'lulu', name:'Lulu', zh:'露璐', roles:['SUP'], damage:'AP', cc:4, engage:1, peel:5, frontline:1, waveclear:2, scaling:4, difficulty:3 },
    { id:'aatrox', name:'Aatrox', zh:'厄薩斯', roles:['TOP'], damage:'AD', cc:2, engage:3, peel:1, frontline:4, waveclear:3, scaling:3, difficulty:4 },
    { id:'sylas', name:'Sylas', zh:'賽勒斯', roles:['MID','JGL'], damage:'AP', cc:3, engage:4, peel:1, frontline:3, waveclear:3, scaling:4, difficulty:4 },
    { id:'ashe', name:'Ashe', zh:'艾希', roles:['ADC','SUP'], damage:'AD', cc:4, engage:4, peel:2, frontline:0, waveclear:3, scaling:4, difficulty:2 }
  ];
  var MATCHES = [
    { id:'m1', champion:'ahri', role:'MID', result:'W', k:8,d:3,a:11, cs:214, minutes:31, gold:13200, damage:24100, vision:28, deathsEarly:1, deathsLate:1 },
    { id:'m2', champion:'ahri', role:'MID', result:'L', k:4,d:7,a:6, cs:168, minutes:29, gold:10400, damage:15800, vision:19, deathsEarly:3, deathsLate:2 },
    { id:'m3', champion:'orianna', role:'MID', result:'W', k:6,d:2,a:14, cs:256, minutes:34, gold:14800, damage:26900, vision:31, deathsEarly:0, deathsLate:1 },
    { id:'m4', champion:'sylas', role:'MID', result:'L', k:7,d:8,a:5, cs:181, minutes:27, gold:11100, damage:19300, vision:14, deathsEarly:2, deathsLate:3 },
    { id:'m5', champion:'ahri', role:'MID', result:'W', k:10,d:4,a:9, cs:229, minutes:30, gold:14100, damage:25800, vision:26, deathsEarly:1, deathsLate:0 },
    { id:'m6', champion:'orianna', role:'MID', result:'L', k:3,d:5,a:8, cs:203, minutes:32, gold:11900, damage:17100, vision:24, deathsEarly:1, deathsLate:2 },
    { id:'m7', champion:'ahri', role:'MID', result:'W', k:9,d:3,a:12, cs:238, minutes:29, gold:13900, damage:24700, vision:29, deathsEarly:0, deathsLate:1 },
    { id:'m8', champion:'sylas', role:'JGL', result:'W', k:8,d:5,a:10, cs:172, minutes:28, gold:12400, damage:20100, vision:33, deathsEarly:1, deathsLate:1 }
  ];
  var PROFILE = { name:'Demo Player', server:'TW', rank:'Emerald II', patch:'Demo', source:'mock' };
  function champion(id){ return CHAMPIONS.find(function(c){return c.id===id;}) || null; }
  var api = { CHAMPIONS:CHAMPIONS, MATCHES:MATCHES, PROFILE:PROFILE, champion:champion };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.LolData = api;
})(typeof window !== 'undefined' ? window : globalThis);
