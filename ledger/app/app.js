/* 记账：三类横滑卡片 + 日历 + 折叠报表 + 周期财报弹框 + 自动账本。本机存储。 */
(function(){
'use strict';
var KEY='jz.entries.v1', SEEN='jz.seen.v1', AUTO='jz.auto.v1', CAL='jz.cal.v1';
var DEF={
  shop:{name:'店铺',kind:'out',items:['买菜','零食','聚餐','购物','外卖','餐饮日用','教材','水电','房租（物业）','广告','员工工资']},
  income:{name:'进账',kind:'in',items:['晚托学费','小饭桌','寒暑假','购物佣金']},
  home:{name:'家用',kind:'out',items:['零食','旅游','聚餐','购物','外卖','水电','子女费用']}
};
var MAJOR=['shop','income','home'];
var ICON={
'买菜':'<svg viewBox="0 0 24 24"><path d="M4 9h16l-1.6 9.5H5.6L4 9Z"/><path d="M9 9 8 5M15 9l1-4"/><path d="M9 13v3M15 13v3"/></svg>',
'零食':'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M9 10h.01M14 8h.01M15 13h.01M10 16h.01"/></svg>',
'聚餐':'<svg viewBox="0 0 24 24"><path d="M7 3v18"/><path d="M5 3v5a2 2 0 0 0 4 0V3"/><path d="M16 3c2 2 2 6 0 8v10"/></svg>',
'购物':'<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
'外卖':'<svg viewBox="0 0 24 24"><circle cx="6" cy="17" r="2"/><circle cx="18" cy="17" r="2"/><path d="M7 17h8l3-6h-4"/><path d="M7 6h3l3 5"/></svg>',
'餐饮日用':'<svg viewBox="0 0 24 24"><path d="M10 3h4v3l2 2v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l2-2V3Z"/><path d="M8 12h8"/></svg>',
'教材':'<svg viewBox="0 0 24 24"><path d="M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4V5Z"/><path d="M20 5h-5a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h5V5Z"/></svg>',
'水电':'<svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg>',
'房租（物业）':'<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10"/></svg>',
'广告':'<svg viewBox="0 0 24 24"><path d="M4 10v4l4 1 9 4V5l-9 4-4 1Z"/><path d="M18 9a3 3 0 0 1 0 6"/></svg>',
'员工工资':'<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.4"/><path d="M15 20a5 5 0 0 1 6-4.6"/></svg>',
'旅游':'<svg viewBox="0 0 24 24"><path d="M3 13l18-8-8 18-3-7-7-3Z"/></svg>',
'子女费用':'<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="5"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="7" r="2"/></svg>',
'晚托学费':'<svg viewBox="0 0 24 24"><path d="M6 9a6 6 0 0 1 12 0v11H6V9Z"/><path d="M9 9V7a3 3 0 0 1 6 0v2"/><path d="M9 14h6"/></svg>',
'小饭桌':'<svg viewBox="0 0 24 24"><path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M8 8c0-2 1-3 2-3M12 7c0-2 1-3 2-3"/></svg>',
'寒暑假':'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg>',
'购物佣金':'<svg viewBox="0 0 24 24"><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/><path d="M3 4h2l2.5 10h10L20 7H6"/></svg>'};
var QUOTES=['不积跬步，无以至千里。','记清一笔，胜过空想一堆。','钱要花在明处，账要记在当下。','小账不清，大账必乱。','今天省下的一笔，是明天的底气。','常将有日思无日，莫待无时思有时。','记账不是抠，是让每笔钱都有交代。','存钱如针挑土，花钱如水推沙。','把日子记明白，日子就不慌。','量入为出，细水长流。','账本清，心里静。','先记后花，少后悔。','一笔一笔来，月末不头疼。','看清花在哪，才知道往哪省。'];
var $=function(id){return document.getElementById(id);};
var S={entries:[],auto:[],page:0,bridge:null,calY:0,calM:0,selDay:null};

/* ---------- 数据 ---------- */
function load(){
  loadAuto();
  try{var raw=localStorage.getItem(KEY),a=raw?JSON.parse(raw):[];S.entries=Array.isArray(a)?a.filter(function(e){return e&&e.amt>0;}):[];}catch(e){S.entries=[];}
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
function dayWin(d){var s=dayStart(d||new Date());return [s,addDays(s,1)];}
function monthWin(d){var n=d?new Date(d):new Date();return [new Date(n.getFullYear(),n.getMonth(),1),new Date(n.getFullYear(),n.getMonth()+1,1)];}

/* ---------- 汇总 ---------- */
function sumRange(from,to){
  var r={out:0,in:0,byCls:{shop:{},income:{},home:{}},cls:{shop:0,income:0,home:0},n:0};
  S.entries.forEach(function(e){
    var t=new Date(e.ts);if(t<from||t>=to)return;
    var amt=Number(e.amt)||0;
    if(e.cls==='income'){r.in+=amt;r.cls.income+=amt;}else{r.out+=amt;r.cls[e.cls]=(r.cls[e.cls]||0)+amt;}
    r.byCls[e.cls][e.item]=(r.byCls[e.cls][e.item]||0)+amt;r.n++;
  });
  return r;
}
function dayTotals(d){return sumRange(dayWin(d)[0],dayWin(d)[1]);}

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
function fmtRange(r){var a=r.from,b=addDays(r.to,-1);
  return a.getFullYear()+'.'+p2(a.getMonth()+1)+'.'+p2(a.getDate())+' — '+
    (a.getFullYear()!==b.getFullYear()?b.getFullYear()+'.':'')+p2(b.getMonth()+1)+'.'+p2(b.getDate());}

/* ---------- 记账页 ---------- */
function renderBook(){
  var box=$('pages');box.innerHTML='';
  var m=sumRange(monthWin()[0],monthWin()[1]);
  MAJOR.forEach(function(cls){
    var def=DEF[cls],isIn=def.kind==='in';
    var pg=document.createElement('div');pg.className='cpage';
    var html='<div class="cpage-h"><div class="ct">'+def.name+'</div><div class="cw">'+
      (isIn?'进账':'消费')+'</div><div class="sp"></div>'+
      '<div class="cs"><b>'+m.n+' 笔</b>本月</div></div>'+
      '<div class="group-h"><span class="gn">'+def.name+'</span><span class="gs">'+(isIn?'进账':'支出')+'</span></div>'+
      '<div class="rows">'+
      '<button class="irow custom" data-add="'+cls+'|__custom__">'+
      '<span class="ico"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span>'+
      '<span class="lb">自定义<em>记账</em></span></button>';
    def.items.forEach(function(item){
      html+='<button class="irow'+(isIn?' in':'')+'" data-add="'+cls+'|'+item+'">'+
        '<span class="ico">'+(ICON[item]||'')+'</span><span class="lb">'+item+'</span></button>';
    });
    html+='</div>';
    pg.innerHTML=html;box.appendChild(pg);
  });
  var pager=$('pager');pager.innerHTML='';
  var prev=document.createElement('button');prev.textContent='‹';prev.onclick=function(){goPage(S.page-1);};
  pager.appendChild(prev);
  for(var i=0;i<MAJOR.length;i++){var dot=document.createElement('i');dot.className=i===S.page?'on':'';pager.appendChild(dot);}
  var next=document.createElement('button');next.textContent='›';next.onclick=function(){goPage(S.page+1);};
  pager.appendChild(next);
  box.scrollTo({left:S.page*(box.scrollWidth/3),behavior:'auto'});
  requestAnimationFrame(function(){var el=box.children[S.page];if(el)box.scrollLeft=el.offsetLeft;});
}
function goPage(i){
  S.page=Math.max(0,Math.min(MAJOR.length-1,i));
  var box=$('pages'),el=box.children[S.page];
  box.scrollTo({left:el?el.offsetLeft:0,behavior:'smooth'});
  renderPager();
}
function nearestPage(){
  var box=$('pages'),best=0,bd=1e9;
  for(var k=0;k<box.children.length;k++){
    var d=Math.abs(box.children[k].offsetLeft-box.scrollLeft);
    if(d<bd){bd=d;best=k;}
  }
  return best;
}
function renderPager(){var ds=document.querySelectorAll('#pager i');for(var i=0;i<ds.length;i++)ds[i].className=i===S.page?'on':'';}

/* ---------- 输入 ---------- */
function openInput(cls,item,custom){
  S.inCtx={cls:cls,item:item,custom:!!custom};
  var def=DEF[cls],isIn=def.kind==='in';
  $('inTitle').textContent=custom?'自定义':item;
  $('inSub').textContent=def.name+' · '+(isIn?'进账':'支出');
  var nl=$('inNameLab'),nb=$('inNameBox');
  if(custom){
    nl.style.display='block';nb.style.display='block';
    var last='';try{last=localStorage.getItem('jz.cname.'+cls)||'';}catch(e){}
    $('inName').value=last;
  }else{
    nl.style.display='none';nb.style.display='none';$('inName').value='';
  }
  $('inLabel').textContent=isIn?'进账多少元':'消费多少元';
  $('inAmt').value='';updateLive();
  var chips=$('inChips');chips.innerHTML='';
  [5,10,20,50,100,200].forEach(function(v){
    var b=document.createElement('button');b.type='button';b.textContent='+'+v;
    b.onclick=function(){var c=parseFloat($('inAmt').value)||0;$('inAmt').value=String(+(c+v).toFixed(2));updateLive();};
    chips.appendChild(b);
  });
  $('inMask').classList.add('open');
  setTimeout(function(){(custom?$('inName'):$('inAmt')).focus();},80);
}
function itemSum(cls,item,from,to){var s=0;S.entries.forEach(function(x){if(x.cls!==cls||x.item!==item)return;var t=new Date(x.ts);if(t>=from&&t<to)s+=x.amt;});return s;}
function curItem(){
  if(!S.inCtx)return '';
  if(!S.inCtx.custom)return S.inCtx.item;
  return (($('inName').value||'').trim())||'自定义';
}
function updateLive(){
  if(!S.inCtx)return;
  var d=dayWin(),m=monthWin(),it=curItem();
  $('inLive').innerHTML='今天 <b>¥'+money(itemSum(S.inCtx.cls,it,d[0],d[1]))+'</b> · 本月 <b>¥'+money(itemSum(S.inCtx.cls,it,m[0],m[1]))+'</b>';
}
function closeInput(){$('inMask').classList.remove('open');S.inCtx=null;}
function saveInput(){
  if(!S.inCtx)return;
  var v=parseFloat($('inAmt').value);
  if(!isFinite(v)||v<=0){toast('额度要大于 0');return;}
  var name=curItem();
  if(S.inCtx.custom){try{localStorage.setItem('jz.cname.'+S.inCtx.cls,name);}catch(e){}}
  S.entries.push({id:'e'+Date.now()+Math.random().toString(36).slice(2,6),ts:Date.now(),
    cls:S.inCtx.cls,item:name,amt:Math.round(v*100)/100});
  save();toast('已记 '+name+' ¥'+money(v));closeInput();renderAll();
}

/* ---------- 日历 ---------- */
function renderCalendar(){
  var now=new Date();
  if(!S.calY){S.calY=now.getFullYear();S.calM=now.getMonth();}
  var y=S.calY,m=S.calM;
  $('calTitle').textContent=y+' 年 '+(m+1)+' 月';
  var first=new Date(y,m,1),start=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate();
  var prevDays=new Date(y,m,0).getDate();
  var cells=[],d;
  for(var i=start-1;i>=0;i--)cells.push({d:prevDays-i,off:true,date:new Date(y,m-1,prevDays-i)});
  for(d=1;d<=days;d++)cells.push({d:d,off:false,date:new Date(y,m,d)});
  var tail=42-cells.length;
  for(d=1;d<=tail;d++)cells.push({d:d,off:true,date:new Date(y,m+1,d)});
  var today=ymd(now),html='';
  cells.forEach(function(c){
    var t=dayTotals(c.date),k=ymd(c.date);
    html+='<button class="'+(c.off?'off ':'')+(k===today?'today ':'')+(k===S.selDay?'sel':'')+'" data-day="'+k+'">'+
      '<span>'+c.d+'</span><span class="d out" style="'+(t.out?'':'visibility:hidden')+'"></span>'+
      '<span class="d in" style="'+(t.in?'':'visibility:hidden')+'"></span></button>';
  });
  $('calBody').innerHTML=html;
  var mw=monthWin(new Date(y,m,1)),ms=sumRange(mw[0],mw[1]);
  $('calFootTxt').textContent='本月 支 ¥'+money(ms.out)+' · 收 ¥'+money(ms.in);
}
function openDay(key){
  S.selDay=key;renderCalendar();
  var d=new Date(key+'T00:00:00'),w=dayWin(d);
  var list=S.entries.filter(function(e){var t=new Date(e.ts);return t>=w[0]&&t<w[1];}).sort(function(a,b){return b.ts-a.ts;});
  var t=sumRange(w[0],w[1]);
  $('dayTitle').textContent=key+' 明细';
  $('daySub').textContent='支 ¥'+money(t.out)+' · 收 ¥'+money(t.in)+' · 净 ¥'+money(t.in-t.out)+' · '+list.length+' 笔';
  $('dayBody').innerHTML=list.length?list.map(function(e){
    var isIn=e.cls==='income';
    return '<div class="e"><div class="ic'+(isIn?' in':'')+'">'+(isIn?'收':'支')+'</div>'+
      '<div class="tx"><b>'+e.item+(e.src==='auto'?'<span class="tag">自动</span>':'')+'</b>'+
      '<span>'+DEF[e.cls].name+' · '+p2(new Date(e.ts).getHours())+':'+p2(new Date(e.ts).getMinutes())+'</span></div>'+
      '<div class="am'+(isIn?' in':'')+'">'+(isIn?'+':'−')+money(e.amt)+'</div></div>';
  }).join(''):'<div class="empty">这一天没有记录</div>';
  $('dayMask').classList.add('open');
}

/* ---------- 报表折叠 ---------- */
function repHTML(r){
  var out=['<div class="sum"><div class="s"><div class="k">支出合计</div><div class="v num">¥'+money(r.out)+'</div></div>'+
    '<div class="s"><div class="k">进账合计</div><div class="v in num">¥'+money(r.in)+'</div></div></div>'];
  MAJOR.forEach(function(cls){
    var def=DEF[cls],items=r.byCls[cls],total=0,rows=[],isIn=cls==='income';
    Object.keys(items).forEach(function(k){total+=items[k];rows.push([k,items[k]]);});
    rows.sort(function(a,b){return b[1]-a[1];});
    out.push('<details class="grp"><summary><span class="gname">'+def.name+'</span>'+
      '<span class="gsum'+(isIn?' in':'')+'">'+money(total)+'</span></summary>');
    if(!rows.length)out.push('<div class="d empty" style="padding-left:4px">没有记录</div>');
    rows.forEach(function(x){out.push('<div class="d"><span>'+x[0]+'</span><span class="sp"></span><b>'+money(x[1])+'</b></div>');});
    out.push('</details>');
  });
  out.push(adviceHTML(r));
  return out.join('');
}
function adviceList(r){
  var a=[],topItem=null,topAmt=0;
  MAJOR.forEach(function(cls){
    Object.keys(r.byCls[cls]).forEach(function(k){
      if(r.byCls[cls][k]>topAmt){topAmt=r.byCls[cls][k];topItem={k:k,cls:cls};}
    });
  });
  if(!r.n)a.push('这段还没有记录，先记 3 笔就能看出趋势。');
  if(r.out>0&&r.in>0&&r.out>r.in)a.push('支出高于进账，先看店铺里最大的两项能不能压一压。');
  else if(r.out>0&&r.in>0&&r.out/r.in>0.8)a.push('支出已接近进账，留一点缓冲更稳。');
  if(topItem&&r.out>0&&topAmt/r.out>0.35)a.push('「'+topItem.k+'」占支出 '+(topAmt/r.out*100).toFixed(0)+'%，建议单独拆开记，便于下期对比。');
  var incCount=Object.keys(r.byCls.income).length;
  if(r.in>0&&incCount<=1)a.push('进账来源偏集中，记账时把晚托/小饭桌/寒暑假分开。');
  a.push('固定支出先记全，零散支出当日补，下期报表才准。');
  return a;
}
function adviceHTML(r){
  var a=adviceList(r),h='<div class="tip"><b>改善建议</b><br>';
  a.forEach(function(x){h+='· '+x+'<br>';});
  return h+'</div>';
}
function renderFolds(){
  var defs=[['week','周报'],['month','月报'],['quarter','季报']];
  var html='';
  defs.forEach(function(x){
    var r=periodRange(x[0]),s=sumRange(r.from,r.to),net=s.in-s.out;
    html+='<div class="card"><div class="card-b" style="padding:8px 10px 10px">'+
      '<details class="fold"><summary><span class="fl">'+x[1]+'</span>'+
      '<span class="fr">'+fmtRange(r)+' · 支 <b>'+money(s.out)+'</b> 收 <b>'+money(s.in)+
      '</b> 净 <b class="'+(net<0?'neg':'pos')+'">'+money(net)+'</b></span>'+
      '<span class="caret">▸</span></summary>'+
      '<div class="fold-b">'+repHTML(s)+'</div></details></div></div>';
  });
  $('repList').innerHTML=html;
}

/* ---------- 记录 ---------- */
function renderLog(){
  var list=S.entries.slice().sort(function(a,b){return b.ts-a.ts;});
  $('logCnt').textContent=list.length?('最近 10 / 共 '+list.length+' 笔'):'—';
  if(!list.length){$('logBody').innerHTML='<div class="empty">还没有记录</div>';return;}
  var html='';
  list.slice(0,10).forEach(function(e){
    var d=new Date(e.ts),isIn=e.cls==='income';
    html+='<div class="e"><div class="ic'+(isIn?' in':'')+'">'+(isIn?'收':'支')+'</div>'+
      '<div class="tx"><b>'+e.item+(e.src==='auto'?'<span class="tag">自动</span>':'')+'</b>'+
      '<span>'+DEF[e.cls].name+' · '+p2(d.getMonth()+1)+'-'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())+'</span></div>'+
      '<div class="am'+(isIn?' in':'')+'">'+(isIn?'+':'−')+money(e.amt)+'</div></div>';
  });
  if(list.length>10)html+='<div class="empty">只显示最近 10 笔 · 点日历某天看当天全部</div>';
  $('logBody').innerHTML=html;
}

/* ---------- 财报（一页看完） ---------- */
function openFinance(range,title,auto){
  var r=sumRange(range.from,range.to);
  var rank=[];
  MAJOR.forEach(function(cls){
    Object.keys(r.byCls[cls]).forEach(function(k){rank.push({k:k,cls:cls,amt:r.byCls[cls][k]});});
  });
  rank.sort(function(a,b){return b.amt-a.amt;});
  var net=r.in-r.out;
  var h='<div class="fin-h"><div class="ft">'+(auto?'自动推送 · ':'')+'财报</div>'+
    '<div class="fv'+(net>=0?' in':'')+'">'+(net>=0?'+':'−')+'¥'+money(Math.abs(net))+'</div>'+
    '<div class="ft">'+fmtRange(range)+'</div></div>'+
    '<div class="fin-grid"><div class="f"><div class="k">进项</div><div class="v in">'+money(r.in)+'</div></div>'+
    '<div class="f"><div class="k">支出</div><div class="v">'+money(r.out)+'</div></div>'+
    '<div class="f"><div class="k">净利润</div><div class="v '+(net>=0?'pos':'neg')+'">'+money(net)+'</div></div>'+
    '<div class="f"><div class="k">笔数</div><div class="v">'+r.n+'</div></div></div>';
  h+='<div class="card" style="margin:0"><div class="card-b" style="padding:8px 10px"><div class="fin-list">';
  if(!rank.length)h+='<div class="empty">这段没有记录</div>';
  rank.slice(0,8).forEach(function(x,i){
    h+='<div class="r"><span class="rank">'+(i+1)+'</span><div class="n">'+x.k+
      '<span>'+DEF[x.cls].name+'</span></div><b>'+money(x.amt)+'</b></div>';
  });
  h+='</div></div></div>';
  h+='<div class="fin-adv"><div class="t">改善建议</div><ul>'+
    adviceList(r).map(function(x){return '<li>'+x+'</li>';}).join('')+'</ul></div>';
  $('finTitle').textContent=title||'财报';
  $('finSub').textContent=fmtRange(range);
  $('finBody').innerHTML=h;
  $('finMask').classList.add('open');
}

/* ---------- 自动弹框：15 天 / 月 / 季 / 半年 / 年 ---------- */
var P_RANK={d15:0,month:1,quarter:2,half:3,year:4};
function checkRollover(){
  var sc=seen(),now=new Date(),due=[];
  // 15 天
  if(!sc.d15){sc.d15=ymd(now);}
  else{
    var last=new Date(sc.d15+'T00:00:00');
    var days=Math.floor((dayStart(now)-dayStart(last))/86400000);
    if(days>=15){
      due.push({p:'d15',range:{from:addDays(dayStart(now),-15),to:addDays(dayStart(now),1)}});
      sc.d15=ymd(now);
    }
  }
  ['month','quarter','half','year'].forEach(function(p){
    var cur=periodRange(p,now);
    if(!sc[p]){sc[p]=cur.key;return;}
    if(sc[p]!==cur.key){due.push({p:p,range:prevPeriod(p,now)});sc[p]=cur.key;}
  });
  setSeen(sc);
  if(due.length){
    due.sort(function(a,b){return P_RANK[b.p]-P_RANK[a.p];});
    var top=due[0],names={d15:'近 15 天',month:'上月',quarter:'上季度',half:'上个半年',year:'上一年'};
    openFinance(top.range,(top.p==='d15'?'近 15 天财报':names[top.p]+'财报'),true);
  }
}

/* ---------- 自动账本 ---------- */
function autoPending(){return S.auto.filter(function(a){return !a.done&&!a.ignored;});}
function renderAutoBadge(){
  var n=autoPending().length,b=$('autoBadge');if(!b)return;
  b.style.display=n?'flex':'none';b.textContent=n>99?'99+':String(n);
}
function renderAutoSheet(){
  var body=$('autoBody'),pend=autoPending();
  if(!pend.length){body.innerHTML='<div class="empty">还没有自动记录<br><span style="font-size:10px;line-height:1.6">在「设置」里打开支付监听后，<br>微信/支付宝收付款会进这里。</span></div>';return;}
  body.innerHTML=pend.slice().reverse().map(function(a){
    var d=new Date(a.ts),isIn=a.kind==='in';
    return '<div class="arow"><div class="a1"><span class="tag">自动</span><b class="'+(isIn?'in':'')+'">'+
      (isIn?'+':'−')+money(a.amt)+'</b><span class="asrc">'+a.src+' · '+p2(d.getMonth()+1)+'-'+p2(d.getDate())+' '+p2(d.getHours())+':'+p2(d.getMinutes())+'</span></div>'+
      '<div class="a2">'+(isIn?'<button data-acls="income" data-aid="'+a.id+'">归进账</button>':
        '<button data-acls="shop" data-aid="'+a.id+'">归店铺</button><button data-acls="home" data-aid="'+a.id+'">归家用</button>')+
      '<button data-aign="'+a.id+'" class="ign">剔除</button></div></div>';
  }).join('');
}
function classifyAuto(id,cls){
  var a=null;S.auto.forEach(function(x){if(x.id===id)a=x;});
  if(!a||a.done)return;
  a.done=true;S.entries.push({id:'a'+id,ts:a.ts,cls:cls,item:'自动识别',amt:a.amt,src:'auto'});
  save();saveAuto();renderAll();renderAutoSheet();toast('已归入'+DEF[cls].name);
}
function ignoreAuto(id){S.auto.forEach(function(x){if(x.id===id)x.ignored=true;});saveAuto();renderAutoSheet();renderAutoBadge();toast('已剔除');}
function payBridge(){if(S.bridge!==null)return S.bridge;S.bridge=(window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.PayBridge)||false;return S.bridge;}
function pollAuto(){
  var b=payBridge();if(!b||!b.pending)return;
  b.pending().then(function(r){
    var arr=(r&&r.events)||[];if(!arr.length)return;
    var ids={};S.auto.forEach(function(a){ids[a.id]=1;});
    var n=0;
    arr.forEach(function(e){
      if(!e||!e.amt||ids[e.id])return;ids[e.id]=1;
      S.auto.push({id:e.id,ts:e.ts||Date.now(),amt:Number(e.amt),kind:e.kind==='in'?'in':'out',src:e.src||'支付',raw:e.raw||'',done:false});n++;
    });
    if(n){saveAuto();renderAutoBadge();renderAutoSheet();toast('自动记了 '+n+' 笔');}
  }).catch(function(){});
}
function setPayStatus(){
  var el=$('payState');if(!el)return;
  var b=payBridge();
  if(!b){el.textContent='网页版不可用';return;}
  if(b.isEnabled)b.isEnabled().then(function(r){el.textContent=r&&r.enabled?'监听中':'未开启';}).catch(function(){el.textContent='—';});
}
function openPaySettings(){
  var b=payBridge();
  if(!b){toast('网页版不支持，装 APK 后用');return;}
  if(b.openSettings)b.openSettings().catch(function(){toast('打不开系统设置');});
}
function notiBridge(){return (window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.LocalNotifications)||null;}
function scheduleNoti(){
  var ln=notiBridge();
  if(!ln){toast('网页版通知受限，装 APK 后可用');return;}
  ln.requestPermissions().then(function(p){
    if(p.display!=='granted'){toast('通知权限未开');return;}
    var d=new Date(),q1=QUOTES[d.getDate()%QUOTES.length],q2=QUOTES[(d.getDate()+7)%QUOTES.length];
    ln.schedule({notifications:[
      {id:201,title:'记账 · 上午提醒',body:'记一笔：「'+q1+'」',schedule:{on:{hour:10,minute:0},allowWhileIdle:true}},
      {id:202,title:'记账 · 下午提醒',body:'记一笔：「'+q2+'」',schedule:{on:{hour:15,minute:0},allowWhileIdle:true}}
    ]}).then(function(){toast('已排每天 10:00 / 15:00 提醒');}).catch(function(){toast('排程失败');});
  }).catch(function(){toast('通知权限未开');});
}

/* ---------- 导出/导入 ---------- */
function exportJSON(){
  var d={app:'记账',ver:window.__APP_VER__||'dev',exportedAt:new Date().toISOString(),entries:S.entries};
  var blob=new Blob([JSON.stringify(d,null,2)],{type:'application/json'});
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='记账备份-'+ymd(new Date())+'.json';
  document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);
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
  };fr.readAsText(file);
}

