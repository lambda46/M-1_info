"use strict";
const $ = s => document.querySelector(s);
const esc = v => String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const mean = xs => xs.reduce((a,b)=>a+b,0) / xs.length;
const zScore = (x,xs) => {
  const avg = mean(xs);
  const sd = Math.sqrt(xs.reduce((a,n)=>a+(n-avg)**2,0)/xs.length);
  return sd ? (x-avg)/sd : 0;
};
const deviation = (x,xs)=>50+10*zScore(x,xs);
const years = Object.keys(editions).map(Number).sort((a,b)=>b-a);
const all = [];
const events = years.map(year=>{
  const {judges,first,final} = editions[year];
  const totals = first.map(r=>r.total);
  const points = first.flatMap(r=>r.scores);
  for(const rows of [first,final]) for(const r of rows){
    r.year=year;
    r.rank=1+rows.filter(other=>other.total>r.total).length;
  }
  for(const r of first){
    r.rate = r.total/(judges.length+(year===2001?3:0));
    r.seven = r.rate*7;
    r.z = deviation(r.total,totals);
    r.standards = r.scores.map((x,i)=>zScore(x,first.map(t=>t.scores[i])));
    r.zSum = r.standards.reduce((sum,v)=>sum+v,0);
    r.zs = r.standards.map(v=>50+10*v);
    r.votes = final.find(t=>t.id===r.id)?.total;
    all.push(r);
  }
  const champ = final.find(r=>r.rank===1);
  return {year,judges,first,final,points,champ,name:champ.name,id:champ.id,
    high:Math.max(...totals),low:Math.min(...totals),avg:mean(totals),
    jhigh:Math.max(...points),jlow:Math.min(...points),javg:mean(points),count:first.length,n:judges.length};
});
// Preserve the official totals for annual results and individual profiles.
const comparisons = events.map(event=>{
  if(event.year!==2001)return event;
  const totals = event.first.map(r=>r.scores.reduce((a,b)=>a+b,0));
  const first = event.first.map((r,i)=>{
    const total = totals[i];
    const rate = total/event.n;
    return {...r,total,rate,seven:total,z:deviation(total,totals),
      rank:1+totals.filter(t=>t>total).length};
  });
  return {...event,first,high:Math.max(...totals),low:Math.min(...totals),avg:mean(totals)};
});
const comparisonRows = comparisons.flatMap(e=>e.first.map(r=>({...r,last:r.total===e.low})));
const comparisonNote = "2001年は一般審査を除き、審査員7人の合計（700点満点）で集計しています。";
let year=years[0], page="year", metric="scores", sortKey="", direction=1, csvRows=[];
const main=$("#main");
const rank = n=>'<span class="rank r'+n+'">'+n+'</span>';
const nameBtn = r=>'<button data-id="'+r.id+'">'+esc(r.name)+'</button>';
const goYear = y=>'<a class="link" href="#year/'+y+'">'+y+'</a>';
const csvBtn = '<button class="csv" data-action="csv" aria-label="CSVをダウンロード" title="CSVをダウンロード"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg><span>CSV</span></button>';
function heat(value,min,max,text=value){
  const p=max===min ? 0 : Math.min(1,Math.max(-1,(value-min)*2/(max-min)-1));
  const color=p>=0?[255,171,164]:[166,206,251];
  const rgb=color.map((v,i)=>Math.round((i===2?251:246)*(1-Math.abs(p))+v*Math.abs(p)));
  return '<span style="background:rgb('+rgb.join(',')+')">'+text+'</span>';
}
const legend='<div class="legend">低<span class="ramp"></span>高</div>';
function ordered(rows){
  if(!sortKey)return rows;
  return [...rows].sort((a,b)=>{
    const x=a[sortKey], y=b[sortKey];
    return direction*(typeof x==="string"?x.localeCompare(y,"ja"):x-y);
  });
}
function table(rows,cols,caption,allowSort=true,exportable=true){
  const sorted=allowSort?ordered(rows):rows;
  if(exportable)csvRows=[cols.map(c=>c[1]),...sorted.map(r=>cols.map(([k])=>r[k]??""))];
  if(!rows.length)return '<p class="empty">条件に合うデータがありません。</p>';
  const head=cols.map(([key,label,,cls=""])=>{
    const active=allowSort && sortKey===key;
    const sort=active?' aria-sort="'+(direction>0?'ascending':'descending')+'"':'';
    const content=allowSort?'<button data-sort="'+key+'" title="'+esc(label)+'で並べ替え">'+esc(label)+(active?'<span>'+(direction>0?'↑':'↓')+'</span>':'')+'</button>':esc(label);
    return '<th scope="col" class="'+cls+'"'+sort+'>'+content+'</th>';
  }).join("");
  const body=sorted.map(r=>'<tr>'+cols.map(([k,,fmt,cls=""])=>'<td class="'+cls+'">'+(fmt?fmt(r[k],r):esc(r[k]))+'</td>').join("")+'</tr>').join("");
  return '<div class="scroll" tabindex="0"><table aria-label="'+caption+'"><thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table></div>';
}
const nameColumn=["name","コンビ名",(_,r)=>nameBtn(r),"name"];
const zColumn=["z","偏差値",x=>x.toFixed(2)];
const orderColumn=["order","出番順"];
const rankColumn=["rank","順位",rank];
const totalColumn=["total","合計点",null,"total"];
const rateColumn=["rate","得点率",x=>x.toFixed(2)+"%"];
const options=xs=>xs.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");
function heading(title,side=""){
  return '<div class="row title"><h1>'+title+'</h1>'+side+'</div>';
}
function section(title,side=""){
  return '<div class="section"><h2>'+title+'</h2><div class="actions">'+side+'</div></div>';
}
function annual(e){
  const index=years.indexOf(year);
  const step='<div class="step"><button data-action="prev" aria-label="前の大会" '+(index===years.length-1?'disabled':'')+'>‹</button><select aria-label="開催年" id="year">'+years.map(y=>'<option value="'+y+'" '+(y===year?'selected':'')+'>'+y+'年</option>').join("")+'</select><button data-action="next" aria-label="次の大会" '+(!index?'disabled':'')+'>›</button></div>';
  const stat=(label,value,unit)=>'<div class="stat">'+label+'<b>'+value+'<small>'+unit+'</small></b></div>';
  main.innerHTML=heading("年度別結果",step)+
    '<section class="hero"><div class="champ"><div class="gold">'+year+' CHAMPION</div><strong>'+esc(e.champ.name)+'</strong><small>最終決戦　'+e.champ.total+' / '+e.n+' 票</small></div><div class="stats">'+
    stat("1st 最高得点",e.high,"点")+stat("1st 平均点",e.avg.toFixed(1),"点")+stat("審査員",e.n,"人")+'</div></section>'+
    '<section class="card" id="first"></section><section class="card">'+section("最終決戦",'<span class="sub">★ 投票あり</span>')+
    table(e.final.map(r=>({...r,...r.scores})),[orderColumn,nameColumn,rankColumn,["total","得票数",x=>x+"票","total"],...e.judges.map((j,i)=>[i,j,x=>x?'<span class="yes">★</span>':'<span class="no">—</span>'])],"最終決戦",false,false)+'</section>'+
    chart("審査員別の得点分布",e.judges.map((j,i)=>[j,e.first.map(r=>[r.name,r.scores[i]])]));
  firstTable(e);
}
function firstTable(e){
  const standard=metric==="standards";
  const formatZ=x=>x.toFixed(2).replace(/^-0\.00$/,"0.00");
  const cell=standard ? x=>heat(x,-2,2,formatZ(x))
    : metric==="zs" ? x=>heat(x,30,70,x.toFixed(2)) : x=>heat(x,e.jlow,e.jhigh);
  const controls='<div class="switch">'+[["scores","得点"],["zs","偏差値"],["standards","Z得点"]].map(([key,label])=>'<button aria-pressed="'+(metric===key)+'" data-metric="'+key+'">'+label+'</button>').join("")+'</div>'+csvBtn;
  const cols=[orderColumn,nameColumn,rankColumn,totalColumn];
  if(year===2001)cols.push(["audience","一般"]);
  e.judges.forEach((j,i)=>cols.push(["s"+i,j,cell,"heat"]));
  cols.push(rateColumn,zColumn,["zSum","Z得点",formatZ]);
  const rows=e.first.map(r=>({...r,...Object.fromEntries(r[metric].map((v,i)=>["s"+i,v]))}));
  const note=(year===2001?"一般審査は合計点に含め、Z得点からは除いています。 ":"")+
    (standard?"":metric==="zs"?"審査員ごとに採点を偏差値に換算しています。 ":"審査員の平均採点　"+e.javg.toFixed(2)+" 点　")+
    "右端のZ得点は、各審査員のZ得点を丸めずに合計し、小数第2位まで表示しています。";
  $("#first").innerHTML=section("ファーストラウンド",controls)+table(rows,cols,"ファーストラウンド")+
    '<div class="note"><span>'+note+'</span>'+legend+'</div>';
}
function historyPage(){
  const agencies=[...new Set(all.map(r=>r.agency))].sort((a,b)=>a.localeCompare(b,"ja"));
  const filter=(id,label,xs)=>'<select id="'+id+'" aria-label="'+label+'"><option value="">'+label+'（すべて）</option>'+options(xs)+'</select>';
  const numbers=Array.from({length:10},(_,i)=>i+1);
  main.innerHTML=heading("通算成績",csvBtn)+'<section class="card">'+section("コンビ別の決勝成績",'<span class="sub" id="count" aria-live="polite"></span>')+
    '<div class="filters"><input id="query" type="search" placeholder="コンビ名を検索" aria-label="コンビ名を検索">'+
    filter("agency","事務所",["吉本以外",...agencies])+filter("order","出番順",[...numbers,"トリ"])+filter("rank","順位",[...numbers,"最下位"])+
    '<button data-action="reset">リセット</button></div><div class="note" style="padding-top:0">'+comparisonNote+'</div><div id="history"></div><div class="note">順位はファーストラウンドの得点順です。同点は同順位とします。'+legend+'</div></section>';
  historyTable();
}
function historyTable(){
  const [query,agency,order,place]=["query","agency","order","rank"].map(k=>$("#"+k).value);
  const norm=x=>x.normalize("NFKC").toLowerCase().replace(/\s/g,"");
  const rows=comparisonRows.filter(r=>norm(r.name).includes(norm(query)) &&
    (!agency||(agency==="吉本以外"?!r.agency.includes("吉本興業"):r.agency===agency)) &&
    (!order||r.order===(order==="トリ"?editions[r.year].first.length:+order)) &&
    (!place||(place==="最下位"?r.last:r.rank===+place)));
  $("#count").textContent=rows.length+" / "+all.length+" 組（延べ）";
  $("#history").innerHTML=table(rows,[nameColumn,["year","年",goYear],["agency","事務所"],orderColumn,rankColumn,totalColumn,
    ["rate","得点率",x=>heat(x,75,100,x.toFixed(2)+"%"),"heat"],["seven","7人換算",x=>x.toFixed(1)],["z","偏差値",x=>heat(x,30,70,x.toFixed(2)),"heat"]],"通算成績");
}
function compare(){
  const cols=[["year","開催年",goYear,"name"],["name","優勝コンビ",(_,e)=>nameBtn(e)],["count","組数"],["n","審査員数"],["high","最高点"],["low","最低点"],["avg","平均点",x=>x.toFixed(1)],["jhigh","最高採点"],["jlow","最低採点"],["javg","平均採点",x=>heat(x,75,100,x.toFixed(2)),"heat"]];
  main.innerHTML=heading("大会比較",csvBtn)+'<section class="card">'+section("歴代大会の記録",'<span class="sub">全'+years.length+'大会</span>')+table(comparisons,cols,"大会比較")+
    '<div class="note">'+comparisonNote+'審査員数が異なる大会は、100点満点の平均採点で比較できます。</div></section>'+
    chart("大会別の得点分布",events.slice().reverse().map(e=>[e.year,e.first.flatMap(r=>r.scores.map((s,i)=>[r.name+" ／ "+e.judges[i],s]))]));
}
// Quartiles use linear interpolation. Whiskers stop at the furthest values inside 1.5 IQR.
function chart(title,groups){
  const values=groups.flatMap(g=>g[1].map(v=>v[1]));
  const lo=Math.floor((Math.min(...values)-1)/5)*5;
  const hi=100, width=Math.max(880,groups.length*68+60), step=(width-60)/groups.length;
  const y=x=>24+(hi-x)*215/(hi-lo);
  let svg="";
  for(let v=lo;v<=hi;v+=hi-lo>30?10:5){
    svg+='<path stroke="#e3e7ee" d="M42 '+y(v)+'H'+(width-14)+'"/><text x="34" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>';
  }
  groups.forEach(([label,pairs],i)=>{
    const xs=pairs.map(v=>v[1]).sort((a,b)=>a-b);
    const q=f=>{const n=f*(xs.length-1),k=Math.floor(n);return xs[k]+(n-k)*(xs[Math.ceil(n)]-xs[k])};
    const a=q(.25),b=q(.75),m=q(.5),d=(b-a)*1.5;
    const top=y(xs.filter(v=>v<=b+d).at(-1)),bottom=y(xs.find(v=>v>=a-d));
    svg+='<g transform="translate('+(42+step*(i+.5))+',0)"><title>'+esc(label)+'　中央値 '+m+'</title><path stroke="#657899" d="M0 '+top+'V'+bottom+'M-9 '+top+'h18M-9 '+bottom+'h18"/><rect x="-16" width="32" y="'+y(b)+'" height="'+Math.max(1,y(a)-y(b))+'" fill="#e2edff" stroke="#8ca9d3"/><path stroke="#d9263d" stroke-width="2" d="M-16 '+y(m)+'h32"/>';
    const used={};
    for(const [name,val] of pairs){
      const n=used[val]||0;
      used[val]=n+1;
      const x=n?Math.ceil(n/2)*(n%2?-1:1)*Math.min(6,42/pairs.length*3):0;
      svg+='<circle cx="'+x+'" cy="'+y(val)+'" r="3" fill="#2b518b" opacity=".65"><title>'+esc(label+" ｜ "+name+"　"+val+"点")+'</title></circle>';
    }
    svg+='<text text-anchor="middle" y="267">'+esc(label)+'</text></g>';
  });
  return '<section class="card">'+section(title)+'<div class="scroll"><svg class="chart" role="img" aria-label="'+title+'" style="min-width:'+width+'px" viewBox="0 0 '+width+' 286">'+svg+'</svg></div><div class="note">青い点は各採点、箱は中央50％の範囲、赤い線は中央値です。</div></section>';
}
function render(){
  const [route,y]=location.hash.slice(1).split("/");
  page=["year","all","compare"].includes(route)?route:"year";
  if(years.includes(+y))year=+y;
  sortKey=page==="year"?"order":page==="compare"?"year":"";
  direction=page==="compare"?-1:1;
  document.querySelectorAll("nav a").forEach(a=>{
    if(a.hash==="#"+page)a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  });
  if($("#modal").open)$("#modal").close();
  if(page==="year")annual(events.find(e=>e.year===year));
  else if(page==="all")historyPage();
  else compare();
  document.title=(page==="year"?year+"年 ":"")+$("h1").textContent+"｜M-1 STATS";
  window.scrollTo(0,0);
}
function showDetail(html){
  $("#detail").innerHTML=html;
  $("#modal").showModal();
}
function download(){
  const quote=v=>'"'+(typeof v==="number"?Number(v.toFixed(4)):String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""'))+'"';
  const content=csvRows.map(r=>r.map(quote).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob(["\uFEFF",content],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");
  a.href=url;
  a.download="M1-"+(page==="year"?year+"-"+metric:page)+".csv";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function redraw(){
  const box=$(".scroll"),x=box.scrollLeft,top=box.scrollTop;
  if(page==="year")firstTable(events.find(e=>e.year===year));
  else if(page==="all")historyTable();
  else compare();
  $(".scroll").scrollLeft=x;
  $(".scroll").scrollTop=top;
}
document.addEventListener("click",ev=>{
  if(ev.target.closest("#modal a"))$("#modal").close();
  const button=ev.target.closest("button");
  if(!button)return;
  const {sort,id,action,metric:mode}=button.dataset;
  if(sort){
    direction=sortKey===sort?-direction:["order","rank","name","agency"].includes(sort)?1:-1;
    sortKey=sort;
    redraw();
    document.querySelector('[data-sort="'+sort+'"]')?.focus({preventScroll:true});
  }else if(mode){
    metric=mode;
    redraw();
    document.querySelector('[data-metric="'+mode+'"]').focus({preventScroll:true});
  }else if(id){
    const rows=all.filter(r=>r.id===+id);
    const {name,agency,formationYear}=rows[0];
    const profile=[agency,formationYear && formationYear+"年結成","決勝進出 "+rows.length+"回"];
    showDetail('<h2 id="dialogTitle">'+esc(name)+'</h2><p>'+profile.filter(Boolean).map(esc).join("　")+'</p>'+
      table(rows,[["year","開催年",goYear],orderColumn,["rank","1st順位",rank],totalColumn,zColumn,["votes","最終決戦",(x,r)=>x==null?"—":(editions[r.year].final.find(t=>t.id===r.id).rank===1?"優勝　":"")+x+"票"]],"決勝成績",false,false));
  }else if(action==="csv")download();
  else if(action==="prev"||action==="next")location.hash="year/"+years[years.indexOf(year)+(action==="prev"?1:-1)];
  else if(action==="reset"){sortKey="";historyPage()}
  else if(button.id==="about")showDetail('<h2 id="dialogTitle">データについて</h2><p>M-1 STATS は、M-1グランプリ決勝の非公式データサイトです。'+years.at(-1)+'年から'+years[0]+'年までの全'+years.length+'大会を収録しています。</p><p>表の見出しで並べ替え、コンビ名で過去の決勝成績を表示できます。CSVには表示中の集計表を出力します。</p><p><b>順位</b>　1stラウンドの合計点順です。同点は同順位で、最終決戦の優勝者とは異なる場合があります。</p><p><b>得点率</b>　合計点を満点で割った割合です。7人換算は得点率を700点満点に換算します。2001年は年度別結果とコンビ個別画面では一般審査を含む1,000点満点です。通算成績と大会比較では一般審査を除いた700点満点で計算します。</p><p><b>偏差値</b>　各大会の合計点または各審査員の採点を平均50、標準偏差10に換算します。母標準偏差（分母はその大会の決勝進出組数）を使い、全組が同点なら50とします。</p><p><b>Z得点</b>　審査員ごとに、各組の得点から平均点を引き、母標準偏差で割ります。全組が同点なら0とします。右端の列は審査員別のZ得点の合計です。</p><p>コンビ名と事務所はデータベースの登録時点の表記です。</p><a href="https://www.m-1gp.com/history/" target="_blank" rel="noopener">M-1グランプリ公式　大会の歴史 ↗</a>');
});
main.addEventListener("change",ev=>{
  if(ev.target.id==="year")location.hash="year/"+ev.target.value;
  else if(page==="all")historyTable();
});
main.addEventListener("input",ev=>{if(ev.target.id==="query")historyTable()});
window.addEventListener("hashchange",render);
render();
