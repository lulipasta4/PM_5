const KEY="film-multi-v1";
const PALETTE=["#5E8A5A","#C5953E","#8D5C2F","#7E7639","#5B7C8D","#8A5A7A","#6F8F72","#B07A3A","#5E3721","#7A8794"];
const NI=30,pad=n=>String(n).padStart(2,"0"),ICONS=Array.from({length:NI},(_,i)=>pad(i+1));
const STAGES=["Dựng","Chỉnh màu","Âm thanh","Đồ họa / VFX","Sửa theo góp ý","Xuất và giao"];
const KO=["jong","mix","gmix","dir","ott","nap","check"];
const MS={jong:"종편",mix:"믹싱",gmix:"가믹싱",dir:"감독 컨펌",ott:"OTT 컨펌",nap:"납품 (마감일)",check:"체크"},TL={jong:"종",mix:"믹",gmix:"가",dir:"감",ott:"OTT",nap:"납",check:"체"};
const PAL=["#4C7254","#E79897","#A76E7D","#768E78","#7DA8BF","#AB8424","#2A7387","#6E5982","#632223","#211D2B","#B7D4E6","#1A2F61"];
const WALL={1:["01-1.jpg","01-2.jpg"],2:["02-1.gif","02-2.jpg"],3:["03-1.gif","03-2.jpg"],4:["04-1.jpg","04-2.jpg"],5:["05-1.gif","05-2.jpg"],6:["06-1.jpg","06-2.jpg"],7:["07-1.jpg","07-2.jpg"],8:["08-1.jpg","08-2.jpg"],9:["09-1.gif","09-2.jpg"],10:["10-1.jpg","10-2.jpg"],11:["11-1.jpg","11-2.jpg","11-3.jpg"],12:["12-1.jpg","12-2.jpg"]};
const VW=["Chủ nhật","Thứ hai","Thứ ba","Thứ tư","Thứ năm","Thứ sáu","Thứ bảy"],VS=["T2","T3","T4","T5","T6","T7","CN"];
let S={projects:[{id:"p0",name:"Dự án 1"},{id:"p1",name:"Dự án 2"},{id:"p2",name:"Dự án 3"}],tasks:[],hide:[]};
try{const r=localStorage.getItem(KEY);
 if(r)S=Object.assign(S,JSON.parse(r));
 else{const o=localStorage.getItem("film-project-v1");if(o){const j=JSON.parse(o);
  S.tasks=(j.tasks||[]).map(t=>({id:t.id,pid:"p0",t:t.t,stage:t.phase,due:t.due||"",note:t.note||"",st:t.st}));
  if(j.title&&j.title!=="Tên phim của bạn")S.projects[0].name=j.title}}}catch(e){}
S.cfg=Object.assign({scheme:"auto",follow:"view"},S.cfg||{});
let mig=false;
S.projects.forEach(p=>{p.ms=(p.ms||[]).map(m=>({id:m.id,k:m.k==="shot"?"nap":m.k,d:m.d||"",t:m.t!==undefined?m.t:(m.n||""),n:m.t!==undefined?(m.n||""):"",st:m.st==="done"?"done":"doing",rec:m.rec||"",kr:m.kr||"",sub:m.sub||"extra",fb:m.fb||"",rm:m.rm||"",rmt:m.rmt||"",rmf:!!m.rmf}))});
(S.tasks||[]).forEach(t=>{const p=S.projects.find(x=>x.id===t.pid);if(p){p.ms.push({id:t.id,k:"check",d:t.due||"",t:t.t||"",n:t.note||"",st:t.st==="done"?"done":"doing",rec:"",kr:""});mig=true}});S.tasks=[];
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
if(mig)save();
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
/* văn bản định dạng: chỉ giữ b, i, u, màu chữ, xuống dòng */
function cleanNode(n){let o="";n.childNodes.forEach(c=>{
 if(c.nodeType===3){o+=esc(c.nodeValue);return}if(c.nodeType!==1)return;
 const t=c.tagName;if(t==="BR"){o+="<br>";return}
 let x=cleanNode(c);if(t==="DIV"||t==="P"){o+=(o&&!o.endsWith("<br>")?"<br>":"")+x;return}
 const st=c.style||{},b=t==="B"||t==="STRONG"||st.fontWeight==="bold"||+st.fontWeight>=600,i=t==="I"||t==="EM"||st.fontStyle==="italic",
  u=t==="U"||String(st.textDecorationLine||st.textDecoration||"").includes("underline"),k=st.color||(t==="FONT"&&c.getAttribute("color"))||"";
 if(/^(#[0-9a-f]{3,8}|rgba?\([\d\s,.]+\))$/i.test(k))x=`<span style="color:${k}">${x}</span>`;
 if(u)x=`<u>${x}</u>`;if(i)x=`<i>${x}</i>`;if(b)x=`<b>${x}</b>`;o+=x});return o}
const cleanHtml=h=>cleanNode(new DOMParser().parseFromString(h,"text/html").body).replace(/(<br>)+$/,"");
const getRich=id=>cleanNode($(id)).replace(/(<br>)+$/,"").replace(/^(<br>)+/,"");
if(S.fmt!==2){const toH=x=>esc(x||"").replace(/\n/g,"<br>");S.projects.forEach(p=>(p.ms||[]).forEach(m=>{m.t=toH(m.t);m.n=toH(m.n)}));S.fmt=2;save()}
const col=pid=>{const i=S.projects.findIndex(p=>p.id===pid),p=S.projects[i]||{};return p.color||PALETTE[(p.ci??i)%PALETTE.length]};
const ico=p=>{if(p.icon)return p.icon;const i=Math.max(0,S.projects.findIndex(x=>x.id===p.id));return pad((i*7)%NI+1)};
const isImg=v=>/^\d\d$/.test(v);
const icoH=v=>isImg(v)?`<img src="icons/${v}.jpg" alt="">`:v;
const dotH=(p,big)=>{const v=ico(p);return `<span class="dot${big?" big":""}${isImg(v)?" im":""}" style="--c:${col(p.id)}">${icoH(v)}</span>`};
const pname=p=>p.name.trim()||"Chưa đặt tên";
const fmt=i=>i?i.split("-").reverse().map((x,k)=>k===2?x.slice(2):x).join("/"):"";
const ymd=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const addDays=(i,n)=>{const d=new Date(i+"T00:00");d.setDate(d.getDate()+n);return ymd(d)};
const fmtW=i=>VW[new Date(i+"T00:00").getDay()]+", "+fmt(i);
const act=()=>S.projects.filter(p=>p.st!=="done");
const shown=p=>p.st!=="done"&&!S.hide.includes(p.id);
const dn=i=>i.st==="done";
let cur=new Date();cur.setDate(1);let sel=ymd(new Date()),addOpen=false,curP=null,armed=null,shP=null,shArmed=false;

function showTab(t){document.querySelectorAll("nav button").forEach(x=>x.setAttribute("aria-selected",x.dataset.t===t));
 document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("on",p.id===t))}
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>showTab(b.dataset.t));

