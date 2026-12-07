/* 记账：两页大类（支出/收入）卡片记账 + 周期报表 + 自动账本。纯前端，本机存储。 */
(function(){
'use strict';
var KEY='jz.entries.v1', SEEN='jz.seen.v1', AUTO='jz.auto.v1';
var DEF={
  shop:{name:'店铺类',kind:'out',items:['买菜','零食','聚餐','购物','外卖','餐饮日用','教材','水电','房租（物业）','广告','员工工资']},
  home:{name:'家用类',kind:'out',items:['零食','旅游','聚餐','购物','外卖','水电','子女费用']},
  income:{name:'店铺进账',kind:'in',items:['晚托学费','小饭桌','寒暑假','购物佣金']}
};
var MAJOR=[{key:'shop',cls:'shop',name:'店铺类'},
           {key:'home',cls:'home',name:'家用类'},
           {key:'income',cls:'income',name:'店铺进账'}];
var ICON={'买菜':'<svg viewBox="0 0 24 24"><path d="M4 9h16l-1.6 9.5H5.6L4 9Z"/><path d="M9 9 8 5M15 9l1-4"/><path d="M9 13v3M15 13v3"/></svg>','零食':'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M9 10h.01M14 8h.01M15 13h.01M10 16h.01"/></svg>','聚餐':'<svg viewBox="0 0 24 24"><path d="M7 3v18"/><path d="M5 3v5a2 2 0 0 0 4 0V3"/><path d="M16 3c2 2 2 6 0 8v10"/></svg>','购物':'<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>','外卖':'<svg viewBox="0 0 24 24"><circle cx="6" cy="17" r="5"/><circle cx="18" cy="17" r="5"/><path d="M7 17h8l3-6h-4"/><path d="M7 6h3l3 5"/></svg>','餐饮日用':'<svg viewBox="0 0 24 24"><path d="M10 3h4v3l2 2v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l2-2V3Z"/><path d="M8 12h8"/></svg>','教材':'<svg viewBox="0 0 24 24"><path d="M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4V5Z"/><path d="M20 5h-5a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h5V5Z"/></svg>','水电':'<svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg>','房租（物业）':'<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10"/></svg>','广告':'<svg viewBox="0 0 24 24"><path d="M4 10v4l4 1 9 4V5l-9 4-4 1Z"/><path d="M18 9a3 3 0 0 1 0 6"/></svg>','员工工资':'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="5"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="4"/><path d="M15 20a5 5 0 0 1 6-4.6"/></svg>','旅游':'<svg viewBox="0 0 24 24"><path d="M3 13l18-8-8 18-3-7-7-3Z"/></svg>','子女费用':'<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="5"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="7" r="2"/></svg>','晚托学费':'<svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 0 1 12 0v11H6V9Z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/><path d="M9 14h6"/></svg>','小饭桌':'<svg viewBox="0 0 24 24"><path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M8 8c0-2 1-3 2-3M12 7c0-2 1-3 2-3"/></svg>','寒暑假':'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg>','购物佣金':'<svg viewBox="0 0 24 24"><circle cx="9" cy="19" r="3"/><circle cx="17" cy="19" r="3"/><path d="M3 4h2l2.5 10h10L20 7H6"/></svg>'};
var $=function(id){return document.getElementById(id);};
var S={entries:[],auto:[],page:0,period:'week',inCtx:null,bridge:null};

/* ---------- 数据 ---------- */
function load(){
  loadAuto();
  try{var raw=localStorage.getItem(KEY),a=raw?JSON.parse(raw):[];S.entries=Array.isArray(a)?a.filter(function(e){return e&&e.amt>0;}):[];}
  catch(e){S.entries=[];}
}
function loadAuto(){try{var raw=localStorage.getItem(AUTO),a=raw?JSON.parse(raw):[];S.auto=Array.isArray(a)?a:[];}catch(e){S.auto=[];}}
function saveAuto(){try{localStorage.setItem(AUTO,JSON.stringify(S.auto.slice(-300)));}catch(e){}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S.entries));}catch(e){toast('存储已满，建议导出备份');}}
function seen(){try{return JSON.parse(localStorage.getItem(SEEN)||'{}');}catch(e){return{};}}
function setSeen(o){try{localStorage.setItem(SEEN,JSON.stringify(o));}catch(e){}}
function money(n){return (Number(n)||0).toFixed(2);}
function p2(n){return (n<10?'0':'')+n;}
function ymd(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());}
function dayStart(d){var x=new Date(d);x.setHours(0,0,0,0);return x;}
function addDays(d,n){var x=new Date(d);x.setDate(x.getDate()+n);return x;}

