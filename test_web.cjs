// Run with node test_web.cjs. Smoke-test the actual rendering functions without a DOM package.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const nodes={},handlers={};
function getNode(k){
 return nodes[k]??={value:'',innerHTML:'',addEventListener(type,h){handlers[type]=h},focus(){},showModal(){this.open=true},close(){this.open=false}};
}
const context=vm.createContext({document:{querySelector:getNode,querySelectorAll:()=>[],addEventListener(t,h){handlers[t]=h},createElement(){return {click(){}}}},
  window:{scrollTo(){},addEventListener(){}},location:{hash:''},console,assert,URL,Blob,setTimeout(fn){fn()}});
const run=src=>vm.runInContext(src,context);
for(const f of ['data.js','app.js'])run(fs.readFileSync('docs/'+f,'utf8'));
for(const year of run('years')){
 context.location.hash='#year/'+year;
 run('render()');
 run(`{
  assert(year===${year});
  const {first,final,judges}=editions[year];
  assert(csvRows.length===first.length+1);
  assert(first.every(r=>r.total===r.scores.reduce((a,b)=>a+b,0)+(r.audience||0)));
  assert(final.reduce((a,b)=>a+b.total,0)===judges.length);
  assert(first.every(r=>Number.isFinite(r.z)&&r.zs.every(Number.isFinite)));
  assert(!/NaN|undefined/.test(main.innerHTML+$("#first").innerHTML));
  assert($("#first").innerHTML.includes(first[0].name));
  metric="zs";redraw();download();metric="scores";
 }`);
}
context.location.hash='#year/2026';
run("render();sortKey='total';direction=-1;redraw();assert(csvRows[1][1]==='ちゃんぴおんず'&&csvRows[1][3]===867)");
context.location.hash='#all';
run('render();assert(csvRows.length===all.length+1)');
getNode('#query').value='真空ジェシカ';
run("historyTable();assert(csvRows.length===7);assert(csvRows.slice(1).every(r=>r[0]==='真空ジェシカ'));download()");
getNode('#query').value='';
getNode('#order').value='トリ';
run('historyTable();assert(csvRows.length===years.length+1)');
getNode('#order').value='';
getNode('#rank').value='最下位';
run('historyTable();assert(csvRows.length>=years.length+1)');
context.location.hash='#compare';
run('render();assert(csvRows.length===years.length+1);assert(!/NaN|undefined/.test(main.innerHTML));download()');
console.log(run('[years.length,all.length,events.reduce((s,e)=>s+e.final.length,0)]'));
for(const [id,year] of [[766,2012],[-200101,null]]){
  handlers.click({target:{closest:s=>s==="button"?{dataset:{id:String(id)}}:null}});
  const html=getNode("#detail").innerHTML;
  assert(html.includes("決勝進出"));
  assert(year ? html.includes(year+"年結成") : !html.includes("結成"));
  assert(!/null|undefined/.test(html));
}
// Only the two cross-year views and their CSVs exclude the 2001 audience score.
run(`{
  const row=csvRows.find(r=>r[0]===2001);
  assert(row[4]===596 && row[5]===483 && row[6]===541.1);
  assert(comparisons.every((e,i)=>e.year===2001 || e===events[i]));
  assert(editions[2001].first[0].total===829);
}`);
assert(getNode('#detail').innerHTML.includes('829'));
context.location.hash='#all';
run('render();assert(csvRows.some(r=>r[1]===2001 && r[0]==="チュートリアル" && r[5]===483))');
getNode('#rank').value='';
run(`{
  historyTable();
  const rows=csvRows.filter(r=>r[1]===2001);
  assert(rows.length===10);
  const totals=[596,575,568,567,542,535,528,520,497,483];
  for(const r of rows){
    assert(r[5]===totals[r[4]-1] && r[6]===r[5]/7 && r[7]===r[5]);
    assert(Math.abs(r[8]-deviation(r[5],totals))<1e-9);
  }
}`);