/* mục */
const LAB={jong:"종편",mix:"믹싱",gmix:"가믹싱",dir:"감독 컨펌",ott:"OTT 컨펌",check:"체크",nap:"납품"},SUBL={extra:"추가 컷",fb:"피드백 컷"};
let editId=null;
function itemsOf(p){return(p.ms||[]).map(m=>({id:m.id,k:m.k,d:m.d,t:m.t||"",note:m.n||"",st:m.st,rec:m.rec,kr:m.kr,sub:m.sub||"extra",fb:m.fb||"",rm:m.rm||"",rmt:m.rmt||"",rmf:m.rmf,red:m.k==="nap"&&!!m.kr&&m.kr===m.d&&m.st!=="done"}))}
const byDone=(a,b)=>dn(a)-dn(b);
const findM=(pid,id)=>S.projects.find(p=>p.id===pid).ms.find(x=>x.id===id);
const lr=(l,v,c)=>`<div class="lb${c==="ty"?" ty":""}${c==="dim"?" dim":""}">${l}</div><div class="vl${c==="ty"?" tt":""}${c==="dim"?" dim":""}">${v}</div>`;
function row(it,pid){
 if(editId===it.id)return editHTML(it,pid);
 const d=dn(it),nap=it.k==="nap",hasR=it.rm&&it.rmt;
 return `<div class="tk${d?" fin":""}${it.red?" red":""}" style="--c:${col(pid)}"><div class="tg">
 <button class="stb c1${d?" on":""}" aria-label="${d?"Done. Bấm để chuyển về Doing":"Doing. Bấm để chuyển sang Done"}" onclick="tog('${pid}','${it.id}')">${d?"✓":""}</button>
 <div class="lb ty c2">${LAB[it.k]}</div><div class="vl tt c3">${it.t||"—"}</div>
 ${nap?`<div class="sb c2">(${SUBL[it.sub]})</div>`:""}
 <div class="lb c2">날짜</div><div class="vl c3">${fmt(it.d)||"—"}${it.red?' <span class="tag red">일정 동일</span>':""}</div></div>`+
 (nap?`<hr class="dv"><div class="dg">${it.sub==="fb"?lr("FB date",fmt(it.fb)||"—","dim"):lr("입고 날짜",fmt(it.rec)||"—","dim")}${lr("한국 일정",fmt(it.kr)||"—","dim")}</div>`:"")+
 (it.note?`<div class="nb"><div class="nl">Note</div><div class="nt">${it.note}</div><button class="more" hidden onclick="moreNote(this)">Xem thêm</button></div>`:"")+
 `<div class="tact">${hasR?`<span class="rmc">🔔 ${fmt(it.rm)} ${it.rmt}<button class="ghost" aria-label="Thêm vào lịch điện thoại" onclick="icsOne('${pid}','${it.id}')">📅 Lịch</button></span>`:""}<button class="ghost" onclick="edit('${it.id}')">Sửa</button><button class="ghost" onclick="del('${pid}','${it.id}')">Xóa</button></div></div>`}
