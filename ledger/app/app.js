/* 记账 app：三类账本 + 周期报表。纯前端，本机 localStorage。 */
(function(){
'use strict';
var KEY='jz.entries.v1', SEEN='jz.seen.v1', AUTO='jz.auto.v1';
var DEF={
  shop:{name:'店铺类',kind:'out',items:['买菜','零食','聚餐','购物','外卖','餐饮日用','教材','水电','房租（物业）','广告','员工工资']},
  home:{name:'家用类',kind:'out',items:['零食','旅游','聚餐','购物','外卖','水电','子女费用']},
  income:{name:'店铺进账',kind:'in',items:['晚托学费','小饭桌','寒暑假','购物佣金']}
};
var ORDER=['shop','home','income'];
var $=function(id){return document.getElementById(id);};
var S={entries:[],auto:[],page:0,period:'week',inCtx:null,repPeriod:null,bridge:null};

/* ---------- 数据 ---------- */
function load(){loadAuto();
  try{var raw=localStorage.getItem(KEY);var a=raw?JSON.parse(raw):[];S.entries=Array.isArray(a)?a.filter(function(e){return e&&e.amt>0;}):[];}catch(e){S.entries=[];}
}
function loadAuto(){try{var raw=localStorage.getItem(AUTO);var a=raw?JSON.parse(raw):[];S.auto=Array.isArray(a)?a:[];}catch(e){S.auto=[];}}
function saveAuto(){try{localStorage.setItem(AUTO,JSON.stringify(S.auto.slice(-300)));}catch(e){}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S.entries));}catch(e){toast('本机存储已满，导出备份后清理');}}
function seen(){try{return JSON.parse(localStorage.getItem(SEEN)||'{}');}catch(e){return {};}}
function setSeen(o){try{localStorage.setItem(SEEN,JSON.stringify(o));}catch(e){}}

function money(n){n=Number(n)||0;return n.toFixed(2);}
function ymd(d){return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());}
function p2(n){return (n<10?'0':'')+n;}
function dayStart(d){var x=new Date(d);x.setHours(0,0,0,0);return x;}
function addDays(d,n){var x=new Date(d);x.setDate(x.getDate()+n);return x;}

/* ---------- 汇总 ---------- */
function sumRange(from,to){
  var r={out:0,in:0,byCls:{shop:{},home:{},income:{}},cls:{shop:0,home:0,income:0},n:0};
  S.entries.forEach(function(e){
    var t=new Date(e.ts);if(t<from||t>=to)return;
    var amt=Number(e.amt)||0;
    if(e.cls==='income'){r.in+=amt;r.cls.income+=amt;}else{r.out+=amt;r.cls[e.cls]=(r.cls[e.cls]||0)+amt;}
    r.byCls[e.cls][e.item]=(r.byCls[e.cls][e.item]||0)+amt;r.n++;
  });
  return r;
}
function sumItemDay(cls,item){
  var d=dayStart(new Date()),e=addDays(d,1),s=0;
  S.entries.forEach(function(x){if(x.cls===cls&&x.item===item){var t=new Date(x.ts);if(t>=d&&t<e)s+=x.amt;}});
  return s;
}
function sumItemMonth(cls,item){
  var n=new Date(),from=new Date(n.getFullYear(),n.getMonth(),1),to=new Date(n.getFullYear(),n.getMonth()+1,1),s=0;
  S.entries.forEach(function(x){if(x.cls===cls&&x.item===item){var t=new Date(x.ts);if(t>=from&&t<to)s+=x.amt;}});
  return s;
}