/* ---------- 汇总 ---------- */
function sumRange(from,to){
  var r={out:0,in:0,byCls:{shop:{},home:{},income:{}},cls:{shop:0,home:0,income:0},n:0};
  S.entries.forEach(function(e){
    var t=new Date(e.ts);if(t<from||t>=to)return;
    var amt=Number(e.amt)||0;
    if(e.cls==='income'){r.in+=amt;r.cls.income+=amt;}
    else{r.out+=amt;r.cls[e.cls]=(r.cls[e.cls]||0)+amt;}
    r.byCls[e.cls][e.item]=(r.byCls[e.cls][e.item]||0)+amt;r.n++;
  });
  return r;
}
function itemSum(cls,item,from,to){
  var s=0;S.entries.forEach(function(x){
    if(x.cls!==cls||x.item!==item)return;
    var t=new Date(x.ts);if(t>=from&&t<to)s+=x.amt;
  });return s;
}
function dayWin(){var d=dayStart(new Date());return [d,addDays(d,1)];}
function monthWin(){var n=new Date();return [new Date(n.getFullYear(),n.getMonth(),1),new Date(n.getFullYear(),n.getMonth()+1,1)];}

/* ---------- 周期 ---------- */
function weekStart(d){var x=dayStart(d);x.setDate(x.getDate()-((x.getDay()+6)%7));return x;}
function periodRange(p,date){
  var d=date?new Date(date):new Date(),from,to,label;
  if(p==='week'){from=weekStart(d);to=addDays(from,7);label='本周';}
  else if(p==='month'){from=new Date(d.getFullYear(),d.getMonth(),1);to=new Date(d.getFullYear(),d.getMonth()+1,1);label='本月';}
  else if(p==='quarter'){var q=Math.floor(d.getMonth()/3);from=new Date(d.getFullYear(),q*3,1);to=new Date(d.getFullYear(),q*3+3,1);label='本季';}
  else if(p==='half'){var h=d.getMonth()<6?0:1;from=new Date(d.getFullYear(),h*6,1);to=new Date(d.getFullYear(),h*6+6,1);label='半年';}
  else{from=new Date(d.getFullYear(),0,1);to=new Date(d.getFullYear()+1,0,1);label='本年';}
  return {from:from,to:to,label:label,key:p+'|'+ymd(from)};
}
function prevPeriod(p,date){var r=periodRange(p,date);return periodRange(p,addDays(r.from,-1));}
function fmtRange(r){
  var a=r.from,b=addDays(r.to,-1);
  return a.getFullYear()+'.'+p2(a.getMonth()+1)+'.'+p2(a.getDate())+' — '+
         (a.getFullYear()!==b.getFullYear()?b.getFullYear()+'.':'')+p2(b.getMonth()+1)+'.'+p2(b.getDate());
}

/* ---------- 顶栏 ---------- */
function renderTop(){}
function renderAutoBadge(){
  var n=S.auto.filter(function(a){return !a.done&&!a.ignored;}).length;
  var b=$('autoBadge');
  if(!b)return;
  b.style.display=n?'flex':'none';
  b.textContent=n>99?'99+':String(n);
}