function moreNote(b){const n=b.parentNode;n.classList.toggle("open");b.textContent=n.classList.contains("open")?"Thu gọn":"Xem thêm"}
function fitNotes(){document.querySelectorAll(".nb").forEach(n=>{const t=n.querySelector(".nt"),b=n.querySelector(".more");b.hidden=!(n.classList.contains("open")||t.scrollHeight>t.clientHeight+2)})}
addEventListener("load",fitNotes);addEventListener("resize",fitNotes);

/* nhắc giờ */
const rmH=(px,it)=>`<div class="rw rm"><span class="ri">🔔 Nhắc</span>${dp(px+"M",it.rm)}<input type="time" id="${px}MT" value="${it.rmt||""}" aria-label="Giờ nhắc"><button type="button" class="ghost x" aria-label="Bỏ nhắc" onclick="dpPut('${px}M','');$('${px}MT').value=''">✕</button></div>`;
function rmRead(px,d){const t=$(px+"MT").value;let r=gv(px+"M");if(!t)r="";else if(!r)r=d;if(t&&"Notification"in window&&Notification.permission==="default")Notification.requestPermission();return{rm:r,rmt:t}}
const plain=h=>new DOMParser().parseFromString(h||"","text/html").body.textContent.trim();
function notify(x){if(!("Notification"in window)||Notification.permission!=="granted")return;const o={body:plain(x.m.t)||LAB[x.m.k],tag:x.m.id,icon:"/icon-192.png"},ti="🔔 "+LAB[x.m.k]+" · "+pname(x.p);
 if(navigator.serviceWorker)navigator.serviceWorker.ready.then(r=>r.showNotification(ti,o)).catch(()=>new Notification(ti,o));else new Notification(ti,o)}
let dueL=[];
function checkRem(){const now=Date.now(),n=[];S.projects.forEach(p=>(p.ms||[]).forEach(m=>{if(!m.rm||!m.rmt||m.rmf||m.st==="done")return;if(new Date(m.rm+"T"+m.rmt).getTime()<=now){m.rmf=true;n.push({p,m})}}));
 if(n.length){save();n.forEach(notify);dueL=dueL.concat(n);renderDue();render()}}
function renderDue(){const b=$("dueBar");b.hidden=!dueL.length;b.innerHTML=dueL.map(x=>`<div><span>🔔 <b>${esc(pname(x.p))}</b> · ${LAB[x.m.k]}: ${esc(plain(x.m.t))}</span></div>`).join("")+(dueL.length?`<div><span></span><button onclick="dueL=[];renderDue()">Đã xem</button></div>`:"")}
setInterval(checkRem,20000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkRem()});
function icsOne(pid,id){const p=S.projects.find(x=>x.id===pid),m=findM(pid,id),z=x=>x.replace(/\\/g,"\\\\").replace(/([,;])/g,"\\$1").replace(/\n/g," "),
 st=m.rm.replace(/-/g,"")+"T"+m.rmt.replace(":","")+"00",e=new Date(m.rm+"T"+m.rmt+":00");e.setMinutes(e.getMinutes()+15);
 const en=ymd(e).replace(/-/g,"")+"T"+pad(e.getHours())+pad(e.getMinutes())+"00",ti=z(LAB[m.k]+" · "+pname(p)+(plain(m.t)?" · "+plain(m.t):""));
 const c=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//LichHauKy//VI","BEGIN:VEVENT","UID:"+m.id+"@lichhauky","DTSTAMP:"+new Date().toISOString().replace(/[-:]|\.\d+/g,""),"DTSTART:"+st,"DTEND:"+en,"SUMMARY:"+ti,"DESCRIPTION:"+z(plain(m.n)),"BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+ti,"TRIGGER:PT0M","END:VALARM","END:VEVENT","END:VCALENDAR"].join("\r\n"),
 a=document.createElement("a");a.href=URL.createObjectURL(new Blob([c],{type:"text/calendar"}));a.download="nhac-"+m.rm+".ics";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}

