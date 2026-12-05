/* =====================================================================
   MODULE: Shot Counting   (id: counting)
   - Dữ liệu lưu ở S.sc (qua App.ns). Giao diện + logic nằm hoàn toàn trong file này.
   - Quy ước: mọi tên hàm/biến toàn cục của module này bắt đầu bằng "sc" (hoặc là tên
     engine nội bộ) để không trùng với module khác.
   - Core chỉ cần module gọi App.register(...) ở cuối file.
   ===================================================================== */
const SC=App.ns("sc",{tasks:[{id:"t_comp",name:"COMP",br:[{id:"b_comp",name:"comp"},{id:"b_rem",name:"remove"}]},{id:"t_matte",name:"MATTE",br:[],special:"matte"},{id:"t_roto",name:"ROTO",br:[]},{id:"t_mm",name:"MM",br:[]}],batches:[],events:[],quarters:[],seq:0});SC.tasks.forEach(t=>{t.br=t.br||[]});
let R,scF={from:"",to:"",hist:false,open:{}},U={},scEd=null,an=null;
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
  if(t&&t.special==="matte")r.mc+=w+f+stat(c,"OMIT (후)");else r.cnt+=w+f+stat(c,"OMIT (전)")}
 return r}
/*ENGINE-END*/

const TYL={add:"ADD",chg:"UPDATE · 변경",rechg:"UPDATE · 재변경",assign:"재변경 · Gán code"};
const mkEv=o=>({id:"e_"+uid(),seq:++SC.seq,ts:new Date().toISOString(),...o});
const batchOn=d=>SC.batches.find(b=>b.date===d);
const ensureBatch=d=>{let b=batchOn(d);if(!b){b={id:"bt_"+uid(),date:d};SC.batches.push(b)}return b};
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
function evSum(e){const d=fmt(bDate(e.batchId))||"?";
 if(e.type==="add"){const tk={};for(const k in e.items){const[t,b]=k.split("|");(tk[t]=tk[t]||[]).push([b,e.items[k]])}
  return d+" · 총 "+e.total+(Object.keys(tk).length?" · ":"")+Object.keys(tk).map(t=>tName(t)+" "+tk[t].reduce((a,x)=>a+x[1],0)+(tk[t].length>1||tk[t][0][0]!=="_"?" ("+tk[t].map(x=>bName(t,x[0])+" "+x[1]).join(", ")+")":"")).join(", ")}
 if(e.type==="chg")return d+" · "+e.status+" · "+tName(e.tid)+": "+Object.keys(e.parts).filter(b=>e.parts[b].n).map(b=>(b==="_"?"":bName(e.tid,b)+" ")+e.parts[b].n).join(", ");
 if(e.type==="rechg")return d+" · "+e.moves.map(m=>m.code).join(", ")+" → "+e.to;
 return d+" · Gán "+e.codes.join(", ")+" ("+cellName(e.tid,e.bid)+" · "+e.status+")"}
function stH(c,s){const v=stat(c,s),ids=Object.keys(c.sh).filter(k=>c.sh[k].st===s),un=s==="WORK"?0:(c.u[s]||0),en=(c.ent[s]||[]).filter(e=>e.n>0);
 const inf=x=>[x.link&&"Link: "+esc(x.link),x.omit&&"Ngày Omit: "+fmt(x.omit),x.note&&"Note: "+esc(x.note)].filter(Boolean).join(" · ");
 return `<div class="sr${v?"":" z"}"><span class="sn" style="--c:${SCC[s]}">${s}</span><b>${v}</b>`+((ids.length||un)?`<div class="sd">`+ids.map(k=>`<div><code>${esc(k)}</code> ${inf(c.sh[k])}</div>`).join("")+(un?`<div>${un} shot chưa định danh</div>`+en.map(e=>`<div class="ln">${e.n} shot${inf(e)?" · "+inf(e):""}</div>`).join(""):"")+`</div>`:"")+`</div>`}
