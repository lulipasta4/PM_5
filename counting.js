/* =====================================================================
   MODULE: Shot Counting   (id: counting)
   - Dữ liệu lưu ở S.sc (qua App.ns). Giao diện + logic nằm hoàn toàn trong file này.
   - Quy ước: mọi tên hàm/biến toàn cục của module này bắt đầu bằng "sc" (hoặc là tên
     engine nội bộ) để không trùng với module khác.
   - Core chỉ cần module gọi App.register(...) ở cuối file.
   ===================================================================== */
const SC=App.ns("sc",{tasks:[{id:"t_comp",name:"COMP",br:[{id:"b_comp",name:"comp"},{id:"b_rem",name:"remove"}]},{id:"t_matte",name:"MATTE",br:[],special:"matte"},{id:"t_roto",name:"ROTO",br:[]},{id:"t_mm",name:"MM",br:[]}],batches:[],events:[],quarters:[],seq:0});SC.tasks.forEach(t=>{t.br=t.br||[]});SC.batches.forEach(b=>{if(b.pid===undefined)b.pid=""});SC.quarters.forEach(q=>{if(q.locked===undefined)q.locked=false});
let R,scF={from:"",to:"",pid:"",qsel:[],hist:false,open:{}},U={},scEd=null,an=null;
const SCC={"WORK":"#3E6FB0","FINISH":"#5E8A5A","OMIT (후)":"#C5993E","OMIT (전)":"#8D5C2F","ON HOLD":"#7A8794"};
/*ENGINE-START*/
const STS=["WORK","FINISH","OMIT (후)","OMIT (전)","ON HOLD"],OTH=STS.slice(1);
const scT=id=>SC.tasks.find(t=>t.id===id);
const tName=id=>{const t=scT(id);return t?t.name:"?"};
const bName=(tid,bid)=>{const t=scT(tid),b=t&&t.br.find(x=>x.id===bid);return b?b.name:""};
const cellName=(tid,bid)=>tName(tid)+(bid==="_"?"":"/"+bName(tid,bid));
const K=(t,b)=>t+"|"+b;
const nId=(c,s)=>{let k=0;for(const x in c.sh)if(c.sh[x].st===s)k++;return k};
const stat=(c,s)=>s==="WORK"?c.n-OTH.reduce((a,t)=>a+(c.u[t]||0)+nId(c,t),0):(c.u[s]||0)+nId(c,s);
const unidW=c=>c.n-Object.keys(c.sh).length-OTH.reduce((a,t)=>a+(c.u[t]||0),0);
function replay(evs){
 const B={},bad={},from={};
 const mk=(bid,k)=>{const b=B[bid];return b.items[k]||(b.items[k]={n:0,u:{},ent:{},sh:{}})};
 const dup=(bid,tid,cd)=>Object.keys(B[bid].items).some(k=>k.startsWith(tid+"|")&&B[bid].items[k].sh[cd]);
 const step=ev=>{
  if(ev.type==="add"){const b=B[ev.batchId]||(B[ev.batchId]={total:0,items:{}});b.total+=ev.total||0;for(const k in ev.items)mk(ev.batchId,k).n+=ev.items[k];return null}
  const b=B[ev.batchId];if(!b)return"Chưa có đợt nhận (ADD) cho ngày này";
  if(ev.type==="chg"){const seen=new Set();let any=false;
   for(const bid in ev.parts){const p=ev.parts[bid];if(!p.n)continue;any=true;const c=b.items[K(ev.tid,bid)];
    if(!c)return"Task/nhánh chưa có trong đợt nhận";
    if(p.codes.length&&p.codes.length!==p.n)return"Số Shot Code không khớp số lượng ("+cellName(ev.tid,bid)+")";
    if(ev.status==="WORK"&&!p.codes.length)return"WORK: cần Shot Code (không có gì để thay đổi)";
    for(const cd of p.codes){if(seen.has(cd)||dup(ev.batchId,ev.tid,cd))return"Shot Code đã ghi nhận: "+cd;seen.add(cd)}
    if(p.n>unidW(c))return"Vượt số lượng WORK còn lại ("+unidW(c)+") ở "+cellName(ev.tid,bid)}
   if(!any)return"Chưa nhập số lượng";
   for(const bid in ev.parts){const p=ev.parts[bid];if(!p.n)continue;const c=b.items[K(ev.tid,bid)];
    if(p.codes.length)p.codes.forEach(cd=>c.sh[cd]={st:ev.status,link:ev.link||"",omit:ev.omit||"",note:ev.note||"",hist:[{ev:ev.id,from:"WORK",to:ev.status}]});
    else{c.u[ev.status]=(c.u[ev.status]||0)+p.n;(c.ent[ev.status]=c.ent[ev.status]||[]).push({n:p.n,link:ev.link||"",omit:ev.omit||"",note:ev.note||"",ev:ev.id})}}
   return null}
  if(ev.type==="rechg"){if(!ev.moves.length)return"Chưa chọn shot nào";const seen=new Set(),fr=[];
   for(const m of ev.moves){const c=b.items[K(m.tid,m.bid)],sh=c&&c.sh[m.code],key=K(m.tid,m.bid)+m.code;
    if(!sh)return"Không tìm thấy Shot Code "+m.code+" ("+cellName(m.tid,m.bid)+")";
    if(seen.has(key))return"Shot Code chọn trùng: "+m.code;seen.add(key);
    if(sh.st===ev.to)return m.code+" đã ở trạng thái "+ev.to;fr.push(sh.st)}
   from[ev.id]=fr;
   ev.moves.forEach(m=>{const sh=b.items[K(m.tid,m.bid)].sh[m.code];sh.hist.push({ev:ev.id,from:sh.st,to:ev.to});sh.st=ev.to;sh.link=ev.link||"";sh.omit=ev.omit||"";sh.note=ev.note||""});return null}
  if(ev.type==="assign"){const c=b.items[K(ev.tid,ev.bid)];if(!c)return"Task/nhánh chưa có trong đợt nhận";
   const pool=ev.status==="WORK"?unidW(c):(c.u[ev.status]||0);
   if(!ev.codes.length)return"Chưa có Shot Code";if(ev.codes.length>pool)return"Chỉ còn "+pool+" shot chưa định danh ở "+ev.status;
   for(const cd of ev.codes)if(dup(ev.batchId,ev.tid,cd))return"Shot Code đã ghi nhận: "+cd;
   ev.codes.forEach(cd=>{let inf={link:"",omit:"",note:""};
    if(ev.status!=="WORK"){const e=(c.ent[ev.status]||[]).find(x=>x.n>0);if(e){e.n--;inf={link:e.link,omit:e.omit,note:e.note}}c.u[ev.status]--}
    c.sh[cd]={st:ev.status,...inf,hist:[{ev:ev.id,from:"(chưa định danh)",to:ev.status}]}});return null}
  return"Loại thao tác không hợp lệ"};
 for(const ev of evs){const e=step(ev);if(e)bad[ev.id]=e}
 return{B,bad,from}}