/* chọn ngày dd/mm/yy tiếng Việt */
const gv=id=>$(id).dataset.v||"";
const dp=(id,v,after,px)=>`<button type="button" class="dp${v?"":" ph"}" id="${id}" data-v="${v||""}" data-after="${after||""}" data-px="${px||""}" onclick="dpOpen('${id}')">${v?fmt(v):"dd/mm/yy"}</button>`;
let dpId=null,dpM=null;
function dpPut(id,v){const b=$(id);if(!b)return;b.dataset.v=v||"";b.textContent=v?fmt(v):"dd/mm/yy";b.classList.toggle("ph",!v)}
function dpOpen(id){dpId=id;const v=gv(id),d=v?new Date(v+"T00:00"):new Date();dpM=new Date(d.getFullYear(),d.getMonth(),1);$("dpBg").hidden=false;dpRender()}
function dpClose(){$("dpBg").hidden=true;dpId=null}
function dpNav(n){dpM=new Date(dpM.getFullYear(),dpM.getMonth()+n,1);dpRender()}
function dpPick(v){const b=$(dpId),a=b.dataset.after,px=b.dataset.px;dpPut(dpId,v);dpClose();if(a&&window[a])window[a](px)}
function dpRender(){const y=dpM.getFullYear(),m=dpM.getMonth(),off=(new Date(y,m,1).getDay()+6)%7,n=new Date(y,m+1,0).getDate(),v=gv(dpId),t=ymd(new Date());
 let h=VS.map(d=>`<div class="dow">${d}</div>`).join("")+"<span></span>".repeat(off);
 for(let i=1;i<=n;i++){const iso=y+"-"+pad(m+1)+"-"+pad(i);h+=`<button type="button" class="dpd${iso===v?" on":""}${iso===t?" td":""}" onclick="dpPick('${iso}')">${i}</button>`}
 $("dpT").textContent="Tháng "+(m+1)+" năm "+y;$("dpG").innerHTML=h}

/* ô nhập có định dạng: in đậm, nghiêng, gạch chân, đổi màu */
const RC=["#D64545","#E08A1E","#2E9E5B","#2F7BD9","#9B59B6","#8A6D3B"],NP='tabindex="-1" onmousedown="event.preventDefault()"';
const rt=(id,h,ph)=>`<div class="rt"><div class="rtb"><button type="button" ${NP} onclick="fmtC('bold')" aria-label="In đậm"><b>B</b></button><button type="button" ${NP} onclick="fmtC('italic')" aria-label="In nghiêng"><i>I</i></button><button type="button" ${NP} onclick="fmtC('underline')" aria-label="Gạch chân"><u>U</u></button>`+
 RC.map(c=>`<button type="button" class="cs" ${NP} style="background:${c}" onclick="fmtC('foreColor','${c}')" aria-label="Màu chữ ${c}"></button>`).join("")+
 `<button type="button" ${NP} onclick="fmtC('removeFormat')" aria-label="Xóa định dạng">Tx</button></div><div class="rte" id="${id}" contenteditable="true" data-ph="${ph}">${h}</div></div>`;
function fmtC(c,v){document.execCommand("styleWithCSS",false,true);document.execCommand(c,false,v||null)}
document.addEventListener("paste",e=>{if(e.target.closest&&e.target.closest(".rte")){e.preventDefault();document.execCommand("insertText",false,(e.clipboardData||window.clipboardData).getData("text/plain"))}});
document.addEventListener("input",e=>{const t=e.target;if(t.classList&&t.classList.contains("rte")&&(t.innerHTML==="<br>"))t.innerHTML=""});

/* các trường riêng của 납품 */
const kOpts=k=>KO.map(x=>`<option value="${x}"${k===x?" selected":""}>${LAB[x]}</option>`).join("");
const nxH=(px,it)=>`<div class="rw nx" id="${px}X" ${it.k==="nap"?"":"hidden"}><label class="fl">Loại<select id="${px}U" onchange="fk('${px}')"><option value="extra"${it.sub==="fb"?"":" selected"}>추가 컷</option><option value="fb"${it.sub==="fb"?" selected":""}>피드백 컷</option></select></label>
 <label class="fl" id="${px}Lr" ${it.sub==="fb"?"hidden":""}>입고 날짜${dp(px+"R",it.rec)}</label><label class="fl" id="${px}Lf" ${it.sub==="fb"?"":"hidden"}>FB date${dp(px+"F",it.fb)}</label><label class="fl">한국 일정${dp(px+"H",it.kr)}</label></div>`;
function editHTML(it,pid){
 return `<div class="tk edit" style="--c:${col(pid)}"><div class="add"><div class="rw hd3"><select id="eK" aria-label="Loại" onchange="fk('e')">${kOpts(it.k)}</select>${dp("eD",it.d,"fd","e")}
 <select id="eS" aria-label="Trạng thái"><option value="doing"${it.st!=="done"?" selected":""}>Doing</option><option value="done"${it.st==="done"?" selected":""}>Done</option></select></div>
 ${rt("eT",it.t,"Nội dung")}${nxH("e",it)}${rmH("e",it)}${rt("eN",it.note,"Note")}
 <div class="rw bt"><button class="ghost" onclick="edit(null)">Hủy</button><button class="btn" onclick="saveEdit('${pid}','${it.id}')">Lưu</button></div></div></div>`}
function edit(id){editId=id;render()}
function saveEdit(pid,id){const d=gv("eD");if(!d){$("eD").focus();return}const m=findM(pid,id);
 Object.assign(m,{k:$("eK").value,d,st:$("eS").value,t:getRich("eT"),n:getRich("eN"),sub:$("eU").value,rec:gv("eR"),fb:gv("eF"),kr:gv("eH")});const R=rmRead("e",d);m.rmf=(m.rm===R.rm&&m.rmt===R.rmt)?m.rmf:false;m.rm=R.rm;m.rmt=R.rmt;editId=null;save();render()}