/* ---------- 记账页（支出 / 收入 左右滑） ---------- */
function renderBook(){
  var box=$('pages');box.innerHTML='';
  var m=sumRange(monthWin()[0],monthWin()[1]);
  MAJOR.forEach(function(mj){
    var def=DEF[mj.cls],isIn=def.kind==='in';
    var pg=document.createElement('div');pg.className='cpage';
    var html='<div class="cpage-h"><div class="ct">'+mj.name+'</div><div class="cw">'+
      (isIn?'进账':'消费')+'</div><div class="sp"></div>'+
      '<div class="cs"><b>'+m.n+' 笔</b>本月</div></div>'+
      '<div class="group"><div class="group-h"><span class="gn">'+def.name+'</span>'+
      '<span class="gs">'+(isIn?'进账':'支出')+'</span></div><div class="rows">';
    def.items.forEach(function(item){
      html+='<button class="irow'+(isIn?' in':'')+'" data-add="'+mj.cls+'|'+item+'">'+
        '<span class="ico">'+(ICON[item]||'')+'</span>'+
        '<span class="lb">'+item+'</span></button>';
    });
    html+='</div></div>';
    pg.innerHTML=html;box.appendChild(pg);
  });
  var pager=$('pager');pager.innerHTML='';
  var prev=document.createElement('button');prev.textContent='‹ '+(MAJOR[0]?MAJOR[0].name:'');
  prev.onclick=function(){goPage(S.page-1);};pager.appendChild(prev);
  for(var di=0;di<MAJOR.length;di++){var dot=document.createElement('i');dot.className=di===S.page?'on':'';pager.appendChild(dot);}
  var next=document.createElement('button');next.textContent=(MAJOR[2]?MAJOR[2].name:'')+' ›';
  next.onclick=function(){goPage(S.page+1);};pager.appendChild(next);
  box.scrollTo({left:S.page*(box.scrollWidth/3),behavior:'auto'});
}
function goPage(i){
  S.page=Math.max(0,Math.min(MAJOR.length-1,i));
  var box=$('pages'),el=box.children[S.page];
  box.scrollTo({left:el?el.offsetLeft-2:0,behavior:'auto'});
  renderPager();
}
function renderPager(){
  var dots=document.querySelectorAll('#pager i');
  for(var i=0;i<dots.length;i++)dots[i].className=i===S.page?'on':'';
}

/* ---------- 输入对话框 ---------- */
function openInput(cls,item){
  S.inCtx={cls:cls,item:item};
  var def=DEF[cls];
  $('inTitle').textContent=item;
  $('inSub').textContent=def.name+' · '+(def.kind==='in'?'进账':'支出');
  $('inLabel').textContent=def.kind==='in'?'进账多少元':'消费多少元';
  $('inAmt').value='';
  updateLive();
  var chips=$('inChips');chips.innerHTML='';
  [5,10,20,50,100,200].forEach(function(v){
    var b=document.createElement('button');b.textContent='+'+v;b.type='button';
    b.onclick=function(){var c=parseFloat($('inAmt').value)||0;$('inAmt').value=String(+(c+v).toFixed(2));updateLive();};
    chips.appendChild(b);
  });
  $('inMask').classList.add('open');
  setTimeout(function(){$('inAmt').focus();},60);
}
function updateLive(){
  if(!S.inCtx)return;
  var ds=itemSum(S.inCtx.cls,S.inCtx.item,dayWin()[0],dayWin()[1]);
  var ms=itemSum(S.inCtx.cls,S.inCtx.item,monthWin()[0],monthWin()[1]);
  $('inLive').innerHTML='今天 <b>¥'+money(ds)+'</b> · 本月 <b>¥'+money(ms)+'</b>';
}
function closeInput(){$('inMask').classList.remove('open');S.inCtx=null;}
function saveInput(){
  if(!S.inCtx)return;
  var v=parseFloat($('inAmt').value);
  if(!isFinite(v)||v<=0){toast('额度要大于 0');return;}
  S.entries.push({id:'e'+Date.now()+Math.random().toString(36).slice(2,6),ts:Date.now(),
    cls:S.inCtx.cls,item:S.inCtx.item,amt:Math.round(v*100)/100});
  save();
  toast('已记 '+S.inCtx.item+' ¥'+money(v));
  closeInput();renderAll();
}