/* ---------- 周期 ---------- */
function weekStart(d){var x=dayStart(d),w=(x.getDay()+6)%7;x.setDate(x.getDate()-w);return x;}
function periodRange(p,date){
  var d=date?new Date(date):new Date(),from,to,label;
  if(p==='week'){from=weekStart(d);to=addDays(from,7);label='周';}
  else if(p==='month'){from=new Date(d.getFullYear(),d.getMonth(),1);to=new Date(d.getFullYear(),d.getMonth()+1,1);label='月';}
  else if(p==='quarter'){var q=Math.floor(d.getMonth()/3);from=new Date(d.getFullYear(),q*3,1);to=new Date(d.getFullYear(),q*3+3,1);label='季';}
  else if(p==='half'){var h=d.getMonth()<6?0:1;from=new Date(d.getFullYear(),h*6,1);to=new Date(d.getFullYear(),h*6+6,1);label='半年';}
  else {from=new Date(d.getFullYear(),0,1);to=new Date(d.getFullYear()+1,0,1);label='年';}
  return {from:from,to:to,label:label,key:p+'|'+ymd(from)};
}
function prevPeriod(p,date){
  var r=periodRange(p,date);
  return periodRange(p,addDays(r.from,-1));
}
function fmtRange(r){
  var a=r.from,b=addDays(r.to,-1);
  var s=ymd(a).slice(5),e=ymd(b).slice(5);
  var y=a.getFullYear()+(a.getFullYear()!==b.getFullYear()?'–'+b.getFullYear():'');
  return y+' · '+s+' — '+e;
}

/* ---------- 渲染：顶部 ---------- */
function renderTop(){
  var now=new Date();$('todayStr').textContent=ymd(now);
  var wk=['日','一','二','三','四','五','六'][now.getDay()];
  $('todaySub').textContent='周'+wk+' · '+p2(now.getHours())+':'+p2(now.getMinutes());
  var d=dayStart(now),e=addDays(d,1),t=sumRange(d,e);
  var m=sumRange(new Date(now.getFullYear(),now.getMonth(),1),new Date(now.getFullYear(),now.getMonth()+1,1));
  $('ovOut').textContent=money(t.out);$('ovIn').textContent=money(t.in);
  $('ovNet').textContent=money(m.in-m.out);
  $('ovOutD').textContent='店铺 '+money(t.cls.shop)+' · 家用 '+money(t.cls.home);
  $('ovInD').textContent='本月 '+money(m.in);
  $('ovNetD').textContent='支出 '+money(m.out)+' · 进账 '+money(m.in);
  $('ovCnt').textContent=t.n?'今日已记 '+t.n+' 笔':'今日还没记';
}

/* ---------- 渲染：书页 ---------- */
function renderPages(){
  var box=$('pages');box.innerHTML='';
  ORDER.forEach(function(cls,pi){
    var def=DEF[cls];
    var pg=document.createElement('div');pg.className='page';
    var totalMonth=0;
    var html='<div class="page-h"><div><div class="pn">第 '+(pi+1)+' 页 / 共 4 页</div>'+
      '<div class="ph">'+def.name+'<em>'+(def.kind==='in'?'进账':'支出')+'</em></div></div><div class="sp"></div>'+
      '<div class="pt" id="pt_'+cls+'"><b>—</b>本月合计</div></div><div class="page-b">';
    def.items.forEach(function(item,i){
      var dsum=sumItemDay(cls,item),msum=sumItemMonth(cls,item);totalMonth+=msum;
      html+='<div class="row" data-cls="'+cls+'" data-item="'+item+'">'+
        '<div class="nm">'+item+'</div>'+
        '<div class="mt"><b'+(dsum?'':' style="color:#C9C9D2"')+'>'+(dsum?money(dsum):'—')+'</b>本月 '+money(msum)+'</div>'+
        '<button class="add'+(def.kind==='in'?' in':'')+'" data-add="'+cls+'|'+item+'" aria-label="记 '+item+'">+</button></div>';
    });
    html+='</div>';
    pg.innerHTML=html;
    box.appendChild(pg);
    var pt=pg.querySelector('#pt_'+cls);
    if(pt)pt.innerHTML='<b>'+money(totalMonth)+'</b>本月合计';
  });
  // 第 4 页：自动账本
  var ap=document.createElement('div');ap.className='page';ap.id='autoPage';
  ap.innerHTML='<div class="page-h"><div><div class="pn">第 4 页 / 共 4 页</div>'+
    '<div class="ph">自动账本<em>支付监听</em></div></div><div class="sp"></div>'+
    '<div class="pt"><b id="autoCnt">0</b>待归类</div></div>'+
    '<div class="page-b" id="autoBody"></div>';
  box.appendChild(ap);
  renderAutoPage();
  var pager=$('pager');pager.innerHTML='';
  var prev=document.createElement('button');prev.textContent='‹ 上一页';prev.onclick=function(){goPage(S.page-1);};
  pager.appendChild(prev);
  for(var di=0;di<4;di++){var dot=document.createElement('i');dot.className=di===S.page?'on':'';pager.appendChild(dot);}
  var next=document.createElement('button');next.textContent='下一页 ›';next.onclick=function(){goPage(S.page+1);};
  pager.appendChild(next);
  box.scrollTo({left:S.page*box.clientWidth,behavior:'auto'});
}
function goPage(i){
  S.page=Math.max(0,Math.min(3,i));
  var box=$('pages'),el=box.children[S.page];box.scrollTo({left:el?el.offsetLeft-2:0,behavior:'auto'});
  renderPager();
}
function renderPager(){
  var dots=document.querySelectorAll('#pager i');
  for(var i=0;i<dots.length;i++)dots[i].className=i===S.page?'on':'';
}