function agg(b){const r={total:b.total,sts:Object.fromEntries(STS.map(s=>[s,0])),cnt:0,mc:0,tk:{}};
 for(const k in b.items){const tid=k.split("|")[0],t=scT(tid),c=b.items[k];r.tk[tid]=(r.tk[tid]||0)+c.n;
  for(const s of STS)r.sts[s]+=stat(c,s);
  const w=stat(c,"WORK"),f=stat(c,"FINISH");
  const n=w+f+stat(c,"OMIT (후)");   /* count của status = WORK + FINISH + OMIT (후); không tính OMIT (전), ON HOLD */
  if(t&&t.special==="matte")r.mc+=n;else r.cnt+=n}   /* COUNTING = tổng count các task trừ matte; MATTE COUNTING = count của task matte */
 return r}
/*ENGINE-END*/

const TYL={add:"ADD",chg:"UPDATE · 변경",rechg:"UPDATE · 재변경",assign:"재변경 · Gán code"};
const mkEv=o=>({id:"e_"+uid(),seq:++SC.seq,ts:new Date().toISOString(),...o});
const batchOn=(d,p)=>SC.batches.find(b=>b.date===d&&(b.pid||"")===(p||""));
const ensureBatch=(d,p)=>{let b=batchOn(d,p);if(!b){b={id:"bt_"+uid(),date:d,pid:p||""};SC.batches.push(b)}return b};
const bDate=id=>{const b=SC.batches.find(x=>x.id===id);return b?b.date:""};
const parseRaw=v=>(v||"").toUpperCase().split(/[\s,;]+/).filter(Boolean);
const fbr=(t,ev)=>{let l=t.br.filter(b=>!b.hide||(ev&&ev.items[K(t.id,b.id)]));if(ev&&ev.items[K(t.id,"_")]&&t.br.length)l=[{id:"_",name:""},...l];return l.length?l:[{id:"_",name:""}]};
const fts=d=>new Date(d).toLocaleString("vi-VN");
function scOpen(h){if(h!==undefined)$("scmb").innerHTML=h;$("scm").hidden=false}
function scClose(){$("scm").hidden=true;scEd=null;an=null}
function grab(){document.querySelectorAll("#scmb input[id],#scmb select[id],#scmb textarea[id]").forEach(e=>{U[e.id]=e.type==="checkbox"?e.checked:e.value})}
function restore(){for(const k in U){const e=document.getElementById(k);if(!e)continue;if(e.type==="checkbox")e.checked=!!U[k];else e.value=U[k]}}
const errS=m=>{const e=$("scErr");if(e)e.textContent=m};

/* ---- trang chính ---- */
function evSum(e){const d=(scD(bDate(e.batchId))||"?")+" · "+pn(bPid(e.batchId));
 if(e.type==="add"){const tk={};for(const k in e.items){const[t,b]=k.split("|");(tk[t]=tk[t]||[]).push([b,e.items[k]])}
  return d+" · 총 "+e.total+(Object.keys(tk).length?" · ":"")+Object.keys(tk).map(t=>tName(t)+" "+tk[t].reduce((a,x)=>a+x[1],0)+(tk[t].length>1||tk[t][0][0]!=="_"?" ("+tk[t].map(x=>bName(t,x[0])+" "+x[1]).join(", ")+")":"")).join(", ")}
 if(e.type==="chg")return d+" · "+e.status+" · "+tName(e.tid)+": "+Object.keys(e.parts).filter(b=>e.parts[b].n).map(b=>(b==="_"?"":bName(e.tid,b)+" ")+e.parts[b].n).join(", ");
 if(e.type==="rechg")return d+" · "+e.moves.map(m=>m.code).join(", ")+" → "+e.to;
 return d+" · Gán "+e.codes.join(", ")+" ("+cellName(e.tid,e.bid)+" · "+e.status+")"}
/* ---- tiện ích giao diện ---- */
const scD=i=>i?(+i.slice(8))+"/"+(+i.slice(5,7))+"/"+i.slice(0,4):"";
const pv=v=>v==="_"?"":(v||"");
const pById=id=>S.projects.find(p=>p.id===id);
const pn=id=>{const p=pById(id);return p?pname(p):(id?"(dự án đã xóa)":"Chưa gán dự án")};
const pTag=id=>{const p=pById(id);return `<span class="scpj">${p?dotH(p):""}<span>${esc(pn(id))}</span></span>`};
const bPid=id=>{const b=SC.batches.find(x=>x.id===id);return b?b.pid||"":""};
const pOpts=(sel,legacy)=>{const A=act().slice();if(sel&&sel!=="_"&&!A.some(p=>p.id===sel)){const p=pById(sel);if(p)A.push(p)}
 return A.map(p=>`<option value="${p.id}"${sel===p.id?" selected":""}>${esc(pname(p))}</option>`).join("")+(legacy?`<option value="_"${sel==="_"?" selected":""}>Chưa gán dự án</option>`:"")};