/* ---------- 报表 ---------- */
function repHTML(r){
  var out=['<div class="sum"><div class="s"><div class="k">支出合计</div><div class="v num">¥'+money(r.out)+'</div></div>'+
    '<div class="s"><div class="k">进账合计</div><div class="v in num">¥'+money(r.in)+'</div></div></div>'];
  ['shop','home','income'].forEach(function(cls){
    var def=DEF[cls],items=r.byCls[cls],total=0,rows=[];
    Object.keys(items).forEach(function(k){total+=items[k];rows.push([k,items[k]]);});
    rows.sort(function(a,b){return b[1]-a[1];});
    var isIn=cls==='income';
    out.push('<details class="grp"><summary><span class="gname">'+def.name+'</span>'+
      '<span class="gsum'+(isIn?' in':'')+'">'+money(total)+'</span></summary>');
    if(!rows.length)out.push('<div class="d empty" style="padding-left:4px">没有记录</div>');
    rows.forEach(function(x){out.push('<div class="d"><span>'+x[0]+'</span><span class="sp"></span><b>'+money(x[1])+'</b></div>');});
    out.push('</details>');
  });
  out.push('<div class="live" style="margin-top:6px">共 '+r.n+' 笔 · 净 '+(r.in-r.out>=0?'+':'')+money(r.in-r.out)+'</div>');
  return out.join('');
}
function renderReport(){
  var r=periodRange(S.period);
  $('repRange').textContent=fmtRange(r);
  $('repBody').innerHTML=repHTML(sumRange(r.from,r.to));
  var segs=document.querySelectorAll('#repSeg button');
  for(var i=0;i<segs.length;i++)segs[i].className=segs[i].dataset.p===S.period?'on':'';
  renderRecent();renderLog();
}
function renderRecent(){
  var recent=S.entries.slice().sort(function(a,b){return b.ts-a.ts;}).slice(0,6);
  $('repRecent').innerHTML=recent.length?recent.map(function(e){
    var d=new Date(e.ts),isIn=e.cls==='income';
    return '<div class="e"><div class="ic'+(isIn?' in':'')+'">'+(isIn?'收':'支')+'</div>'+
      '<div class="tx"><b>'+e.item+(e.src==='auto'?'<span class="tag">自动</span>':'')+'</b>'+
      '<span>'+DEF[e.cls].name+' · '+p2(d.getMonth()+1)+'-'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())+'</span></div>'+
      '<div class="am'+(isIn?' in':'')+'">'+(isIn?'+':'−')+money(e.amt)+'</div></div>';
  }).join(''):'<div class="empty">还没有记录</div>';
}
function renderLog(){
  var list=S.entries.slice().sort(function(a,b){return b.ts-a.ts;});
  $('logCnt').textContent=list.length?list.length+' 笔':'—';
  if(!list.length){$('logBody').innerHTML='<div class="empty">还没有记录</div>';return;}
  var days={},order=[];
  list.forEach(function(e){var k=ymd(new Date(e.ts));if(!days[k]){days[k]=[];order.push(k);}days[k].push(e);});
  var html='';
  order.slice(0,14).forEach(function(k){
    var arr=days[k];
    html+='<div class="e" style="padding:6px"><b style="font-size:11px">'+k+'</b></div>';
    arr.slice(0,20).forEach(function(e){
      var isIn=e.cls==='income';
      html+='<div class="e"><div class="ic'+(isIn?' in':'')+'">'+(isIn?'收':'支')+'</div>'+
        '<div class="tx"><b>'+e.item+(e.src==='auto'?'<span class="tag">自动</span>':'')+'</b>'+
        '<span>'+DEF[e.cls].name+' · '+p2(new Date(e.ts).getHours())+':'+p2(new Date(e.ts).getMinutes())+'</span></div>'+
        '<div class="am'+(isIn?' in':'')+'">'+(isIn?'+':'−')+money(e.amt)+'</div>'+
        '<button class="x" data-del="'+e.id+'" style="font-size:14px">×</button></div>';
    });
  });
  $('logBody').innerHTML=html;
}