/* ---------- 记一笔 ---------- */
function openInput(cls,item){
  var def=DEF[cls];S.inCtx={cls:cls,item:item};
  $('inTitle').textContent=item;
  $('inSub').textContent=def.name+' · '+(def.kind==='in'?'进账':'支出');
  $('inLabel').textContent=def.kind==='in'?'进账多少元':'消费多少元';
  $('inAmt').value='';
  var live=sumItemDay(cls,item);
  $('inLive').innerHTML=live?('今天 <b>¥'+money(live)+'</b> · 本月 <b>¥'+money(sumItemMonth(cls,item))+'</b>'):'今天这类还没有记录 · 本月 ¥'+money(sumItemMonth(cls,item));
  var chips=$('inChips');chips.innerHTML='';
  [5,10,20,50,100,200].forEach(function(v){
    var b=document.createElement('button');b.textContent='+'+v;
    b.onclick=function(){var cur=parseFloat($('inAmt').value)||0;$('inAmt').value=String((cur+v).toFixed(2)).replace(/\.00$/,'');updateLive();};
    chips.appendChild(b);
  });
  $('inMask').classList.add('open');
  setTimeout(function(){$('inAmt').focus();},60);
}
function updateLive(){
  if(!S.inCtx)return;
  var v=parseFloat($('inAmt').value)||0;
  var live=sumItemDay(S.inCtx.cls,S.inCtx.item);
  $('inLive').innerHTML=live?('今天 <b>¥'+money(live)+'</b> · 本月 <b>¥'+money(sumItemMonth(S.inCtx.cls,S.inCtx.item))+'</b>'):'今天这类还没有记录 · 本月 ¥'+money(sumItemMonth(S.inCtx.cls,S.inCtx.item));
}
function closeInput(){$('inMask').classList.remove('open');S.inCtx=null;}
function saveInput(){
  if(!S.inCtx)return;
  var v=parseFloat($('inAmt').value);
  if(!isFinite(v)||v<=0){toast('金额要大于 0');return;}
  S.entries.push({id:'e'+Date.now()+Math.random().toString(36).slice(2,6),ts:Date.now(),cls:S.inCtx.cls,item:S.inCtx.item,amt:Math.round(v*100)/100});
  save();
  var def=DEF[S.inCtx.cls];
  toast('已记 '+def.name+' · '+S.inCtx.item+' ¥'+money(v));
  closeInput();renderAll();
}