function tog(pid,id){const m=findM(pid,id);m.st=m.st==="done"?"doing":"done";save();render()}
function del(pid,id){const q=S.projects.find(x=>x.id===pid);q.ms=q.ms.filter(x=>x.id!==id);if(editId===id)editId=null;save();render()}

/* form thêm dùng chung */
function formHTML(px,wp,wd){
 return `<div class="add"><div class="rw hd3"><select id="${px}K" aria-label="Loại" onchange="fk('${px}')">${kOpts("jong")}</select>`+
 (wp?`<select id="${px}P" aria-label="Dự án">${act().map(p=>`<option value="${p.id}">${esc(pname(p))}</option>`).join("")}</select>`:"")+
 (wd?dp(px+"D","","fd",px):"")+`</div>`+rt(px+"T","","Nội dung")+nxH(px,{k:"jong",sub:"extra"})+rmH(px,{})+rt(px+"N","","Note")+
 `<div class="rw bt"><button class="btn" onclick="sub('${px}')">Thêm</button></div></div>`}
function fk(px){const nap=$(px+"K").value==="nap",fb=$(px+"U").value==="fb";$(px+"X").hidden=!nap;$(px+"Lr").hidden=fb;$(px+"Lf").hidden=!fb;fd(px)}
function fd(px){if($(px+"K").value!=="nap")return;const d=px==="q"?sel:gv(px+"D");if(d&&!gv(px+"H"))dpPut(px+"H",addDays(d,2))}
function sub(px){const k=$(px+"K").value,pid=px==="q"?$("qP").value:curP,d=px==="q"?sel:gv(px+"D"),nap=k==="nap";
 if(!pid)return;if(!d){$(px+"D").focus();return}
 S.projects.find(x=>x.id===pid).ms.push({id:uid(),k,d,t:getRich(px+"T"),n:getRich(px+"N"),st:"doing",sub:$(px+"U").value,rec:nap?gv(px+"R"):"",fb:nap?gv(px+"F"):"",kr:nap?gv(px+"H"):"",...rmRead(px,d),rmf:false});
 addOpen=false;save();render()}

/* dự án */
function setP(id,k,v){S.projects.find(p=>p.id===id)[k]=v;save();render()}
function togP(id){S.hide=S.hide.includes(id)?S.hide.filter(x=>x!==id):[...S.hide,id];save();renderPJ();renderCal()}
function openP(id){curP=id;renderCols();scrollTo(0,0)}
function openProject(id){curP=id;showTab("tasks");renderCols();scrollTo(0,0)}
function goCal(iso){const d=new Date(iso+"T00:00");cur=new Date(d.getFullYear(),d.getMonth(),1);sel=iso;addOpen=false;showTab("calp");renderCal();$("detail").scrollIntoView({behavior:"smooth"})}
function addProject(){const used=act().map(p=>col(p.id));
 S.projects.push({id:uid(),name:"Dự án mới",st:"active",color:PALETTE.find(c=>!used.includes(c))||PALETTE[S.projects.length%PALETTE.length],icon:pad(Math.floor(Math.random()*NI)+1),ms:[]});save();render()}
function delProj(id){if(armed!==id){armed=id;renderArch();return}
 S.tasks=S.tasks.filter(t=>t.pid!==id);S.projects=S.projects.filter(p=>p.id!==id);armed=null;save();render()}

/* sheet sửa dự án (bấm giữ) */
function openSheet(id){shP=id;shArmed=false;$("sheet").hidden=false;fillSheet();$("shName").value=S.projects.find(p=>p.id===id).name}
function fillSheet(){const p=S.projects.find(x=>x.id===shP);if(!p)return;
 $("shCol").innerHTML=PALETTE.map(c=>`<button class="sw" style="background:${c}" aria-label="Chọn màu ${c}" aria-pressed="${col(p.id)===c}" onclick="shSet('color','${c}')"></button>`).join("");
 $("shIco").innerHTML=ICONS.map(e=>`<button class="sw ic" aria-label="Chọn biểu tượng ${e}" aria-pressed="${ico(p)===e}" onclick="shSet('icon','${e}')">${icoH(e)}</button>`).join("");
 $("shDel").textContent=shArmed?"Bấm lần nữa để xóa hẳn":"Xóa dự án"}
function shSet(k,v){const p=S.projects.find(x=>x.id===shP);p[k]=v;save();fillSheet();renderPJ();renderCal()}
function shRename(v){const p=S.projects.find(x=>x.id===shP);if(!p)return;p.name=v;save();renderPJ();renderCal();renderCols()}
function closeSheet(){$("sheet").hidden=true;shP=null;render()}
function shArchive(){const p=S.projects.find(x=>x.id===shP);if(p)p.st="done";save();closeSheet()}
function shDelete(){if(!shArmed){shArmed=true;fillSheet();return}
 S.tasks=S.tasks.filter(t=>t.pid!==shP);S.projects=S.projects.filter(p=>p.id!==shP);save();closeSheet()}