/* ---------- 自动报表 ---------- */
function periodRank(p){return {week:1,month:2,quarter:3,half:4,year:5}[p]||0;}
function checkRollover(){
  var sc=seen(),now=new Date(),due=[];
  ['week','month','quarter','half','year'].forEach(function(p){
    var cur=periodRange(p,now);
    if(!sc[p]){sc[p]=cur.key;return;}
    if(sc[p]!==cur.key){due.push({p:p,prev:prevPeriod(p,now)});sc[p]=cur.key;}
  });
  setSeen(sc);
  if(due.length){
    due.sort(function(a,b){return periodRank(b.p)-periodRank(a.p);});
    openReport(due[0].p,due[0].prev,true);
  }
}
function openReport(p,range,auto){
  var r=range||periodRange(p);
  $('rpTitle').textContent=(auto?'上一期':'')+periodRange(p).label+'报表';
  $('rpRange').textContent=fmtRange(r);
  $('rpBody').innerHTML=repHTML(sumRange(r.from,r.to));
  var nav=$('rpNav');nav.innerHTML='';
  [['week','周'],['month','月'],['quarter','季'],['half','半年'],['year','年']].forEach(function(x){
    var b=document.createElement('button');b.type='button';b.textContent=x[1];
    if(x[0]===p)b.className='on';
    b.onclick=function(){
      var rr=periodRange(x[0]);$('rpRange').textContent=fmtRange(rr);
      $('rpBody').innerHTML=repHTML(sumRange(rr.from,rr.to));
      var bs=nav.querySelectorAll('button');for(var i=0;i<bs.length;i++)bs[i].className=bs[i]===b?'on':'';
    };
    nav.appendChild(b);
  });
  $('repMask').classList.add('open');
}

/* ---------- 自动账本 ---------- */
function autoPending(){return S.auto.filter(function(a){return !a.done&&!a.ignored;});}
function renderAutoSheet(){
  var body=$('autoBody'),pend=autoPending();
  if(!pend.length){
    body.innerHTML='<div class="empty">还没有自动记录<br><span style="font-size:10px;line-height:1.6">在「设置」里打开支付监听后，<br>微信/支付宝的收付款会进这里。</span></div>';
    return;
  }
  body.innerHTML=pend.slice().reverse().map(function(a){
    var d=new Date(a.ts),isIn=a.kind==='in';
    return '<div class="arow"><div class="a1"><span class="tag">自动</span>'+
      '<b class="'+(isIn?'in':'')+'">'+(isIn?'+':'−')+money(a.amt)+'</b>'+
      '<span class="asrc">'+a.src+' · '+p2(d.getMonth()+1)+'-'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())+'</span></div>'+
      '<div class="a2">'+(isIn?'<button data-acls="income" data-aid="'+a.id+'">归进账</button>':
        '<button data-acls="shop" data-aid="'+a.id+'">归店铺</button><button data-acls="home" data-aid="'+a.id+'">归家用</button>')+
      '<button data-aign="'+a.id+'" class="ign">剔除</button></div></div>';
  }).join('');
}
function classifyAuto(id,cls){
  var a=null;S.auto.forEach(function(x){if(x.id===id)a=x;});
  if(!a||a.done)return;
  a.done=true;
  S.entries.push({id:'a'+id,ts:a.ts,cls:cls,item:'自动识别',amt:a.amt,src:'auto'});
  save();saveAuto();renderAll();renderAutoSheet();toast('已归入'+DEF[cls].name);
}
function ignoreAuto(id){
  S.auto.forEach(function(x){if(x.id===id)x.ignored=true;});
  saveAuto();renderAutoSheet();renderAutoBadge();toast('已剔除');
}
function payBridge(){if(S.bridge!==null)return S.bridge;S.bridge=(window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PayBridge)||false;return S.bridge;}
function pollAuto(){
  var b=payBridge();if(!b||!b.pending)return;
  b.pending().then(function(r){
    var arr=(r&&r.events)||[];if(!arr.length)return;
    var ids={};S.auto.forEach(function(a){ids[a.id]=1;});
    var n=0;
    arr.forEach(function(e){
      if(!e||!e.amt||ids[e.id])return;ids[e.id]=1;
      S.auto.push({id:e.id,ts:e.ts||Date.now(),amt:Number(e.amt),kind:e.kind==='in'?'in':'out',src:e.src||'支付',raw:e.raw||'',done:false});
      n++;
    });
    if(n){saveAuto();renderAutoBadge();renderAutoSheet();toast('自动记了 '+n+' 笔');}
  }).catch(function(){});
}
function setPayStatus(){
  var el=$('payState');if(!el)return;
  var b=payBridge();
  if(!b){el.textContent='网页版不可用';return;}
  if(b.isEnabled){b.isEnabled().then(function(r){el.textContent=r&&r.enabled?'监听中':'未开启';}).catch(function(){el.textContent='—';});}
}
function openPaySettings(){
  var b=payBridge();
  if(!b){toast('网页版不支持，装 APK 后用');return;}
  if(b.openSettings)b.openSettings().catch(function(){toast('打不开系统设置');});
  else toast('去系统设置开通知使用权');
}
function notiBridge(){return (window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.LocalNotifications)||null;}
function scheduleReports(){
  var ln=notiBridge();
  if(!ln){toast('网页版通知受限，装 APK 后可用');return;}
  ln.requestPermissions().then(function(p){
    if(p.display!=='granted'){toast('通知权限未开');return;}
    ln.schedule({notifications:[
      {id:101,title:'记账 · 周报',body:'上周的账已汇总，点开看明细',schedule:{on:{weekday:2,hour:9,minute:0},allowWhileIdle:true}},
      {id:102,title:'记账 · 月报',body:'上个月的账已汇总，点开看明细',schedule:{on:{day:1,hour:9,minute:0},allowWhileIdle:true}}
    ]}).then(function(){toast('已排好周一/每月 1 号 9:00');}).catch(function(){toast('排程失败');});
  }).catch(function(){toast('通知权限未开');});
}