/* ---------- 报表 ---------- */
function repHTML(r){
  var out=[];
  out.push('<div class="sum"><div class="s"><div class="k">支出合计</div><div class="v num">¥'+money(r.out)+'</div></div>'+
    '<div class="s"><div class="k">进账合计</div><div class="v in num">¥'+money(r.in)+'</div></div></div>');
  ORDER.forEach(function(cls){
    var def=DEF[cls],items=r.byCls[cls],total=0,rows=[];
    Object.keys(items).forEach(function(k){total+=items[k];rows.push([k,items[k]]);});
    rows.sort(function(a,b){return b[1]-a[1];});
    out.push('<details class="grp"><summary><span class="gname">'+def.name+'</span>'+
      '<span class="gsum'+(def.kind==='in'?' in':'')+'">'+money(total)+'</span></summary>');
    if(!rows.length)out.push('<div class="d empty" style="padding-left:4px">没有记录</div>');
    rows.forEach(function(x){out.push('<div class="d"><span>'+x[0]+'</span><span class="sp"></span><b>'+money(x[1])+'</b></div>');});
    out.push('</details>');
  });
  out.push('<div class="live" style="margin-top:6px">共 '+r.n+' 笔 · 支出 '+money(r.out)+' · 进账 '+money(r.in)+' · 净 '+(r.in-r.out>=0?'+':'')+money(r.in-r.out)+'</div>');
  return out.join('');
}
function renderReport(){
  var r=periodRange(S.period);
  $('repRange').textContent=fmtRange(r);
  $('repBody').innerHTML=repHTML(sumRange(r.from,r.to));
  var segs=document.querySelectorAll('#repSeg button');
  for(var i=0;i<segs.length;i++)segs[i].className=segs[i].dataset.p===S.period?'on':'';
  var recent=S.entries.slice().sort(function(a,b){return b.ts-a.ts;}).slice(0,6);
  $('repRecent').innerHTML=recent.length?recent.map(function(e){
    var d=new Date(e.ts);
    return '<div class="e"><div class="ic'+(e.cls==='income'?' in':'')+'">'+(e.cls==='income'?'收':'支')+'</div>'+
      '<div class="tx"><b>'+e.item+(e.src==='auto'?' <span class="tag">自动</span>':'')+'</b><span>'+DEF[e.cls].name+' · '+p2(d.getMonth()+1)+'-'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())+'</span></div>'+
      '<div class="am'+(e.cls==='income'?' in':'')+'">'+(e.cls==='income'?'+':'−')+money(e.amt)+'</div></div>';
  }).join(''):'<div class="empty">还没有记录</div>';
}

/* ---------- 记录 ---------- */
function renderLog(){
  var list=S.entries.slice().sort(function(a,b){return b.ts-a.ts;});
  $('logCnt').textContent=list.length?list.length+' 笔':'—';
  $('logSub').textContent=list.length?'按天归总 · 最新在上':'—';
  if(!list.length){$('logBody').innerHTML='<div class="empty">还没有记录，回明细页点 + 记第一笔</div>';return;}
  var days={},order=[];
  list.forEach(function(e){var k=ymd(new Date(e.ts));if(!days[k]){days[k]=[];order.push(k);}days[k].push(e);});
  var html='';
  order.forEach(function(k){
    var arr=days[k],o=0,i=0;
    arr.forEach(function(e){if(e.cls==='income')i+=e.amt;else o+=e.amt;});
    html+='<div class="day"><div class="day-h"><b>'+k+'</b><span>'+arr.length+' 笔</span><div class="sp"></div>'+
      '<em>支 '+money(o)+' · 收 '+money(i)+'</em></div>';
    arr.forEach(function(e){
      html+='<div class="e"><div class="ic'+(e.cls==='income'?' in':'')+'">'+(e.cls==='income'?'收':'支')+'</div>'+
        '<div class="tx"><b>'+e.item+(e.src==='auto'?' <span class="tag">自动</span>':'')+'</b><span>'+DEF[e.cls].name+' · '+p2(new Date(e.ts).getHours())+':'+p2(new Date(e.ts).getMinutes())+'</span></div>'+
        '<div class="am'+(e.cls==='income'?' in':'')+'">'+(e.cls==='income'?'+':'−')+money(e.amt)+'</div>'+
        '<button class="del" data-del="'+e.id+'">×</button></div>';
    });
    html+='</div>';
  });
  $('logBody').innerHTML=html;
}