addEventListener("keydown",e=>{if(e.key!=="Escape")return;if(!$("dpBg").hidden)dpClose();else if(!$("setBg").hidden)$("setBg").hidden=true;else if(!$("sheet").hidden)closeSheet()});
let lpT=null,lpF=false,lpX=0,lpY=0;
document.addEventListener("pointerdown",e=>{const el=e.target.closest("[data-lp]");if(!el)return;lpF=false;lpX=e.clientX;lpY=e.clientY;clearTimeout(lpT);
 lpT=setTimeout(()=>{lpF=true;if(navigator.vibrate)navigator.vibrate(15);openSheet(el.dataset.lp)},550)});
document.addEventListener("pointermove",e=>{if(Math.abs(e.clientX-lpX)+Math.abs(e.clientY-lpY)>10)clearTimeout(lpT)});
["pointerup","pointercancel"].forEach(t=>document.addEventListener(t,()=>{clearTimeout(lpT);setTimeout(()=>{lpF=false},400)}));
document.addEventListener("scroll",()=>clearTimeout(lpT),true);
document.addEventListener("click",e=>{if(lpF){e.stopPropagation();e.preventDefault();lpF=false}},true);
document.addEventListener("contextmenu",e=>{if(e.target.closest("[data-lp]"))e.preventDefault()});

function renderPJ(){
 $("pjs").innerHTML=act().map(p=>{const its=itemsOf(p),d=its.filter(dn).length,red=its.some(i=>i.red),
  up=its.filter(i=>i.k!=="check"&&!dn(i)&&i.d>=ymd(new Date())).sort((a,b)=>a.d.localeCompare(b.d))[0];
  return `<button class="pj" data-lp="${p.id}" style="--c:${col(p.id)}" aria-pressed="${shown(p)}" onclick="togP('${p.id}')"><div class="ph">${dotH(p)}<b>${esc(pname(p))}</b></div><div class="bar"><i style="width:${its.length?d/its.length*100:0}%"></i></div><small>${d}/${its.length} mục xong</small><small>${up?MS[up.k]+" tiếp theo: "+fmt(up.d):"Chưa có lịch sắp tới"}</small>${red?'<small style="color:var(--red);font-weight:700">일정 동일</small>':""}</button>`}).join("")}

function renderCols(){
 if(curP&&!act().some(p=>p.id===curP))curP=null;
 $("cols").hidden=!!curP;$("addp").hidden=!!curP;$("proj").hidden=!curP;
 if(curP){renderProj();return}
 $("cols").innerHTML=act().map(p=>{const its=itemsOf(p),w=its.filter(i=>!dn(i)).length,red=its.some(i=>i.red);
  return `<div class="pc" data-lp="${p.id}" style="--c:${col(p.id)}"><div class="ph">${dotH(p,1)}<h3>${esc(pname(p))}</h3><button class="ghost" aria-label="Sửa dự án" onclick="openSheet('${p.id}')">✎</button></div><div class="f"><span class="tag">${w} Doing</span><span class="tag">${its.length-w} Done</span>${red?'<span class="tag red">일정 동일</span>':""}</div><button class="btn" onclick="openProject('${p.id}')">Xem thêm</button></div>`}).join("")||'<div class="empty">Chưa có dự án đang làm.</div>'}

function renderProj(){
 const p=S.projects.find(x=>x.id===curP),its=itemsOf(p),c=col(p.id);
 const jong=its.filter(i=>i.k==="jong").sort((a,b)=>byDone(a,b)||a.d.localeCompare(b.d));
 const rest=its.filter(i=>i.k!=="jong"),days=[...new Set(rest.map(i=>i.d))].sort((a,b)=>(a===""?1:0)-(b===""?1:0)||a.localeCompare(b));
 const cb=d=>d?`<button class="ghost" onclick="goCal('${d}')">Xem trên lịch</button>`:"";
 $("proj").innerHTML=`<button class="ghost" onclick="openP(null)">‹ Danh sách dự án</button>
 <div class="phead" style="--c:${c}">${dotH(p,1)}<input class="nm" value="${esc(p.name)}" aria-label="Tên dự án" oninput="setP2('${p.id}',this.value)"><button class="ghost" onclick="openSheet('${p.id}')">✎ Màu và biểu tượng</button>
 <label>Trạng thái <select aria-label="Trạng thái dự án" onchange="setP('${p.id}','st',this.value)"><option value="active" selected>Đang làm</option><option value="done">Đã xong, chuyển vào lưu trữ</option></select></label></div>
 <div class="detail" style="margin-top:0"><h3>Thêm vào dự án</h3>${formHTML("pg",false,true)}</div>
 <div class="detail"><h3>Lịch 종편</h3>${jong.map(i=>`<div class="dayh">${fmtW(i.d)} ${cb(i.d)}</div>${row(i,p.id,true)}`).join("")||'<div class="empty">Chưa có lịch 종편.</div>'}</div>
 <div class="detail"><h3>Lịch theo ngày (믹싱, 컨펌, 납품, 체크)</h3>${days.map(d=>`<div class="grp"><h4>${d?fmtW(d):"Chưa có ngày"} ${cb(d)}</h4>${rest.filter(i=>i.d===d).sort(byDone).map(i=>row(i,p.id,true)).join("")}</div>`).join("")||'<div class="empty">Chưa có mục nào.</div>'}</div>`;
 fk("pg")}