function detH(bid){const b=R.B[bid],by={};Object.keys(b.items).forEach(k=>{const[t,br]=k.split("|");(by[t]=by[t]||[]).push([br,b.items[k]])});
 const ord=SC.tasks.map(t=>t.id).filter(t=>by[t]);Object.keys(by).forEach(t=>{if(!ord.includes(t))ord.push(t)});
 return ord.map(tid=>{const t=scT(tid),arr=by[tid].sort((x,y)=>(t?t.br.findIndex(q=>q.id===x[0]):0)-(t?t.br.findIndex(q=>q.id===y[0]):0)),tot=arr.reduce((a,x)=>a+x[1].n,0);
  return `<div class="dt"><h4>${esc(tName(tid))} <span class="tag">tổng ${tot}</span></h4>`+arr.map(([br,c])=>`<div class="dbr">${br==="_"?"":`<div class="bn">${esc(bName(tid,br))} <span class="tag">${c.n}</span></div>`}`+STS.map(s=>stH(c,s)).join("")+`</div>`).join("")+`</div>`}).join("")}
const aggH=a=>`<div class="chs">${STS.map(s=>`<span class="chp" style="--c:${SCC[s]}">${s} <b>${a.sts[s]}</b></span>`).join("")}</div><div class="cnts"><span class="cn">COUNTING <b>${a.cnt}</b></span><span class="cn mt">MATTE COUNTING <b>${a.mc}</b></span></div>`;
function renderSC(){
 R=replay(SC.events);
 const inR=d=>(!scF.from||d>=scF.from)&&(!scF.to||d<=scF.to);
 const bl=SC.batches.filter(b=>R.B[b.id]&&inR(b.date)).sort((a,b)=>b.date.localeCompare(a.date));
 const badN=Object.keys(R.bad).length;
 let h=`<div class="sct"><button class="btn" onclick="scAdd()">+ ADD</button><button class="btn" onclick="scUpd()" aria-label="UPDATE">↻ UPDATE</button><button class="ghost${scF.hist?" ok":""}" onclick="scF.hist=!scF.hist;renderSC()">History / 기록</button><button class="ghost" onclick="scCfg()">⚙ Cài đặt</button></div>
 <div class="add"><label>Từ ngày <input type="date" value="${scF.from}" onchange="scF.from=this.value;renderSC()"></label><label>đến ngày <input type="date" value="${scF.to}" onchange="scF.to=this.value;renderSC()"></label>${scF.from||scF.to?`<button class="ghost" onclick="scF.from=scF.to='';renderSC()">Xóa lọc</button>`:""}</div>`;
 if(badN)h+=`<div class="err">Có ${badN} thao tác không còn hiệu lực (không tính vào số liệu). Xem trong History / 기록.</div>`;
 if(scF.hist){const L=SC.events.filter(e=>inR(bDate(e.batchId))).slice().reverse();
  h+=`<div class="detail"><h3>History / 기록</h3>`+(L.map(e=>`<div class="ev${R.bad[e.id]?" red":""}"><div class="r"><span><span class="tag" style="margin:0">${TYL[e.type]}</span> <small>${fts(e.ts)}${e.edited?" · đã sửa":""}</small></span><span class="acts"><button class="ghost" onclick="scView('${e.id}')">View</button><button class="ghost" onclick="scEdit('${e.id}')">Edit</button><button class="ghost" onclick="scDel('${e.id}')">Delete</button></span></div><div>${esc(evSum(e))}</div>${R.bad[e.id]?`<div class="err" style="margin:4px 0 0">Không còn hiệu lực: ${esc(R.bad[e.id])}</div>`:""}</div>`).join("")||'<div class="empty">Chưa có thao tác nào.</div>')+`</div>`}
 else{
  if(SC.quarters.length)h+=`<div class="detail" style="margin-top:0"><h3>Tổng hợp theo quý</h3>`+SC.quarters.map(q=>{const a={total:0,sts:Object.fromEntries(STS.map(s=>[s,0])),cnt:0,mc:0,tk:{}};
   SC.batches.filter(b=>R.B[b.id]&&b.date>=q.start&&b.date<=q.end).forEach(b=>{const x=agg(R.B[b.id]);a.total+=x.total;a.cnt+=x.cnt;a.mc+=x.mc;STS.forEach(s=>a.sts[s]+=x.sts[s]);for(const t in x.tk)a.tk[t]=(a.tk[t]||0)+x.tk[t]});
   return `<div class="ev"><b>${esc(q.name)}</b> <span class="tag">${fmt(q.start)} – ${fmt(q.end)}</span><div>Tổng nhận: <b>${a.total}</b> · ${Object.keys(a.tk).map(t=>esc(tName(t))+" "+a.tk[t]).join(", ")||"chưa có Task"}</div>${aggH(a)}</div>`}).join("")+`</div>`;
  h+=bl.map(b=>{const a=agg(R.B[b.id]),o=scF.open[b.id],oq=SC.quarters.length&&!SC.quarters.some(q=>b.date>=q.start&&b.date<=q.end);
   return `<div class="bc"><div class="bh"><div class="bt"><span>입고 날짜 ${fmt(b.date)}</span><b>총 ${a.total}</b>${oq?'<span class="tag">Ngoài quý</span>':""}</div><button class="ghost" aria-expanded="${!!o}" onclick="scF.open['${b.id}']=!scF.open['${b.id}'];renderSC()">${o?"▲ Thu gọn":"▼ Mở rộng"}</button></div>${aggH(a)}${o?`<div class="dd">${detH(b.id)}</div>`:""}</div>`}).join("")||'<div class="empty">Chưa có đợt nhận nào. Bấm + ADD để thêm đợt nhận đầu tiên.</div>'}
 $("sc").innerHTML=h}