/* ---------- 自动报表 ---------- */
function checkRollover(){
  var sc=seen(),now=new Date(),due=[];
  ['week','month','quarter','half','year'].forEach(function(p){
    var cur=periodRange(p,now);
    var last=sc[p];
    if(!last){sc[p]=cur.key;return;}
    if(last!==cur.key){
      var prev=prevPeriod(p,now);
      due.push({p:p,prev:prev,key:cur.key});
      sc[p]=cur.key;
    }
  });
  setSeen(sc);
  if(due.length){
    // 弹最大周期那一期
    var pick=due.sort(function(a,b){return periodRank(b.p)-periodRank(a.p);})[0];
    openReport(pick.p,pick.prev,true);
  }
}
function periodRank(p){return {week:1,month:2,quarter:3,half:4,year:5}[p]||0;}
function openReport(p,range,auto){
  S.repPeriod=range||periodRange(p);
  $('rpTitle').textContent=(auto?'上一'+(p==='week'?'周':p==='month'?'月':p==='quarter'?'季':p==='half'?'半年':'年')+'报表':periodRange(p).label+'报表');
  $('rpSub').textContent='到期自动汇总 · 可切换周期';
  $('rpRange').textContent=fmtRange(S.repPeriod);
  $('rpBody').innerHTML=repHTML(sumRange(S.repPeriod.from,S.repPeriod.to));
  var nav=$('rpNav');nav.innerHTML='';
  [['week','周'],['month','月'],['quarter','季'],['half','半年'],['year','年']].forEach(function(x){
    var b=document.createElement('button');b.textContent=x[1];if(x[0]===p)b.className='on';
    b.onclick=function(){S.repPeriod=periodRange(x[0]);$('rpRange').textContent=fmtRange(S.repPeriod);
      $('rpBody').innerHTML=repHTML(sumRange(S.repPeriod.from,S.repPeriod.to));
      var bs=nav.querySelectorAll('button');for(var i=0;i<bs.length;i++)bs[i].className=bs[i]===b?'on':'';};
    nav.appendChild(b);
  });
  $('repMask').classList.add('open');
}

/* ---------- 导出/导入/清空 ---------- */
function exportJSON(){
  var data={app:'记账',ver:window.__APP_VER__||'dev',exportedAt:new Date().toISOString(),entries:S.entries};
  var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='记账备份-'+ymd(new Date())+'.json';document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);
  toast('已导出备份');
}
function importJSON(file){
  var fr=new FileReader();
  fr.onload=function(){
    try{
      var d=JSON.parse(String(fr.result)),arr=Array.isArray(d)?d:(d.entries||[]);
      var ids={};S.entries.forEach(function(e){ids[e.id]=1;});
      var add=0;
      arr.forEach(function(e){
        if(!e||!e.cls||!DEF[e.cls]||!e.item||!(e.amt>0))return;
        var id=e.id||('i'+Date.now()+Math.random().toString(36).slice(2,6));
        if(ids[id])return;ids[id]=1;
        S.entries.push({id:id,ts:Number(e.ts)||Date.now(),cls:e.cls,item:e.item,amt:Number(e.amt)});add++;
      });
      save();renderAll();toast('导入 '+add+' 笔');
    }catch(err){toast('文件解析失败');}
  };
  fr.readAsText(file);
}