const scDefP=()=>{const a=act();return a.some(p=>p.id===SC.lastP)?SC.lastP:(a[0]?a[0].id:"")};
const pmatch=b=>!scF.pid||(scF.pid==="_"?!b.pid:b.pid===scF.pid);
const selBt=B=>SC.batches.find(b=>b.date===U.uD&&(b.pid||"")===pv(U.uP||"")&&B[b.id]);
const qOf=d=>SC.quarters.find(q=>d>=q.start&&d<=q.end);
const qOver=(s,e,ig)=>SC.quarters.find(q=>q.id!==ig&&s<=q.end&&e>=q.start);
const isOpen=(k,def)=>scF.open[k]===undefined?def:scF.open[k];
function scTg(k,def){scF.open[k]=!isOpen(k,def);renderSC()}
const SCI={plus:'<path d="M12 5v14M5 12h14"/>',ref:'<path d="M20 11a8 8 0 0 0-14.9-3M4 5v3.5h3.5M4 13a8 8 0 0 0 14.9 3M20 19v-3.5h-3.5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',fil:'<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
 pen:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'};
const svg=n=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SCI[n]}</svg>`;
const scIb=(ic,lbl,fn,cls)=>`<button class="scib${cls?" "+cls:""}" aria-label="${lbl}" title="${lbl}" onclick="${fn}">${svg(ic)}</button>`;
const chip=(key,def,label,cls)=>{const o=isOpen(key,def);return `<button class="scch${cls?" "+cls:""}${o?" on":""}" aria-expanded="${o}" onclick="scTg('${key}',${def})">${label}<i class="chv"></i></button>`};

/* ---- dữ liệu hiển thị ---- */
const cntOf=(tid,c)=>stat(c,"WORK")+stat(c,"FINISH")+stat(c,"OMIT (후)");
function tasksOf(bid){const by={};Object.keys(R.B[bid].items).forEach(k=>{const[t,br]=k.split("|");(by[t]=by[t]||[]).push([br,R.B[bid].items[k]])});
 const ord=SC.tasks.map(t=>t.id).filter(t=>by[t]);Object.keys(by).forEach(t=>{if(!ord.includes(t))ord.push(t)});
 return ord.map(tid=>{const t=scT(tid);return[tid,by[tid].sort((x,y)=>(t?t.br.findIndex(q=>q.id===x[0]):0)-(t?t.br.findIndex(q=>q.id===y[0]):0))]})}
function sumAgg(ids){const a={total:0,sts:Object.fromEntries(STS.map(s=>[s,0])),cnt:0,mc:0,tk:{}};
 ids.forEach(id=>{if(!R.B[id])return;const x=agg(R.B[id]);a.total+=x.total;a.cnt+=x.cnt;a.mc+=x.mc;STS.forEach(s=>a.sts[s]+=x.sts[s]);for(const t in x.tk)a.tk[t]=(a.tk[t]||0)+x.tk[t]});return a}
/* chi tiết (code / date / link / note) của 1 status trong 1 ô; WORK không có chi tiết */
function dInfo(c,s){if(s==="WORK")return[];const o=[];
 Object.keys(c.sh).filter(k=>c.sh[k].st===s).forEach(k=>o.push({code:k,omit:c.sh[k].omit,link:c.sh[k].link,note:c.sh[k].note}));
 (c.ent[s]||[]).filter(e=>e.n>0&&(e.link||e.omit||e.note)).forEach(e=>o.push({n:e.n,omit:e.omit,link:e.link,note:e.note}));return o}
const kv2=(k,v)=>`<div class="sck">${k}</div><div class="scv">${v}</div>`;
const dtH=A=>`<div class="scdt">`+A.map(x=>`<div class="scdi">`+(x.code?kv2("code",esc(x.code)):kv2("shot",x.n+" shot chưa định danh"))+(x.omit?kv2("date",scD(x.omit)):"")+(x.link?kv2("link",esc(x.link)):"")+(x.note?kv2("note",esc(x.note)):"")+`</div>`).join("")+`</div>`;
const numH=(key,n,A,red)=>A.length?chip(key,false,n,"num"+(red?" scred":"")):`<b class="scn${red?" scred":""}">${n}</b>`;
const detOf=(key,A)=>A.length&&isOpen(key,false)?dtH(A):"";
const brN=(tid,br)=>br==="_"?"(không nhánh)":esc(bName(tid,br));
const cntH=a=>`<div class="cnts"><span class="cn">COUNTING <b>${a.cnt}</b></span><span class="cn mt">MATTE COUNTING <b>${a.mc}</b></span></div>`;
const aggH=a=>`<div class="chs">${STS.map(s=>`<span class="chp" style="--c:${SCC[s]}">${s} <b>${a.sts[s]}</b></span>`).join("")}</div>`+cntH(a);

/* Task → status → nhánh → chi tiết */
function taskH(bid,tid,arr){
 const t=scT(tid),tot=arr.reduce((a,x)=>a+x[1].n,0),cnt=arr.reduce((a,x)=>a+cntOf(tid,x[1]),0),key=`t|${bid}|${tid}`;
 const head=`<div class="sctk"><span class="scbul"></span>${chip(key,true,esc(tName(tid)),"big")}<b class="sctot">${tot}</b><span class="sccnt">${t&&t.special==="matte"?"matte count":"count"}: <b>${cnt}</b></span></div>`;
 if(!isOpen(key,true))return `<div class="sctw">${head}</div>`;
 let body="";
 STS.forEach(s=>{
  const cells=arr.filter(x=>stat(x[1],s)>0);if(!cells.length)return;
  const sum=cells.reduce((a,x)=>a+stat(x[1],s),0),red=s.startsWith("OMIT"),single=cells.length===1&&cells[0][0]==="_",nm=s.toLowerCase();
  if(s==="WORK"){const k2=`w|${bid}|${tid}`;
   body+=`<div class="scst">${single?`<span class="scsn">${nm}</span>`:chip(k2,true,nm,"")}<b class="scn">${sum}</b></div>`;
   if(!single&&isOpen(k2,true))body+=`<div class="scbr">`+cells.map(([br,c])=>`<div class="scr"><span>${brN(tid,br)}</span><b class="scn">${stat(c,s)}</b></div>`).join("")+`</div>`;
   return}
  if(single){const A=dInfo(cells[0][1],s),dk=`d|${bid}|${tid}|_|${s}|k`;
   body+=`<div class="scst"><span class="scsn">${nm}</span>${numH(dk,sum,A,red)}</div>`+detOf(dk,A);return}
  body+=`<div class="scst"><span class="scsn">${nm}</span><b class="scn${red?" scred":""}">${sum}</b></div><div class="scbr">`+cells.map(([br,c])=>{const A=dInfo(c,s),dk=`d|${bid}|${tid}|${br}|${s}|k`;
   return `<div class="scr"><span>${brN(tid,br)}</span>${numH(dk,stat(c,s),A,false)}</div>`+detOf(dk,A)}).join("")+`</div>`});
 return `<div class="sctw">${head}<div class="scbody">${body}</div></div>`}
/* Status → task/nhánh → chi tiết */
function statusSecH(bid,tasks){let h="";
 STS.forEach(s=>{const rows=[];tasks.forEach(([tid,arr])=>arr.forEach(([br,c])=>{const v=stat(c,s);if(v>0)rows.push({tid,br,c,v})}));
  if(!rows.length)return;const sum=rows.reduce((a,x)=>a+x.v,0),key=`ss|${bid}|${s}`;
  h+=`<div class="sctk"><span class="scbul" style="background:${SCC[s]}"></span>${chip(key,false,s.toLowerCase(),"big")}<b class="sctot${s.startsWith("OMIT")?" scred":""}">${sum}</b></div>`;
  if(isOpen(key,false))h+=`<div class="scbr">`+rows.map(x=>{const A=dInfo(x.c,s),dk=`d|${bid}|${x.tid}|${x.br}|${s}|s`;return `<div class="scr"><span>${esc(cellName(x.tid,x.br))}</span>${numH(dk,x.v,A,false)}</div>`+detOf(dk,A)}).join("")+`</div>`});
 return h||'<div class="empty">Chưa có dữ liệu.</div>'}
/* thẻ 1 đợt nhận */
function batchH(b){
 const a=agg(R.B[b.id]),o=isOpen("b|"+b.id,false);
 let h=`<div class="bc"><div class="bh"><div class="scl"><span class="scdate">입고 날짜 <b>${scD(b.date)}</b></span>${pTag(b.pid)}</div><div class="scrt"><span class="sctotal">총 <b>${a.total}</b></span>${chip("b|"+b.id,false,"","round")}</div></div>${cntH(a)}`;
 if(o){const tasks=tasksOf(b.id),ks="bs|"+b.id,kt="bt|"+b.id;
  h+=`<div class="scsecs"><div class="scsec">${chip(ks,false,"Status","wide")}</div>${isOpen(ks,false)?`<div class="scsb">${statusSecH(b.id,tasks)}</div>`:""}`+
   `<div class="scsec">${chip(kt,true,"Task","wide")}</div>${isOpen(kt,true)?`<div class="scsb">${tasks.map(([tid,arr])=>taskH(b.id,tid,arr)).join("")||'<div class="empty">Chưa có Task trong đợt này.</div>'}</div>`:""}</div>`}
 return h+`</div>`}
/* nhóm theo quý */
function qGroupH(q,A){const key="q|"+q.id,o=isOpen(key,true),a=sumAgg(A.map(b=>b.id));
 return `<div class="scq"><div class="scqh">${chip(key,true,"","round")}<span class="scqn"><b>${esc(q.name)}</b> <small>(${scD(q.start)} - ${scD(q.end)})</small></span><span class="scqr"><span class="scqs${q.locked?" lk":""}">${q.locked?"đã chốt":"đang mở"}</span>${scIb("pen","Sửa / chốt quý","scQEdit('"+q.id+"')","sm")}</span></div>`+
  (o?`<div class="scqt">총 <b>${a.total}</b> · COUNTING <b>${a.cnt}</b> · MATTE COUNTING <b>${a.mc}</b></div>`+(A.map(batchH).join("")||'<div class="empty">Không có đợt nhận trong quý này.</div>'):"")+`</div>`}

function renderSC(){
 R=replay(SC.events);
 const inR=d=>(!scF.from||d>=scF.from)&&(!scF.to||d<=scF.to),bOf=id=>SC.batches.find(x=>x.id===id);
 const qs=scF.qsel.filter(id=>SC.quarters.some(q=>q.id===id));scF.qsel=qs;
 let bl=SC.batches.filter(b=>R.B[b.id]&&inR(b.date)&&pmatch(b)).sort((a,b)=>b.date.localeCompare(a.date));
 if(qs.length)bl=bl.filter(b=>{const q=qOf(b.date);return q&&qs.includes(q.id)});
 const badN=Object.keys(R.bad).length,fl=[];
 if(scF.pid)fl.push("Dự án: "+esc(scF.pid==="_"?"Chưa gán":pn(scF.pid)));
 if(scF.from||scF.to)fl.push("Ngày: "+(scD(scF.from)||"…")+" – "+(scD(scF.to)||"…"));
 if(qs.length)fl.push("Quý: "+qs.map(id=>esc(SC.quarters.find(q=>q.id===id).name)).join(" + "));
 let h=`<div class="sct"><div class="sctg">${scIb("plus","ADD · Thêm đợt nhận","scAdd()","p")}${scIb("ref","UPDATE · Cập nhật","scUpd()","p")}${scIb("clock","History / 기록","scF.hist=!scF.hist;renderSC()",scF.hist?"on":"")}</div><div class="sctg">${scIb("fil","Lọc · Quý","scFilter()",fl.length?"on dot":"")}${scIb("gear","Cài đặt","scCfg()")}</div></div>`;
 if(fl.length)h+=`<div class="scfc">${fl.map(x=>`<span class="tag">${x}</span>`).join("")}<button class="ghost" onclick="scFClear()">Xóa lọc</button></div>`;
 if(badN)h+=`<div class="err">Có ${badN} thao tác không còn hiệu lực (không tính vào số liệu). Xem trong History / 기록.</div>`;
 if(scF.hist){const L2=SC.events.filter(e=>{const b=bOf(e.batchId);return b&&inR(b.date)&&pmatch(b)}).slice().reverse();
  h+=`<div class="detail"><h3>History / 기록</h3>`+(L2.map(e=>`<div class="ev${R.bad[e.id]?" red":""}"><div class="r"><span><span class="tag" style="margin:0">${TYL[e.type]}</span> <small>${fts(e.ts)}${e.edited?" · đã sửa":""}</small></span><span class="acts"><button class="ghost" onclick="scView('${e.id}')">View</button><button class="ghost" onclick="scEdit('${e.id}')">Edit</button><button class="ghost" onclick="scDel('${e.id}')">Delete</button></span></div><div>${esc(evSum(e))}</div>${R.bad[e.id]?`<div class="err" style="margin:4px 0 0">Không còn hiệu lực: ${esc(R.bad[e.id])}</div>`:""}</div>`).join("")||'<div class="empty">Chưa có thao tác nào.</div>')+`</div>`}
 else{
  if(qs.length){const sel=SC.quarters.filter(q=>qs.includes(q.id)),a=sumAgg(bl.map(b=>b.id));
   h+=`<div class="bc sctotc"><div class="bh"><b>Tổng ${sel.length} quý: ${sel.map(q=>esc(q.name)).join(" + ")}</b><span class="sctotal">총 <b>${a.total}</b></span></div>${aggH(a)}<div class="sctt">${Object.keys(a.tk).map(t=>esc(tName(t))+" <b>"+a.tk[t]+"</b>").join(" · ")}</div></div>`}
  if(!SC.quarters.length)h+=bl.map(batchH).join("");
  else{SC.quarters.slice().sort((x,y)=>y.start.localeCompare(x.start)).forEach(q=>{if(qs.length&&!qs.includes(q.id))return;
    const A=bl.filter(b=>b.date>=q.start&&b.date<=q.end);if(A.length||qs.includes(q.id))h+=qGroupH(q,A)});
   const out=bl.filter(b=>!qOf(b.date));
   if(out.length&&!qs.length){const key="q|_out",o=isOpen(key,true);h+=`<div class="scq"><div class="scqh">${chip(key,true,"","round")}<span class="scqn"><b>Chưa thuộc quý nào</b></span></div>`+(o?out.map(batchH).join(""):"")+`</div>`}}
  if(!bl.length)h+=`<div class="empty">${fl.length?"Không có đợt nhận phù hợp bộ lọc.":"Chưa có đợt nhận nào. Bấm + để thêm đợt nhận đầu tiên."}</div>`}
 $("sc").innerHTML=h}

/* ---- commit có kiểm tra phụ thuộc ---- */
function scLockMsg(list){const old={},nw={},ds=new Set();SC.events.forEach(e=>old[e.id]=e);list.forEach(e=>nw[e.id]=e);
 list.forEach(e=>{const o=old[e.id];if(!o||JSON.stringify(o)!==JSON.stringify(e)){ds.add(bDate(e.batchId));if(o)ds.add(bDate(o.batchId))}});
 SC.events.forEach(e=>{if(!nw[e.id])ds.add(bDate(e.batchId))});
 for(const d of ds){const q=qOf(d);if(q&&q.locked)return q.name+" ("+scD(q.start)+" - "+scD(q.end)+") đã chốt. Bấm ✎ ở tiêu đề quý để mở chốt trước khi thêm/sửa/xóa."}return""}
function scCommit(list,ids,err){const lm=scLockMsg(list);if(lm){if(err)err(lm);else alert(lm);return false}
 const R2=replay(list);
 for(const i of ids)if(R2.bad[i]){if(err)err(R2.bad[i]);return false}
 const nb=Object.keys(R2.bad).filter(i=>!R.bad[i]&&!ids.includes(i));
 if(nb.length){const byId={};SC.events.forEach(e=>byId[e.id]=e);
  if(!confirm("Thay đổi này làm "+nb.length+" thao tác khác không còn hợp lệ:\n"+nb.map(i=>"• "+TYL[byId[i].type]+" — "+evSum(byId[i])+"\n   ("+R2.bad[i]+")").join("\n")+"\n\nCác thao tác này vẫn được giữ trong History nhưng bị đánh dấu không còn hiệu lực và không tính vào số liệu. Tiếp tục?"))return false}
 SC.events=list;save();scClose();renderSC();return true}
function scDel(id){const e=SC.events.find(x=>x.id===id);
 if(!confirm("Xóa thao tác này?\n"+TYL[e.type]+" — "+evSum(e)+"\n\nẢnh hưởng của thao tác sẽ được hoàn nguyên và toàn bộ số liệu được tính lại."))return;
 scCommit(SC.events.filter(x=>x.id!==id),[],null)}
function scView(id){const e=SC.events.find(x=>x.id===id),kv=(k,v)=>v?`<div><b>${k}:</b> ${esc(v)}</div>`:"";
 let h=`<h3>${TYL[e.type]}</h3>`+kv("ID",e.id)+kv("Thời gian",fts(e.ts))+kv("Đã sửa",e.edited?fts(e.edited):"")+kv("Dự án",pn(bPid(e.batchId)))+kv("입고 날짜",scD(bDate(e.batchId)));
 if(R.bad[id])h+=`<div class="err">Không còn hiệu lực: ${esc(R.bad[id])}</div>`;
 if(e.type==="add"){h+=kv("총",String(e.total));for(const k in e.items)h+=kv(cellName(...k.split("|")),String(e.items[k]))}
 if(e.type==="chg"){h+=kv("Status","WORK → "+e.status)+kv("Task",tName(e.tid));for(const b in e.parts){const p=e.parts[b];if(p.n)h+=kv(cellName(e.tid,b),p.n+" shot"+(p.codes.length?" · "+p.codes.join(", "):" · chưa định danh"))}}
 if(e.type==="rechg"){const fr=R.from[id]||[];e.moves.forEach((m,i)=>h+=kv(m.code+" ("+cellName(m.tid,m.bid)+")",(fr[i]||"?")+" → "+e.to))}
 if(e.type==="assign")h+=kv("Task",cellName(e.tid,e.bid))+kv("Status",e.status)+kv("Shot Code",e.codes.join(", "));
 h+=kv("Link",e.link)+kv("Ngày Omit",scD(e.omit))+kv("Note",e.note)+`<div class="acts" style="margin-top:14px"><button class="btn" onclick="scClose()">Đóng</button></div>`;scOpen(h)}
function scEdit(id){const e=SC.events.find(x=>x.id===id);if(e.type==="add")scAdd(e);else if(e.type==="assign")alert("Lần gán Shot Code không sửa trực tiếp. Hãy Delete rồi gán lại.");else scUpd(e)}

/* ---- ADD ---- */
function taskRowH(t,ev){const bl=fbr(t,ev),on=ev&&bl.some(b=>ev.items[K(t.id,b.id)]);
 return `<div class="ev"><label class="chk"><input type="checkbox" id="aC_${t.id}" ${on?"checked":""} onchange="document.getElementById('aR_${t.id}').hidden=!this.checked"> <b>${esc(t.name)}</b></label><div id="aR_${t.id}" class="add" style="margin:6px 0 0" ${on?"":"hidden"}>${bl.map(b=>`<label>${esc(b.name||"Số lượng")} <input type="number" min="0" id="aN_${t.id}_${b.id}" value="${ev&&ev.items[K(t.id,b.id)]||""}" style="width:90px" oninput="aSum('${t.id}')"></label>`).join("")}${bl.length>1?`<span class="tag" id="aS_${t.id}"></span>`:""}</div></div>`}
function aSum(tid){const o=document.getElementById("aS_"+tid);if(!o)return;let s=0;document.querySelectorAll("#aR_"+tid+" input").forEach(e=>s+=Math.floor(+e.value||0));o.textContent="Tổng "+tName(tid)+": "+s}
function scAdd(ev){const b=ev&&SC.batches.find(x=>x.id===ev.batchId);scEd=ev||null;
 scOpen(`<h3>${ev?"Sửa ADD":"+ ADD · Thêm đợt nhận shot"}</h3><div class="add"><label>Dự án <select id="aP">${pOpts(ev?(bPid(ev.batchId)||"_"):scDefP(),ev&&!bPid(ev.batchId))}</select></label></div><div class="add"><label>입고 날짜 <input type="date" id="aD" value="${b?b.date:""}"></label><label>총 <input type="number" min="0" id="aT" value="${ev?ev.total:""}" style="width:90px"></label></div>`+
 SC.tasks.filter(t=>!t.hide||(ev&&fbr(t,ev).some(x=>ev.items[K(t.id,x.id)]))).map(t=>taskRowH(t,ev)).join("")+
 `<div class="err" id="scErr"></div><div class="acts"><button class="btn" onclick="scAddSave()">Lưu</button><button class="ghost" onclick="scClose()">Hủy</button></div>`);
 SC.tasks.forEach(t=>aSum(t.id))}
function scAddSave(){const d=$("aD").value,total=Math.floor(+$("aT").value||0);const pid=pv($("aP").value);if(!pid&&!(scEd&&!bPid(scEd.batchId)))return errS("Chọn dự án (nếu chưa có, hãy tạo ở trang Theo dự án)");if(!d)return errS("Chọn 입고 날짜");
 const items={};SC.tasks.forEach(t=>{const cb=$("aC_"+t.id);if(!cb||!cb.checked)return;fbr(t,scEd).forEach(b=>{const el=$("aN_"+t.id+"_"+b.id),n=Math.floor(+(el&&el.value)||0);if(n>0)items[K(t.id,b.id)]=n})});
 if(!total&&!Object.keys(items).length)return errS("Nhập 총 hoặc số lượng của ít nhất một Task");
 if(pid)SC.lastP=pid;const o={batchId:ensureBatch(d,pid).id,type:"add",total,items};
 if(scEd){const ne={...o,id:scEd.id,seq:scEd.seq,ts:scEd.ts,edited:new Date().toISOString()};scCommit(SC.events.map(e=>e.id===scEd.id?ne:e),[ne.id],errS)}
 else{const ne=mkEv(o);scCommit([...SC.events,ne],[ne.id],errS)}}

/* ---- UPDATE ---- */
const baseB=()=>scEd?replay(SC.events.filter(e=>e.seq<scEd.seq)).B:R.B;
function fieldsH(s){let h="";if(s==="OMIT (후)")h+=`<input id="uL" placeholder="Link đã gửi (không bắt buộc)">`;
 if(s==="OMIT (후)"||s==="OMIT (전)")h+=`<label>Ngày Omit * <input type="date" id="uO"></label>`;
 return (h?`<div class="add">${h}</div>`:"")+`<textarea id="uN" rows="2" placeholder="Note (không bắt buộc, Enter để xuống dòng)"></textarea>`}
function chgH(B,bt){const items=B[bt.id].items,tids=[...new Set(Object.keys(items).map(k=>k.split("|")[0]))];
 let h=`<div class="add"><label>Status <select id="uS" onchange="scRe(1)"><option value="">— chọn —</option>${STS.map(s=>`<option>${s}</option>`).join("")}</select></label></div>`;
 if(!U.uS)return h;
 h+=`<div class="add"><label>Task <select id="uT" onchange="scRe(1)"><option value="">— chọn —</option>${tids.map(t=>`<option value="${t}">${esc(tName(t))}</option>`).join("")}</select></label></div>`;
 if(!U.uT||!tids.includes(U.uT))return h;
 const keys=Object.keys(items).filter(k=>k.startsWith(U.uT+"|")),multi=keys.length>1;
 if(multi)h+=`<div class="add"><label>Tổng số lượng <input type="number" min="0" id="uQ" oninput="scSum()" style="width:90px"></label><span class="red" id="uQs"></span></div>`;
 h+=keys.map(k=>{const bid=k.split("|")[1],c=items[k];return `<div class="ev"><b>${esc(cellName(U.uT,bid))}</b> <span class="tag">WORK chưa định danh: ${unidW(c)}</span><div class="add" style="margin:6px 0"><label>${multi?esc(bName(U.uT,bid)):"Số lượng"} <input type="number" min="0" id="uB_${bid}" oninput="scSum()" style="width:90px"></label></div><textarea id="uC_${bid}" rows="2" placeholder="Shot Code (mỗi dòng 1 mã, không bắt buộc)"></textarea></div>`}).join("");
 return h+fieldsH(U.uS)}
function pools(B,bt){const o=[];for(const k in B[bt.id].items){const c=B[bt.id].items[k],[t,b]=k.split("|");STS.forEach(s=>{const p=s==="WORK"?unidW(c):(c.u[s]||0);if(p>0)o.push({v:t+"|"+b+"|"+s,t:cellName(t,b)+" · "+s+" · còn "+p+" chưa định danh"})})}return o}
function rechgH(B,bt){let h=`<textarea id="uK" rows="3" placeholder="Nhập Shot Code (mỗi dòng 1 mã hoặc cách nhau bằng dấu phẩy)"></textarea><div class="add"><button class="ghost ok" onclick="scCheck()">Kiểm tra Shot Code</button></div>`;
 if(!an)return h;
 h+=an.map((a,i)=>a.f.length?`<div class="ev"><b>${esc(a.code)}</b>`+a.f.map((f,j)=>`<label class="chk"><input type="checkbox" id="rM_${i}_${j}"> ${esc(cellName(f.tid,f.bid))} · hiện tại: <b>${f.st}</b></label>`).join("")+`</div>`:
  `<div class="ev"><b>${esc(a.code)}</b> <span class="tag red">Chưa có trong dữ liệu</span>${scEd?"":`<label class="chk">Gán cho shot chưa định danh: <select id="rA_${i}"><option value="">— bỏ qua mã này —</option>${pools(B,bt).map(p=>`<option value="${p.v}">${esc(p.t)}</option>`).join("")}</select></label>`}</div>`).join("");
 h+=`<div class="add"><label>Chuyển đến <select id="uS" onchange="scRe(1)"><option value="">— chọn —</option>${STS.map(s=>`<option>${s}</option>`).join("")}</select></label></div>`;
 return h+(U.uS?fieldsH(U.uS):"")}
function updH(){const P=U.uP||"",d=U.uD||"",B=baseB(),bt=d&&selBt(B),
  ds=SC.batches.filter(b=>(b.pid||"")===pv(P)&&B[b.id]).map(b=>b.date).sort().reverse();
 if(d&&!ds.includes(d))ds.unshift(d);
 let h=`<h3>${scEd?"Sửa UPDATE":"UPDATE · Cập nhật trạng thái"}</h3><div class="add"><label>Dự án <select id="uP" onchange="scPick(this.value)" ${scEd?"disabled":""}>${pOpts(P,SC.batches.some(b=>!b.pid)||P==="_")}</select></label></div><div class="add"><label>입고 날짜 <select id="uD" onchange="an=null;scRe(1)" ${scEd?"disabled":""}><option value="">— chọn —</option>${ds.map(x=>`<option value="${x}">${scD(x)}</option>`).join("")}</select></label></div>`;
 if(!ds.length)h+=`<div class="err">Dự án này chưa có đợt nhận. Hãy dùng + ADD trước.</div>`;
 else if(d&&!bt)h+=`<div class="err">Không có đợt nhận ngày ${scD(d)}. Hãy dùng + ADD trước.</div>`;
 let M="";if(bt){M=U.uM||"";h+=`<div class="add"><label>Tác vụ <select id="uM" onchange="an=null;scRe(1)" ${scEd?"disabled":""}><option value="">— chọn —</option><option value="chg">변경</option><option value="rechg">재변경</option></select></label></div>`;
  if(M==="chg")h+=chgH(B,bt);else if(M==="rechg")h+=rechgH(B,bt)}
 return h+`<div class="err" id="scErr"></div><div class="acts"><button class="btn" onclick="scUpSave()" ${M?"":"disabled"}>Lưu</button><button class="ghost" onclick="scClose()">Hủy</button></div>`}
function scPick(v){U={uP:v};an=null;scRe()}
function scRe(g){if(g)grab();$("scmb").innerHTML=updH();restore();scSum();scOpen()}
function scSum(){const q=$("uQ"),o=$("uQs");if(!q||!o)return;let s=0;document.querySelectorAll('#scmb [id^="uB_"]').forEach(e=>s+=Math.floor(+e.value||0));const t=Math.floor(+q.value||0);o.textContent="Phân chia: "+s+" / "+t;o.className=s===t?"ok":"red"}
function scAn(text,B){const bt=selBt(B);return[...new Set(parseRaw(text))].map(code=>({code,f:Object.keys(B[bt.id].items).filter(k=>B[bt.id].items[k].sh[code]).map(k=>({tid:k.split("|")[0],bid:k.split("|")[1],st:B[bt.id].items[k].sh[code].st}))}))}
function scCheck(){grab();if(!(U.uK||"").trim())return errS("Nhập ít nhất một Shot Code");an=scAn(U.uK,baseB());for(const k in U)if(/^r[MA]_/.test(k))delete U[k];an.forEach((a,i)=>{if(a.f.length===1)U["rM_"+i+"_0"]=true});scRe()}
function scUpd(ev){scEd=ev||null;U={uP:scDefP()||"_"};an=null;
 if(ev){U.uP=bPid(ev.batchId)||"_";U.uD=bDate(ev.batchId);U.uL=ev.link||"";U.uO=ev.omit||"";U.uN=ev.note||"";
  if(ev.type==="chg"){U.uM="chg";U.uS=ev.status;U.uT=ev.tid;let q=0;for(const b in ev.parts){U["uB_"+b]=ev.parts[b].n||"";U["uC_"+b]=ev.parts[b].codes.join("\n");q+=ev.parts[b].n||0}U.uQ=q||""}
  else{U.uM="rechg";U.uS=ev.to;U.uK=ev.moves.map(m=>m.code).join("\n");an=scAn(U.uK,baseB());an.forEach((a,i)=>a.f.forEach((f,j)=>{U["rM_"+i+"_"+j]=ev.moves.some(m=>m.code===a.code&&m.tid===f.tid&&m.bid===f.bid)}))}}
 scRe()}
function scUpSave(){grab();const B=baseB(),bt=selBt(B);if(!bt)return errS("Chưa chọn đợt nhận");if(pv(U.uP))SC.lastP=pv(U.uP);
 const o={batchId:bt.id,link:U.uL||"",omit:U.uO||"",note:(U.uN||"").trim()};
 if((U.uS==="OMIT (후)"||U.uS==="OMIT (전)")&&!U.uO)return errS("Ngày Omit là bắt buộc");
 let evs=[];
 if(U.uM==="chg"){if(!U.uS||!U.uT)return errS("Chọn Status và Task");
  const keys=Object.keys(B[bt.id].items).filter(k=>k.startsWith(U.uT+"|")),parts={};let sum=0;
  for(const k of keys){const bid=k.split("|")[1],n=Math.floor(+U["uB_"+bid]||0),raw=parseRaw(U["uC_"+bid]),codes=[...new Set(raw)];
   if(raw.length!==codes.length)return errS("Shot Code bị trùng trong danh sách ("+cellName(U.uT,bid)+")");
   if(codes.length&&codes.length!==n)return errS("Số Shot Code ("+codes.length+") phải bằng số lượng ("+n+") ở "+cellName(U.uT,bid));
   parts[bid]={n,codes};sum+=n}
  if(keys.length>1&&sum!==Math.floor(+U.uQ||0))return errS("Tổng phân chia ("+sum+") phải bằng tổng số lượng ("+(Math.floor(+U.uQ||0))+")");
  if(!sum)return errS("Chưa nhập số lượng");
  evs=[{...o,type:"chg",status:U.uS,tid:U.uT,parts}]}
 else if(U.uM==="rechg"){if(!an)return errS("Hãy bấm Kiểm tra Shot Code trước");if(!U.uS)return errS("Chọn trạng thái muốn chuyển đến");
  const moves=[],asg={},skip=[];
  an.forEach((a,i)=>{if(a.f.length)a.f.forEach((f,j)=>{if(U["rM_"+i+"_"+j])moves.push({tid:f.tid,bid:f.bid,code:a.code})});
   else{const v=U["rA_"+i];if(v){const[t,b,s]=v.split("|");(asg[v]=asg[v]||{batchId:bt.id,type:"assign",tid:t,bid:b,status:s,codes:[]}).codes.push(a.code);moves.push({tid:t,bid:b,code:a.code})}else skip.push(a.code)}});
  if(!moves.length)return errS("Không có shot hợp lệ để chuyển");
  if(skip.length&&!confirm("Các mã sau không có trong dữ liệu và sẽ bị bỏ qua:\n"+skip.join(", ")+"\n\nTiếp tục với các mã còn lại?"))return;
  evs=[...Object.values(asg),{...o,type:"rechg",moves,to:U.uS}]}
 else return errS("Chọn tác vụ");
 if(scEd){const ne={...evs[0],id:scEd.id,seq:scEd.seq,ts:scEd.ts,edited:new Date().toISOString()};scCommit(SC.events.map(e=>e.id===scEd.id?ne:e),[ne.id],errS)}
 else{const ne=evs.map(mkEv);scCommit([...SC.events,...ne],ne.map(e=>e.id),errS)}}

/* ---- Cài đặt ---- */
const scUsed=(tid,bid)=>SC.events.some(e=>(e.type==="add"&&Object.keys(e.items).some(k=>k.startsWith(tid+"|")&&(!bid||k.endsWith("|"+bid))))||((e.type==="chg"||e.type==="assign")&&e.tid===tid&&(!bid||(e.type==="chg"?e.parts[bid]&&e.parts[bid].n:e.bid===bid)))||(e.type==="rechg"&&e.moves.some(m=>m.tid===tid&&(!bid||m.bid===bid))));
function scCfg(){let h=`<h3>Cài đặt Shot Counting</h3><h4>Task và nhánh nhỏ</h4><p class="sub" style="margin:0 0 8px">Tên Task tự chuyển IN HOA, nhánh nhỏ chữ thường. Xóa Task hoặc nhánh đã có dữ liệu chỉ ẩn khỏi form, dữ liệu và lịch sử được giữ nguyên.</p>`;
 SC.tasks.forEach(t=>{h+=`<div class="ev${t.hide?" fin":""}"><div class="add" style="margin:0"><button class="ghost" onclick="scMv('${t.id}',-1)" aria-label="Lên">▲</button><button class="ghost" onclick="scMv('${t.id}',1)" aria-label="Xuống">▼</button><input value="${esc(t.name)}" onchange="scRn('${t.id}','',this.value)" aria-label="Tên Task" style="font-weight:700;flex:1"><button class="ghost" onclick="scDelT('${t.id}')">${t.hide?"Hiện lại":"Xóa"}</button></div><div class="add" style="margin:6px 0 0">${t.br.map(b=>`<span class="brc${b.hide?" fin":""}"><button class="ghost" onclick="scMv('${t.id}',-1,'${b.id}')">◀</button><input value="${esc(b.name)}" onchange="scRn('${t.id}','${b.id}',this.value)" style="width:90px"><button class="ghost" onclick="scMv('${t.id}',1,'${b.id}')">▶</button><button class="ghost" onclick="scDelB('${t.id}','${b.id}')">${b.hide?"Hiện":"✕"}</button></span>`).join("")}<input id="nb_${t.id}" placeholder="+ nhánh nhỏ" style="width:110px"><button class="ghost" onclick="scAddB('${t.id}')">Thêm nhánh</button></div></div>`});
 h+=`<div class="add"><input id="nt" placeholder="Tên Task mới"><button class="btn" onclick="scAddT()">Thêm Task</button></div>`;
 h+=`<p class="sub" style="margin:14px 0 0">Quý (chốt quý, xem tổng nhiều quý): dùng nút Lọc. Sao lưu / khôi phục: dùng nút ⚙ ở đầu trang (đã gồm cả dữ liệu Shot Counting).</p><div class="acts" style="margin-top:14px"><button class="btn" onclick="scClose()">Xong</button></div>`;
 scOpen(h)}
const scAfter=()=>{save();scCfg();renderSC()};
function scRn(tid,bid,v){v=v.trim();if(!v)return scCfg();const t=scT(tid);if(bid)t.br.find(b=>b.id===bid).name=v.toLowerCase();else t.name=v.toUpperCase();scAfter()}
function scMv(tid,d,bid){const a=bid?scT(tid).br:SC.tasks,i=a.findIndex(x=>x.id===(bid||tid)),j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];scAfter()}
function scDelT(tid){const t=scT(tid);if(t.hide){t.hide=false}else if(scUsed(tid)){if(!confirm("Task "+t.name+" đã có dữ liệu. Chỉ ẩn khỏi form Add/Update, dữ liệu và lịch sử được giữ nguyên. Tiếp tục?"))return;t.hide=true}else SC.tasks=SC.tasks.filter(x=>x.id!==tid);scAfter()}
function scDelB(tid,bid){const t=scT(tid),b=t.br.find(x=>x.id===bid);if(b.hide){b.hide=false}else if(scUsed(tid,bid)){if(!confirm("Nhánh "+b.name+" đã có dữ liệu. Chỉ ẩn khỏi form, dữ liệu và lịch sử được giữ nguyên. Tiếp tục?"))return;b.hide=true}else t.br=t.br.filter(x=>x.id!==bid);scAfter()}
function scAddT(){const v=$("nt").value.trim().toUpperCase();if(!v)return;SC.tasks.push({id:"t_"+uid(),name:v,br:[]});scAfter()}
function scAddB(tid){const v=$("nb_"+tid).value.trim().toLowerCase();if(!v)return;scT(tid).br.push({id:"b_"+uid(),name:v});scAfter()}
/* ---- LỌC & QUÝ ---- */
function scFilter(){const leg=SC.batches.some(b=>!b.pid),Q=SC.quarters.slice().sort((a,b)=>b.start.localeCompare(a.start)),rg=q=>scD(q.start)+" - "+scD(q.end);
 scOpen(`<h3>Lọc</h3><div class="add"><label>Dự án <select onchange="scF.pid=this.value;renderSC()"><option value="">Tất cả dự án</option>${pOpts(scF.pid,leg)}</select></label></div>
 <div class="add"><label>Từ ngày <input type="date" value="${scF.from}" onchange="scF.from=this.value;renderSC()"></label><label>đến ngày <input type="date" value="${scF.to}" onchange="scF.to=this.value;renderSC()"></label></div>
 <h4>1 · Chốt quý</h4><p class="sub" style="margin:0 0 8px">Đặt khoảng ngày cho quý, rồi bấm ✎ để chốt. Quý đã chốt không cho thêm/sửa/xóa ADD, UPDATE có 입고 날짜 trong khoảng đó.</p>`+
 (Q.map(q=>`<div class="ev"><div class="r"><span><b>${esc(q.name)}</b> <span class="tag">${rg(q)}</span> <span class="tag${q.locked?" ok":""}">${q.locked?"đã chốt":"đang mở"}</span></span>${scIb("pen","Sửa / chốt quý","scQEdit('"+q.id+"',1)","sm")}</div></div>`).join("")||'<div class="empty">Chưa có quý nào.</div>')+
 `<div class="add"><input id="qn" placeholder="Tên quý, ví dụ Q1" style="width:120px"><input type="date" id="qs"><input type="date" id="qe"><button class="btn" onclick="scQAdd()">Thêm quý</button></div>
 <h4>2 · Xem tổng nhiều quý</h4><p class="sub" style="margin:0 0 8px">Tick các quý cần xem: danh sách chính chỉ hiện các quý đó, kèm thẻ tổng cộng.</p>`+
 (Q.map(q=>`<label class="chk"><input type="checkbox" ${scF.qsel.includes(q.id)?"checked":""} onchange="scQSel('${q.id}',this.checked)"> <b>${esc(q.name)}</b> <span class="tag">${rg(q)}</span></label>`).join("")||'<div class="empty">Chưa có quý nào.</div>')+
 `<div class="acts" style="margin-top:14px"><button class="ghost" onclick="scFClear(1)">Xóa lọc</button><button class="btn" onclick="scClose()">Xong</button></div>`)}
function scFClear(m){scF.pid="";scF.from=scF.to="";scF.qsel=[];renderSC();if(m)scFilter()}
function scQSel(id,on){scF.qsel=scF.qsel.filter(x=>x!==id);if(on)scF.qsel.push(id);renderSC()}
const scQBack=f=>f?scFilter():scClose();
function scQAdd(){const n=$("qn").value.trim(),st=$("qs").value,e=$("qe").value;
 if(!n||!st||!e||e<st)return alert("Nhập tên quý, ngày bắt đầu và ngày kết thúc (kết thúc không trước bắt đầu).");
 const ov=qOver(st,e);if(ov)return alert("Khoảng ngày trùng với "+ov.name+" ("+scD(ov.start)+" - "+scD(ov.end)+").");
 SC.quarters.push({id:"q_"+uid(),name:n,start:st,end:e,locked:false});save();renderSC();scFilter()}
function scQEdit(id,f){const q=SC.quarters.find(x=>x.id===id);f=f?1:0;
 if(q.locked)return scOpen(`<h3>${esc(q.name)} · đã chốt</h3><p class="sub">${scD(q.start)} - ${scD(q.end)}. Mở chốt để sửa tên/khoảng ngày hoặc thêm/sửa/xóa dữ liệu trong quý này.</p><div class="acts"><button class="btn" onclick="scQLock('${id}',${f})">Mở chốt</button><button class="ghost" onclick="scQBack(${f})">Đóng</button></div>`);
 scOpen(`<h3>Sửa quý</h3><div class="add"><label>Tên <input id="qEn" value="${esc(q.name)}" style="width:120px"></label></div><div class="add"><label>Từ <input type="date" id="qEs" value="${q.start}"></label><label>đến <input type="date" id="qEe" value="${q.end}"></label></div><div class="err" id="scErr"></div><div class="acts"><button class="btn" onclick="scQSave('${id}',${f})">Lưu</button><button class="btn" onclick="scQSave('${id}',${f},1)">Chốt quý</button><button class="ghost" onclick="scQDel('${id}',${f})">Xóa quý</button><button class="ghost" onclick="scQBack(${f})">Hủy</button></div>`)}
function scQSave(id,f,lock){const q=SC.quarters.find(x=>x.id===id),n=$("qEn").value.trim(),st=$("qEs").value,e=$("qEe").value;
 if(!n||!st||!e||e<st)return errS("Nhập tên quý và khoảng ngày hợp lệ");
 const ov=qOver(st,e,id);if(ov)return errS("Khoảng ngày trùng với "+ov.name+" ("+scD(ov.start)+" - "+scD(ov.end)+")");
 if(lock&&!confirm("Chốt "+n+" ("+scD(st)+" - "+scD(e)+")?\n\nSau khi chốt, không thể thêm/sửa/xóa ADD, UPDATE có 입고 날짜 trong khoảng này. Có thể mở chốt lại bằng nút ✎."))return;
 q.name=n;q.start=st;q.end=e;if(lock)q.locked=true;save();renderSC();scQBack(f)}
function scQLock(id,f){SC.quarters.find(x=>x.id===id).locked=false;save();renderSC();scQBack(f)}
function scQDel(id,f){const q=SC.quarters.find(x=>x.id===id);if(!confirm("Xóa "+q.name+"? Dữ liệu đợt nhận không bị xóa, chỉ bỏ nhóm quý."))return;
 SC.quarters=SC.quarters.filter(x=>x.id!==id);scF.qsel=scF.qsel.filter(x=>x!==id);save();renderSC();scQBack(f)}
Object.assign(window,{scAdd,scUpd,scCfg,scClose,scView,scEdit,scDel,scAddSave,scUpSave,scRe,scSum,scCheck,aSum,scRn,scMv,scDelT,scDelB,scAddT,scAddB,scTg,scPick,scFilter,scFClear,scQSel,scQAdd,scQEdit,scQSave,scQLock,scQDel,scQBack,renderSC});

const SC_MODAL='<div class="bg" id="scm" hidden onclick="if(event.target===this)scClose()"><div class="scs" id="scmb" role="dialog" aria-label="Shot Counting"></div></div>';
App.register({
  id:"counting",
  title:"Shot Counting",
  after:"tasks",            /* đặt ngay bên phải tab "Theo dự án" */
  mount(panel){            /* core gọi 1 lần: tạo khung giao diện của module */
    panel.innerHTML='<div id="sc"></div>';
    document.body.insertAdjacentHTML("beforeend",SC_MODAL);
    renderSC();
  },
  render(){renderSC()}     /* core gọi lại khi cần vẽ lại (ví dụ sau khi nhập dữ liệu) */
});