/* ---- commit có kiểm tra phụ thuộc ---- */
function scCommit(list,ids,err){const R2=replay(list);
 for(const i of ids)if(R2.bad[i]){if(err)err(R2.bad[i]);return false}
 const nb=Object.keys(R2.bad).filter(i=>!R.bad[i]&&!ids.includes(i));
 if(nb.length){const byId={};SC.events.forEach(e=>byId[e.id]=e);
  if(!confirm("Thay đổi này làm "+nb.length+" thao tác khác không còn hợp lệ:\n"+nb.map(i=>"• "+TYL[byId[i].type]+" — "+evSum(byId[i])+"\n   ("+R2.bad[i]+")").join("\n")+"\n\nCác thao tác này vẫn được giữ trong History nhưng bị đánh dấu không còn hiệu lực và không tính vào số liệu. Tiếp tục?"))return false}
 SC.events=list;save();scClose();renderSC();return true}
function scDel(id){const e=SC.events.find(x=>x.id===id);
 if(!confirm("Xóa thao tác này?\n"+TYL[e.type]+" — "+evSum(e)+"\n\nẢnh hưởng của thao tác sẽ được hoàn nguyên và toàn bộ số liệu được tính lại."))return;
 scCommit(SC.events.filter(x=>x.id!==id),[],null)}
function scView(id){const e=SC.events.find(x=>x.id===id),kv=(k,v)=>v?`<div><b>${k}:</b> ${esc(v)}</div>`:"";
 let h=`<h3>${TYL[e.type]}</h3>`+kv("ID",e.id)+kv("Thời gian",fts(e.ts))+kv("Đã sửa",e.edited?fts(e.edited):"")+kv("입고 날짜",fmt(bDate(e.batchId)));
 if(R.bad[id])h+=`<div class="err">Không còn hiệu lực: ${esc(R.bad[id])}</div>`;
 if(e.type==="add"){h+=kv("총",String(e.total));for(const k in e.items)h+=kv(cellName(...k.split("|")),String(e.items[k]))}
 if(e.type==="chg"){h+=kv("Status","WORK → "+e.status)+kv("Task",tName(e.tid));for(const b in e.parts){const p=e.parts[b];if(p.n)h+=kv(cellName(e.tid,b),p.n+" shot"+(p.codes.length?" · "+p.codes.join(", "):" · chưa định danh"))}}
 if(e.type==="rechg"){const fr=R.from[id]||[];e.moves.forEach((m,i)=>h+=kv(m.code+" ("+cellName(m.tid,m.bid)+")",(fr[i]||"?")+" → "+e.to))}
 if(e.type==="assign")h+=kv("Task",cellName(e.tid,e.bid))+kv("Status",e.status)+kv("Shot Code",e.codes.join(", "));
 h+=kv("Link",e.link)+kv("Ngày Omit",fmt(e.omit))+kv("Note",e.note)+`<div class="acts" style="margin-top:14px"><button class="btn" onclick="scClose()">Đóng</button></div>`;scOpen(h)}