/* ---------- 自动账本（支付监听） ---------- */
function autoPending(){return S.auto.filter(function(a){return !a.done&&!a.ignored;});}
function renderAutoPage(){
  var body=$('autoBody');if(!body)return;
  var pend=autoPending(),cnt=$('autoCnt');
  if(cnt)cnt.textContent=pend.length;
  if(!pend.length){
    body.innerHTML='<div class="empty">还没有自动记录<br><span style="font-size:10px;line-height:1.6">在「设置」里打开支付监听，微信/支付宝的收付款通知会自动进这本账，<br>归类或剔除都由你决定。</span></div>';
    return;
  }
  body.innerHTML=pend.slice().reverse().map(function(a){
    var d=new Date(a.ts);
    return '<div class="arow"><div class="a1"><span class="tag">自动</span>'+
      '<b class="'+(a.kind==='in'?'in':'')+'">'+(a.kind==='in'?'+':'−')+money(a.amt)+'</b>'+
      '<span class="asrc">'+a.src+' · '+p2(d.getMonth()+1)+'-'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())+'</span></div>'+
      '<div class="a2">'+
      (a.kind==='in'?'<button data-acls="income" data-aid="'+a.id+'">归进账</button>':
        '<button data-acls="shop" data-aid="'+a.id+'">归店铺</button><button data-acls="home" data-aid="'+a.id+'">归家用</button>')+
      '<button data-aign="'+a.id+'" class="ign">剔除</button></div></div>';
  }).join('');
}
function classifyAuto(id,cls){
  var a=null;S.auto.forEach(function(x){if(x.id===id)a=x;});
  if(!a||a.done)return;
  a.done=true;
  S.entries.push({id:'a'+id,ts:a.ts,cls:cls,item:'自动识别',amt:a.amt,src:'auto'});
  save();saveAuto();renderAll();toast('已归入'+DEF[cls].name);
}
function ignoreAuto(id){
  S.auto.forEach(function(x){if(x.id===id)x.ignored=true;});
  saveAuto();renderAutoPage();toast('已剔除，不会计入账本');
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
    if(n){saveAuto();renderPages();toast('自动记了 '+n+' 笔');}
  }).catch(function(){});
}
function setPayStatus(){
  var el=$('payState');if(!el)return;
  var b=payBridge();
  if(!b){el.textContent='网页版不可用';return;}
  if(b.isEnabled){b.isEnabled().then(function(r){el.textContent=r&&r.enabled?'监听中':'未开启';}).catch(function(){el.textContent='—';});}
  else el.textContent='已内置';
}
function openPaySettings(){
  var b=payBridge();
  if(!b){toast('网页版不支持，装 APK 后用');return;}
  if(b.openSettings)b.openSettings().catch(function(){toast('打不开系统设置');});
  else toast('请在系统设置里开通知使用权');
}
function notiBridge(){return (window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.LocalNotifications)||null;}
function scheduleReports(){
  var ln=notiBridge();
  if(!ln){toast('网页版通知受限，装 APK 后可用');return;}
  ln.requestPermissions().then(function(p){
    if(p.display!=='granted'){toast('通知权限未开');return;}
    var list=[
      {id:101,title:'记账 · 周报',body:'上周的账已汇总，点开看明细',schedule:{on:{weekday:2,hour:9,minute:0},allowWhileIdle:true}},
      {id:102,title:'记账 · 月报',body:'上个月的账已汇总，点开看明细',schedule:{on:{day:1,hour:9,minute:0},allowWhileIdle:true}}
    ];
    ln.schedule({notifications:list}).then(function(){toast('已排好周一/每月 1 号 9:00 提醒');}).catch(function(){toast('排程失败');});
  }).catch(function(){toast('通知权限未开');});
}

/* ---------- 事件 ---------- */
function toast(msg){
  var t=$('toast');t.textContent=msg;t.classList.add('show');
  clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove('show');},1800);
}
function renderAll(){
  renderTop();renderPages();renderReport();renderLog();
  $('setSeen').textContent='自动汇总已开启';
}