function setP2(id,v){S.projects.find(p=>p.id===id).name=v;save();renderPJ();renderCal()}

function renderArch(){const L=S.projects.filter(p=>p.st==="done");
 $("arch").innerHTML=L.map(p=>{const its=itemsOf(p);
  return `<div class="pc" style="--c:${col(p.id)}"><div class="ph">${dotH(p,1)}<h3>${esc(pname(p))}</h3></div><div class="f"><span class="tag">${its.filter(dn).length}/${its.length} mục xong</span></div><div class="acts"><button class="ghost ok" onclick="setP('${p.id}','st','active')">Khôi phục</button><button class="ghost" onclick="delProj('${p.id}')">${armed===p.id?"Bấm lần nữa để xóa hẳn":"Xóa"}</button></div></div>`}).join("")||'<div class="empty">Chưa có dự án nào trong lưu trữ.</div>'}

/* lịch tháng */
function dayData(iso){return S.projects.filter(shown).map(p=>({p,its:itemsOf(p).filter(i=>i.d===iso).sort(byDone)})).filter(g=>g.its.length)}
function calGo(n){cur.setMonth(cur.getMonth()+n);renderCal()}
function calToday(){const n=new Date();cur=new Date(n.getFullYear(),n.getMonth(),1);sel=ymd(n);renderCal()}
function calSel(i){sel=i;addOpen=false;renderCal()}
function toggleAdd(){addOpen=!addOpen;renderCal();if(addOpen){const e=$("qT");if(e)e.focus()}}
function cellRow(g){const by={};KO.forEach(k=>by[k]=[]);g.its.forEach(i=>by[i.k].push(i));const c=col(g.p.id);
 const t=k=>{const a=by[k];if(!a.length)return"";return `<i class="t t-${k}${a.some(i=>i.red)?" red":""}${a.every(dn)?" fin":""}" style="--c:${c}">${TL[k]}</i>`};
 return `<div class="pr">${dotH(g.p)}${KO.map(t).join("")}</div>`}
function renderCal(){
 applyTheme();
 const y=cur.getFullYear(),m=cur.getMonth(),today=ymd(new Date()),off=(new Date(y,m,1).getDay()+6)%7;
 $("calTitle").textContent="Tháng "+(m+1)+" năm "+y;
 const start=new Date(y,m,1-off),weeks=Math.ceil((off+new Date(y,m+1,0).getDate())/7);
 let h=["T2","T3","T4","T5","T6","T7","CN"].map(d=>`<div class="dow">${d}</div>`).join("");
 for(let i=0;i<weeks*7;i++){const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i),iso=ymd(d),g=dayData(iso);
  h+=`<button class="day${d.getMonth()!==m?" out":""}${iso===today?" today":""}${iso===sel?" sel":""}" onclick="calSel('${iso}')" aria-label="Ngày ${d.getDate()}/${d.getMonth()+1}"><span class="num">${d.getDate()}</span>${g.map(cellRow).join("")}</button>`}
 $("cal").innerHTML=h;
 const g=dayData(sel);
 $("detail").innerHTML=`<h3>${fmtW(sel)}</h3>`+
 (g.map(x=>`<div class="grp"><h4>${dotH(x.p)}${esc(pname(x.p))}<button class="ghost" onclick="openProject('${x.p.id}')">Mở dự án ›</button></h4>${x.its.map(i=>row(i,x.p.id,false)).join("")}</div>`).join("")||'<div class="empty">Ngày này chưa có công việc nào.</div>')+
 `<div style="margin-top:8px">`+(addOpen?formHTML("q",true,false)+`<button class="ghost" onclick="toggleAdd()">Hủy</button>`:`<button class="btn" onclick="toggleAdd()">+ Thêm task</button>`)+`</div>`;
 if(addOpen)fk("q")}