/* ---------- 导出 / 导入 ---------- */
function exportJSON(){
  var d={app:'记账',ver:window.__APP_VER__||'dev',exportedAt:new Date().toISOString(),entries:S.entries};
  var blob=new Blob([JSON.stringify(d,null,2)],{type:'application/json'});
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='记账备份-'+ymd(new Date())+'.json';document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);
  toast('已导出');
}
function importJSON(file){
  var fr=new FileReader();
  fr.onload=function(){
    try{
      var d=JSON.parse(String(fr.result)),arr=Array.isArray(d)?d:(d.entries||[]);
      var ids={};S.entries.forEach(function(e){ids[e.id]=1;});
      var add=0;
      arr.forEach(function(e){
        if(!e||!DEF[e.cls]||!e.item||!(e.amt>0))return;
        var id=e.id||('i'+Date.now()+Math.random().toString(36).slice(2,6));
        if(ids[id])return;ids[id]=1;
        S.entries.push({id:id,ts:Number(e.ts)||Date.now(),cls:e.cls,item:e.item,amt:Number(e.amt)});add++;
      });
      save();renderAll();toast('导入 '+add+' 笔');
    }catch(err){toast('文件解析失败');}
  };
  fr.readAsText(file);
}

/* ---------- 通用 ---------- */
function toast(msg){
  var t=$('toast');t.textContent=msg;t.classList.add('show');
  clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove('show');},1800);
}
function renderAll(){
  renderTop();renderBook();renderAutoBadge();renderReport();setPayStatus();
}
function switchTab(t){
  $('paneBook').hidden=t!=='book';$('paneReport').hidden=t!=='report';
  var bs=$('tabBar').querySelectorAll('button');
  for(var i=0;i<bs.length;i++)bs[i].className=bs[i].dataset.tab===t?'on':'';
  if(t==='report')renderReport();
  window.scrollTo({top:0,behavior:'auto'});
}
function ask(msg,cb){
  if(window.confirm(msg))cb();
}