function bind(){
  // 书页点击
  $('pages').addEventListener('click',function(e){
    var add=e.target.closest('[data-add]');
    if(add){var p=add.getAttribute('data-add').split('|');openInput(p[0],p[1]);return;}
    var row=e.target.closest('.row');
    if(row){openInput(row.dataset.cls,row.dataset.item);return;}
    var cl=e.target.closest('[data-acls]');
    if(cl){classifyAuto(cl.getAttribute('data-aid'),cl.getAttribute('data-acls'));return;}
    var ig=e.target.closest('[data-aign]');
    if(ig){ignoreAuto(ig.getAttribute('data-aign'));}
  });
  $('inClose').onclick=closeInput;$('inCancel').onclick=closeInput;
  $('inSave').onclick=saveInput;
  $('inAmt').addEventListener('input',updateLive);
  $('inAmt').addEventListener('keydown',function(e){if(e.key==='Enter')saveInput();});
  $('inMask').addEventListener('click',function(e){if(e.target===$('inMask'))closeInput();});
  // 报表切换
  $('repSeg').addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;S.period=b.dataset.p;renderReport();
  });
  $('rpClose').onclick=function(){$('repMask').classList.remove('open');};
  $('rpOk').onclick=function(){$('repMask').classList.remove('open');};
  $('repMask').addEventListener('click',function(e){if(e.target===$('repMask'))$('repMask').classList.remove('open');});
  // 删除记录
  $('logBody').addEventListener('click',function(e){
    var b=e.target.closest('[data-del]');if(!b)return;
    var id=b.getAttribute('data-del');
    if(!confirmBox('删掉这一笔？'))return;
    S.entries=S.entries.filter(function(x){return x.id!==id;});save();renderAll();toast('已删除');
  });
  // 设置
  var pob=$('btnPay');if(pob)pob.onclick=openPaySettings;
  var pst=$('payState');
  var nb=$('btnNoti');if(nb)nb.onclick=scheduleReports;
  $('btnExport').onclick=exportJSON;
  $('btnImport').onclick=function(){$('fileIn').click();};
  $('fileIn').addEventListener('change',function(){if(this.files&&this.files[0])importJSON(this.files[0]);this.value='';});
  $('btnClear').onclick=function(){
    if(!confirmBox('清空所有记录？此操作不可恢复。'))return;
    S.entries=[];save();renderAll();toast('已清空');
  };
  // 底部导航
  $('tabBar').addEventListener('click',function(e){
    var b=e.target.closest('button[data-tab]');if(!b)return;switchTab(b.dataset.tab);
  });
  // 书页滑动
  var box=$('pages'),sx=0,dx=0;
  box.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;dx=0;},{passive:true});
  box.addEventListener('touchmove',function(e){dx=e.touches[0].clientX-sx;},{passive:true});
  box.addEventListener('touchend',function(){
    if(Math.abs(dx)>40){goPage(S.page+(dx<0?1:-1));}
  });
  box.addEventListener('scroll',function(){
    var i=0,best=1e9;for(var k=0;k<box.children.length;k++){var d=Math.abs(box.children[k].offsetLeft-2-box.scrollLeft);if(d<best){best=d;i=k;}}
    if(i!==S.page&&i>=0&&i<=3){S.page=i;renderPager();}
  },{passive:true});
}
function switchTab(t){
  var map={home:'paneHome',report:'paneReport',log:'paneLog',set:'paneSet'};
  Object.keys(map).forEach(function(k){$(map[k]).hidden=k!==t;});
  var bs=$('tabBar').querySelectorAll('button');
  for(var i=0;i<bs.length;i++)bs[i].className=bs[i].dataset.tab===t?'on':'';
  if(t==='report')renderReport();
  if(t==='log')renderLog();
  if(t==='home')renderTop();
  window.scrollTo({top:0,behavior:'auto'});
}
/* 自定义确认：用系统 alert 风格改为双按钮卡片 */
function confirmBox(msg){
  // 轻量：复用浏览器 confirm，保证同步语义；用户已统一提示页，这里保持可用
  try{return window.confirm(msg);}catch(e){return false;}
}

/* ---------- 启动 ---------- */
function tick(){
  renderTop();
  if(!$('paneReport').hidden)renderReport();
}
function init(){
  load();bind();
  $('ver').textContent=window.__APP_VER__||'dev';
  renderAll();
  // 周期跨期自动报表
  setTimeout(checkRollover,400);
  pollAuto();
  setInterval(pollAuto,15000);
  setPayStatus();
  // 每分钟刷新“今天/本月”
  setInterval(tick,60000);
  // 日期回前台再核对
  document.addEventListener('visibilitychange',function(){if(!document.hidden){renderTop();checkRollover();}});
  if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(function(){});}
}
window.__jz={switchTab:switchTab,openInput:openInput,state:S,renderAll:renderAll,goPage:goPage,scheduleReports:scheduleReports};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