Object.assign(window,{tog,del,edit,saveEdit,fk,fd,sub,setP,setP2,togP,openP,openProject,goCal,addProject,delProj,openSheet,shSet,shRename,closeSheet,shArchive,shDelete,calGo,calToday,calSel,toggleAdd});
function render(){renderPJ();renderCols();renderCal();renderArch();fitNotes()}
/* giao diện theo tháng */
function hex2hsl(x){const r=parseInt(x.slice(1,3),16)/255,g=parseInt(x.slice(3,5),16)/255,b=parseInt(x.slice(5,7),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;let h=0,s=0;if(d){s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}return[h,s,l]}
function hsl2hex(h,s,l){const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round((l-a*Math.max(-1,Math.min(k-3,9-k,1)))*255).toString(16).padStart(2,"0")};return"#"+f(0)+f(8)+f(4)}
const lum=x=>{const c=[1,3,5].map(i=>{const v=parseInt(x.slice(i,i+2),16)/255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const mq=matchMedia("(prefers-color-scheme: dark)");mq.addEventListener("change",()=>applyTheme());
const isDark=()=>S.cfg.scheme==="dark"||(S.cfg.scheme==="auto"&&mq.matches);
function applyTheme(){const mo=S.cfg.follow==="now"?new Date().getMonth():cur.getMonth(),A=PAL[mo],[h,s,l]=hex2hsl(A),dk=isDark(),st=Math.min(s,.4),H=(sa,li)=>hsl2hex(h,sa,li);let v;
 if(dk){const ac=H(Math.min(Math.max(s,.25),.7),Math.min(Math.max(l,.6),.76));v={bg:H(st*.8,.08),surface:H(st*.8,.125),soft:H(st*.75,.18),line:H(st*.7,.26),ink:H(.25,.94),muted:H(.18,.72),accent:ac,"accent-ink":ac,red:"#E27A66",sh:"0 1px 2px rgba(0,0,0,.35),0 8px 24px rgba(0,0,0,.3)"}}
 else v={bg:H(st,.95),surface:H(st,.985),soft:H(st,.9),line:H(st*.9,.8),ink:H(Math.min(s,.5),.14),muted:H(Math.min(s,.35),.38),accent:A,"accent-ink":H(Math.min(s,.8),Math.min(l,.34)),red:"#B8432F",sh:"0 1px 2px rgba(0,0,0,.07),0 8px 24px rgba(0,0,0,.08)"};
 const L=lum(v.accent);v["on-accent"]=1.05/(L+.05)>=(L+.05)/(lum("#1E1A12")+.05)?"#fff":"#1E1A12";
 const r=document.documentElement;for(const k in v)r.style.setProperty("--"+k,v[k]);r.dataset.theme=dk?"dark":"light";
 const mt=document.querySelector('meta[name=theme-color]');if(mt)mt.content=v.bg}

/* cài đặt, sao lưu */
function openSet(){$("stScheme").value=S.cfg.scheme;$("stFollow").value=S.cfg.follow;$("setBg").hidden=false}
function setCfg(k,v){S.cfg[k]=v;save();renderCal()}
function exportData(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:"application/json"}));a.download="lich-hau-ky-"+ymd(new Date())+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1500)}
function importData(inp){const f=inp.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{try{const j=JSON.parse(r.result);if(!Array.isArray(j.projects))throw 0;
 if(!confirm("Thay toàn bộ dữ liệu hiện tại bằng file sao lưu này?"))return;
 j.projects.forEach(p=>(p.ms||[]).forEach(m=>{m.t=cleanHtml(m.t||"");m.n=cleanHtml(m.n||"")}));
 S=Object.assign({projects:[],hide:[],tasks:[]},j);S.cfg=Object.assign({scheme:"auto",follow:"view"},S.cfg||{});S.fmt=2;save();location.reload()}catch(e){alert("File sao lưu không hợp lệ.")}};r.readAsText(f);inp.value=""}

/* ảnh mở đầu: chia đều số ngày của tháng cho số ảnh (gif giữ nguyên để chuyển động) */
function wallFor(d){const L=WALL[d.getMonth()+1],n=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();return"wallpaper/"+L[Math.min(L.length-1,Math.floor((d.getDate()-1)*L.length/n))]}
let spT=[];
function showSplash(){const sp=$("splash"),q=new URLSearchParams(location.search).get("d"),d=q&&/^\d{4}-\d\d-\d\d$/.test(q)?new Date(q+"T00:00"):new Date(),mi=d.getMonth(),u=wallFor(d),[h,s,l]=hex2hsl(PAL[mi]);
 spT.forEach(clearTimeout);spT=[];sp.hidden=false;sp.classList.remove("out","has");sp.style.backgroundImage="";
 sp.style.setProperty("--sp1",PAL[mi]);sp.style.setProperty("--sp2",hsl2hex(h,s,l*.45));$("spMonth").textContent="Tháng "+(mi+1);
 let done=false,go=false;
 const close=()=>{if(done)return;done=true;spT.forEach(clearTimeout);sp.classList.add("out");setTimeout(()=>{sp.hidden=true},550)};
 const start=gif=>{if(go||done)return;go=true;spT.push(setTimeout(close,gif?5500:2800))};
 sp.onclick=close;
 const im=new Image();im.onload=()=>{if(done)return;sp.style.backgroundImage=`url("${u}")`;sp.classList.add("has");start(/\.gif$/i.test(u))};im.onerror=()=>start(false);im.src=u;
 spT.push(setTimeout(()=>start(false),7000))}
render();
showSplash();checkRem();
if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