/* ---------- 事件 ---------- */
function bind(){
  $('pages').addEventListener('click',function(e){
    var add=e.target.closest('[data-add]');if(!add)return;
    var p=add.getAttribute('data-add').split('|');openInput(p[0],p[1]);
  });
  $('inClose').onclick=closeInput;$('inCancel').onclick=closeInput;$('inSave').onclick=saveInput;
  $('inAmt').addEventListener('input',updateLive);
  $('inAmt').addEventListener('keydown',function(e){if(e.key==='Enter')saveInput();});
  $('inMask').addEventListener('click',function(e){if(e.target===$('inMask'))closeInput();});
  $('repSeg').addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;S.period=b.dataset.p;renderReport();
  });
  $('rpClose').onclick=$('rpOk').onclick=function(){$('repMask').classList.remove('open');};
  $('repMask').addEventListener('click',function(e){if(e.target===$('repMask'))$('repMask').classList.remove('open');});
  $('btnAuto').onclick=function(){renderAutoSheet();$('autoMask').classList.add('open');};
  $('autoClose').onclick=function(){$('autoMask').classList.remove('open');};
  $('autoMask').addEventListener('click',function(e){if(e.target===$('autoMask'))$('autoMask').classList.remove('open');});
  $('autoBody').addEventListener('click',function(e){
    var cl=e.target.closest('[data-acls]');if(cl){classifyAuto(cl.getAttribute('data-aid'),cl.getAttribute('data-acls'));return;}
    var ig=e.target.closest('[data-aign]');if(ig)ignoreAuto(ig.getAttribute('data-aign'));
  });
  $('autoSet').onclick=openPaySettings;
  $('btnSet').onclick=function(){$('setMask').classList.add('open');setPayStatus();};
  $('setClose').onclick=function(){$('setMask').classList.remove('open');};
  $('setMask').addEventListener('click',function(e){if(e.target===$('setMask'))$('setMask').classList.remove('open');});
  $('btnPay').onclick=openPaySettings;
  $('btnNoti').onclick=scheduleReports;
  $('btnExport').onclick=exportJSON;
  $('btnImport').onclick=function(){$('fileIn').click();};
  $('fileIn').addEventListener('change',function(){if(this.files&&this.files[0])importJSON(this.files[0]);this.value='';});
  $('btnClear').onclick=function(){ask('清空所有记录？不可恢复。',function(){S.entries=[];save();renderAll();toast('已清空');});};
  $('logBody').addEventListener('click',function(e){
    var b=e.target.closest('[data-del]');if(!b)return;
    var id=b.getAttribute('data-del');
    ask('删掉这一笔？',function(){S.entries=S.entries.filter(function(x){return x.id!==id;});save();renderAll();toast('已删除');});
  });
  $('tabBar').addEventListener('click',function(e){
    var b=e.target.closest('button[data-tab]');if(!b)return;switchTab(b.dataset.tab);
  });
  var box=$('pages'),sx=0,dx=0;
  box.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;dx=0;},{passive:true});
  box.addEventListener('touchmove',function(e){dx=e.touches[0].clientX-sx;},{passive:true});
  box.addEventListener('touchend',function(){if(Math.abs(dx)>40)goPage(S.page+(dx<0?1:-1));});
  box.addEventListener('scroll',function(){
    var i=0,best=1e9;
    for(var k=0;k<box.children.length;k++){var d=Math.abs(box.children[k].offsetLeft-2-box.scrollLeft);if(d<best){best=d;i=k;}}
    if(i!==S.page&&i>=0&&i<MAJOR.length){S.page=i;renderPager();}
  },{passive:true});
}

/* ---------- 启动 ---------- */
function tick(){renderTop();if(!$('paneReport').hidden)renderReport();}
function init(){
  load();bind();
  $('ver').textContent=window.__APP_VER__||'dev';
  renderAll();
  setTimeout(checkRollover,500);
  pollAuto();setInterval(pollAuto,15000);
  setInterval(tick,60000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden){renderTop();checkRollover();pollAuto();}});
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(function(){});
}
window.__jz={switchTab:switchTab,openInput:openInput,state:S,renderAll:renderAll,goPage:goPage,scheduleReports:scheduleReports,renderAutoSheet:renderAutoSheet};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
