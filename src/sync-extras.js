"use strict";
/* messages + connect hooks */
function funMsg(m){ switch(m.t){
  case 'throw': throwCorn(m.from,m.to,true); break;
  case 'timer': startTimer(m.ms); if(m.ms) toast(peerName+' set a break timer'); break;
  case 'sfx': playSfx(m.k,false); break;
  case 'booth': booth(); break;
  case 'wheel': wheel=mergeList(wheel,m.data); saveList('wheel',wheel); if(!$('#wheelM').hidden){ renderIdeas(); drawWheel(); } break;
  case 'spin': wheel.list=m.list; saveList('wheel',wheel); if($('#wheelM').hidden) openWheel(); else renderIdeas(); spin(m.idx,m.extra,m.turns); break;
  case 'logset': movieLog=mergeList(movieLog,m.data,mergeLogItem); if(m.data.del) movieLog.list=movieLog.list.filter(x=>!m.data.del.includes(x.id)); saveList('log',movieLog); if(!$('#logM').hidden) renderLog(); break;
  case 'sync2': wheel=mergeList(wheel,m.wheel||{}); saveList('wheel',wheel); movieLog=mergeList(movieLog,m.log||{},mergeLogItem); saveList('log',movieLog); if(!$('#wheelM').hidden){ renderIdeas(); drawWheel(); } if(!$('#logM').hidden) renderLog(); break;
} }
function funOnConnect(p){ sendTo(p,{t:'sync2',wheel,log:movieLog}); if(timerEnd>Date.now()) sendTo(p,{t:'timer',ms:timerEnd-Date.now()}); }