function scEdit(id){const e=SC.events.find(x=>x.id===id);if(e.type==="add")scAdd(e);else if(e.type==="assign")alert("Lần gán Shot Code không sửa trực tiếp. Hãy Delete rồi gán lại.");else scUpd(e)}

/* ---- ADD ---- */
function taskRowH(t,ev){const bl=fbr(t,ev),on=ev&&bl.some(b=>ev.items[K(t.id,b.id)]);
 return `<div class="ev"><label class="chk"><input type="checkbox" id="aC_${t.id}" ${on?"checked":""} onchange="document.getElementById('aR_${t.id}').hidden=!this.checked"> <b>${esc(t.name)}</b></label><div id="aR_${t.id}" class="add" style="margin:6px 0 0" ${on?"":"hidden"}>${bl.map(b=>`<label>${esc(b.name||"Số lượng")} <input type="number" min="0" id="aN_${t.id}_${b.id}" value="${ev&&ev.items[K(t.id,b.id)]||""}" style="width:90px" oninput="aSum('${t.id}')"></label>`).join("")}${bl.length>1?`<span class="tag" id="aS_${t.id}"></span>`:""}</div></div>`}
function aSum(tid){const o=document.getElementById("aS_"+tid);if(!o)return;let s=0;document.querySelectorAll("#aR_"+tid+" input").forEach(e=>s+=Math.floor(+e.value||0));o.textContent="Tổng "+tName(tid)+": "+s}
function scAdd(ev){const b=ev&&SC.batches.find(x=>x.id===ev.batchId);scEd=ev||null;
 scOpen(`<h3>${ev?"Sửa ADD":"+ ADD · Thêm đợt nhận shot"}</h3><div class="add"><label>입고 날짜 <input type="date" id="aD" value="${b?b.date:""}"></label><label>총 <input type="number" min="0" id="aT" value="${ev?ev.total:""}" style="width:90px"></label></div>`+
 SC.tasks.filter(t=>!t.hide||(ev&&fbr(t,ev).some(x=>ev.items[K(t.id,x.id)]))).map(t=>taskRowH(t,ev)).join("")+
 `<div class="err" id="scErr"></div><div class="acts"><button class="btn" onclick="scAddSave()">Lưu</button><button class="ghost" onclick="scClose()">Hủy</button></div>`);
 SC.tasks.forEach(t=>aSum(t.id))}