/* ---------- 通用 ---------- */
function toast(msg){var t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.remove('show');},1800);}
function renderAll(){
  renderBook();renderCalendar();renderFolds();renderLog();renderAutoBadge();setPayStatus();
}
function switchTab(t){
  $('paneBook').hidden=t!=='book';$('paneReport').hidden=t!=='report';
  var bs=$('tabBar').querySelectorAll('button');
  for(var i=0;i<bs.length;i++)bs[i].className=bs[i].dataset.tab===t?'on':'';
  if(t==='report'){renderCalendar();renderFolds();renderLog();}
  window.scrollTo({top:0,behavior:'auto'});
}
function ask(msg,cb){if(window.confirm(msg))cb();}

/* ---------- 事件 ---------- */
function bind(){
  $('pages').addEventListener('click',function(e){
    var a=e.target.closest('[data-add]');if(!a)return;
    var p=a.getAttribute('data-add').split('|');
    if(p[1]==='__custom__')openInput(p[0],'自定义',true);
    else openInput(p[0],p[1],false);
  });
  $('inClose').onclick=closeInput;$('inCancel').onclick=closeInput;$('inSave').onclick=saveInput;
  $('inAmt').addEventListener('input',updateLive);
  $('inName').addEventListener('input',updateLive);
  $('inName').addEventListener('keydown',function(e){if(e.key==='Enter')$('inAmt').focus();});
  $('inAmt').addEventListener('keydown',function(e){if(e.key==='Enter')saveInput();});
  $('inMask').addEventListener('click',function(e){if(e.target===$('inMask'))closeInput();});
  $('calPrev').onclick=function(){S.calM--;if(S.calM<0){S.calM=11;S.calY--;}renderCalendar();};
  $('calNext').onclick=function(){S.calM++;if(S.calM>11){S.calM=0;S.calY++;}renderCalendar();};
  $('calBody').addEventListener('click',function(e){
    var b=e.target.closest('[data-day]');if(!b)return;openDay(b.getAttribute('data-day'));
  });
  $('dayClose').onclick=function(){$('dayMask').classList.remove('open');};
  $('dayMask').addEventListener('click',function(e){if(e.target===$('dayMask'))$('dayMask').classList.remove('open');});
  $('finClose').onclick=$('finOk').onclick=function(){$('finMask').classList.remove('open');};
  $('finMask').addEventListener('click',function(e){if(e.target===$('finMask'))$('finMask').classList.remove('open');});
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
  $('btnNoti').onclick=scheduleNoti;
  $('btnExport').onclick=exportJSON;
  $('btnImport').onclick=function(){$('fileIn').click();};
  $('fileIn').addEventListener('change',function(){if(this.files&&this.files[0])importJSON(this.files[0]);this.value='';});
  $('btnClear').onclick=function(){ask('清空所有记录？不可恢复。',function(){S.entries=[];save();renderAll();toast('已清空');});};
  $('tabBar').addEventListener('click',function(e){
    var b=e.target.closest('button[data-tab]');if(!b)return;switchTab(b.dataset.tab);
  });
  var box=$('pages'),st=0;
  box.addEventListener('scroll',function(){
    clearTimeout(st);
    st=setTimeout(function(){
      var i=nearestPage();
      if(i!==S.page){S.page=i;renderPager();}
    },70);
  },{passive:true});
}

/* ---------- 启动 ---------- */
function init(){
  load();bind();
  $('ver').textContent=window.__APP_VER__||'dev';
  renderAll();
  setTimeout(checkRollover,600);
  pollAuto();setInterval(pollAuto,15000);
  setTimeout(function(){
    if(!notiBridge())return;
    var sc=seen();if(sc.notiAsked)return;
    sc.notiAsked=1;setSeen(sc);
    ask('开启每天上午 10:00 / 下午 15:00 记账提醒？',scheduleNoti);
  },2500);
  document.addEventListener('visibilitychange',function(){if(!document.hidden){checkRollover();pollAuto();}});
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(function(){});
}
window.__jz={switchTab:switchTab,openInput:openInput,state:S,renderAll:renderAll,goPage:goPage,
  openDay:openDay,openFinance:openFinance,scheduleNoti:scheduleNoti,checkRollover:checkRollover};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