function scAddSave(){const d=$("aD").value,total=Math.floor(+$("aT").value||0);if(!d)return errS("Chọn 입고 날짜");
 const items={};SC.tasks.forEach(t=>{const cb=$("aC_"+t.id);if(!cb||!cb.checked)return;fbr(t,scEd).forEach(b=>{const el=$("aN_"+t.id+"_"+b.id),n=Math.floor(+(el&&el.value)||0);if(n>0)items[K(t.id,b.id)]=n})});
 if(!total&&!Object.keys(items).length)return errS("Nhập 총 hoặc số lượng của ít nhất một Task");
 const o={batchId:ensureBatch(d).id,type:"add",total,items};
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
function updH(){const d=U.uD||"",B=baseB(),bt=d&&SC.batches.find(b=>b.date===d&&B[b.id]);
 let h=`<h3>${scEd?"Sửa UPDATE":"UPDATE · Cập nhật trạng thái"}</h3><div class="add"><label>입고 날짜 <input type="date" id="uD" onchange="an=null;scRe(1)" ${scEd?"disabled":""}></label></div>`;
 if(d&&!bt)h+=`<div class="err">Không có đợt nhận ngày ${fmt(d)}. Hãy dùng + ADD trước.</div>`;
 let M="";if(bt){M=U.uM||"";h+=`<div class="add"><label>Tác vụ <select id="uM" onchange="an=null;scRe(1)" ${scEd?"disabled":""}><option value="">— chọn —</option><option value="chg">변경</option><option value="rechg">재변경</option></select></label></div>`;
  if(M==="chg")h+=chgH(B,bt);else if(M==="rechg")h+=rechgH(B,bt)}
 return h+`<div class="err" id="scErr"></div><div class="acts"><button class="btn" onclick="scUpSave()" ${M?"":"disabled"}>Lưu</button><button class="ghost" onclick="scClose()">Hủy</button></div>`}
function scRe(g){if(g)grab();$("scmb").innerHTML=updH();restore();scSum();scOpen()}
function scSum(){const q=$("uQ"),o=$("uQs");if(!q||!o)return;let s=0;document.querySelectorAll('#scmb [id^="uB_"]').forEach(e=>s+=Math.floor(+e.value||0));const t=Math.floor(+q.value||0);o.textContent="Phân chia: "+s+" / "+t;o.className=s===t?"ok":"red"}
function scAn(text,B){const bt=SC.batches.find(b=>b.date===U.uD&&B[b.id]);return[...new Set(parseRaw(text))].map(code=>({code,f:Object.keys(B[bt.id].items).filter(k=>B[bt.id].items[k].sh[code]).map(k=>({tid:k.split("|")[0],bid:k.split("|")[1],st:B[bt.id].items[k].sh[code].st}))}))}
function scCheck(){grab();if(!(U.uK||"").trim())return errS("Nhập ít nhất một Shot Code");an=scAn(U.uK,baseB());for(const k in U)if(/^r[MA]_/.test(k))delete U[k];an.forEach((a,i)=>{if(a.f.length===1)U["rM_"+i+"_0"]=true});scRe()}
function scUpd(ev){scEd=ev||null;U={};an=null;
 if(ev){U.uD=bDate(ev.batchId);U.uL=ev.link||"";U.uO=ev.omit||"";U.uN=ev.note||"";
  if(ev.type==="chg"){U.uM="chg";U.uS=ev.status;U.uT=ev.tid;let q=0;for(const b in ev.parts){U["uB_"+b]=ev.parts[b].n||"";U["uC_"+b]=ev.parts[b].codes.join("\n");q+=ev.parts[b].n||0}U.uQ=q||""}
  else{U.uM="rechg";U.uS=ev.to;U.uK=ev.moves.map(m=>m.code).join("\n");an=scAn(U.uK,baseB());an.forEach((a,i)=>a.f.forEach((f,j)=>{U["rM_"+i+"_"+j]=ev.moves.some(m=>m.code===a.code&&m.tid===f.tid&&m.bid===f.bid)}))}}
 scRe()}
function scUpSave(){grab();const B=baseB(),bt=SC.batches.find(b=>b.date===U.uD&&B[b.id]);if(!bt)return errS("Chưa chọn đợt nhận");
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
 h+=`<div class="add"><input id="nt" placeholder="Tên Task mới"><button class="btn" onclick="scAddT()">Thêm Task</button></div><h4>Quý</h4><p class="sub" style="margin:0 0 8px">Tự đặt khoảng ngày của từng quý. Đợt nhận ngoài mọi quý sẽ không được cộng vào quý nào.</p>`;
 SC.quarters.forEach(q=>{h+=`<div class="add"><input value="${esc(q.name)}" onchange="scQ('${q.id}','name',this.value)" style="width:90px"><input type="date" value="${q.start}" onchange="scQ('${q.id}','start',this.value)"><input type="date" value="${q.end}" onchange="scQ('${q.id}','end',this.value)"><button class="ghost" onclick="scQDel('${q.id}')">Xóa</button></div>`});
 h+=`<div class="add"><input id="qn" placeholder="Tên quý, ví dụ Q1" style="width:110px"><input type="date" id="qs"><input type="date" id="qe"><button class="btn" onclick="scQAdd()">Thêm quý</button></div><p class="sub" style="margin:14px 0 0">Sao lưu / khôi phục: dùng nút ⚙ ở đầu trang (đã gồm cả dữ liệu Shot Counting).</p><div class="acts" style="margin-top:14px"><button class="btn" onclick="scClose()">Xong</button></div>`;
 scOpen(h)}
const scAfter=()=>{save();scCfg();renderSC()};
function scRn(tid,bid,v){v=v.trim();if(!v)return scCfg();const t=scT(tid);if(bid)t.br.find(b=>b.id===bid).name=v.toLowerCase();else t.name=v.toUpperCase();scAfter()}
function scMv(tid,d,bid){const a=bid?scT(tid).br:SC.tasks,i=a.findIndex(x=>x.id===(bid||tid)),j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];scAfter()}
function scDelT(tid){const t=scT(tid);if(t.hide){t.hide=false}else if(scUsed(tid)){if(!confirm("Task "+t.name+" đã có dữ liệu. Chỉ ẩn khỏi form Add/Update, dữ liệu và lịch sử được giữ nguyên. Tiếp tục?"))return;t.hide=true}else SC.tasks=SC.tasks.filter(x=>x.id!==tid);scAfter()}
function scDelB(tid,bid){const t=scT(tid),b=t.br.find(x=>x.id===bid);if(b.hide){b.hide=false}else if(scUsed(tid,bid)){if(!confirm("Nhánh "+b.name+" đã có dữ liệu. Chỉ ẩn khỏi form, dữ liệu và lịch sử được giữ nguyên. Tiếp tục?"))return;b.hide=true}else t.br=t.br.filter(x=>x.id!==bid);scAfter()}
function scAddT(){const v=$("nt").value.trim().toUpperCase();if(!v)return;SC.tasks.push({id:"t_"+uid(),name:v,br:[]});scAfter()}
function scAddB(tid){const v=$("nb_"+tid).value.trim().toLowerCase();if(!v)return;scT(tid).br.push({id:"b_"+uid(),name:v});scAfter()}
function scQ(id,k,v){SC.quarters.find(q=>q.id===id)[k]=v;scAfter()}
function scQDel(id){SC.quarters=SC.quarters.filter(q=>q.id!==id);scAfter()}
function scQAdd(){const n=$("qn").value.trim(),s=$("qs").value,e=$("qe").value;if(!n||!s||!e||e<s)return alert("Nhập tên quý, ngày bắt đầu và ngày kết thúc (kết thúc không trước bắt đầu).");SC.quarters.push({id:"q_"+uid(),name:n,start:s,end:e});scAfter()}
Object.assign(window,{scAdd,scUpd,scCfg,scClose,scView,scEdit,scDel,scAddSave,scUpSave,scRe,scSum,scCheck,aSum,scRn,scMv,scDelT,scDelB,scAddT,scAddB,scQ,scQDel,scQAdd,renderSC});

const SC_MODAL='<div class="bg" id="scm" hidden onclick="if(event.target===this)scClose()"><div class="scs" id="scmb" role="dialog" aria-label="Shot Counting"></div></div>';
App.register({
  id:"counting",
  title:"Shot Counting",
  mount(panel){            /* core gọi 1 lần: tạo khung giao diện của module */
    panel.innerHTML='<div id="sc"></div>';
    document.body.insertAdjacentHTML("beforeend",SC_MODAL);
    renderSC();
  },
  render(){renderSC()}     /* core gọi lại khi cần vẽ lại (ví dụ sau khi nhập dữ liệu) */
});
