var SITE_BASE=(function(){var b=document.querySelector("base");var p=b?new URL(b.href,location.href).pathname:"/";return p.endsWith("/")?p:p+"/"})(),siteHref=function(p){return SITE_BASE+(String(p||"").replace(/^\/+/, ""))},$=function(s){return document.querySelector(s)},NL=String.fromCharCode(10),PR={},ps=[],fl=[],mode="local",db=null,assets=null,edId=null,edT=0,cat="",q="",un={},loaded=0,wk=[],inb=[],cms=[],wEd=null,wAtt=[],ready=0,CFG={};
function mk(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function okU(u){return /^(https:\/\/|assets\/|uploads\/|blob:)/.test(u||"")}
function sz(n){return n>1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}
function isImg(n){return /\.(png|jpe?g|gif|webp|svg)$/i.test(n)}
function ico(n){var e=(n.split(".").pop()||"").toLowerCase();return isImg(n)?"🖼️":e=="pdf"?"📕":/docx?/.test(e)?"📘":/xlsx?|csv/.test(e)?"📗":/pptx?/.test(e)?"📙":/mp4|webm|mov/.test(e)?"🎬":/mp3|wav|m4a/.test(e)?"🎵":/zip|rar/.test(e)?"🗜️":"📄"}
function dt(t){try{return new Date(t).toLocaleDateString("ar-SA",{day:"numeric",month:"long",year:"numeric"})}catch(e){return""}}
function tg(p){return(p.cat||"").split(/[,،]/).map(function(x){return x.trim()}).filter(Boolean)}
function vis(){return ps.filter(function(p){return!p.draft||mode=="owner"}).sort(function(a,b){return(b.pin|0)-(a.pin|0)||b.t-a.t})}
/* التشفير: PBKDF2 + AES-GCM داخل المتصفح */
async function key(pw,salt){var k=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt:salt,iterations:210000,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
function b64(u){var s="";u=new Uint8Array(u);for(var i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)}
function unb64(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
async function enc(buf,pw){var salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await key(pw,salt),ct=await crypto.subtle.encrypt({name:"AES-GCM",iv:iv},k,buf);return{salt:b64(salt),iv:b64(iv),ct:b64(ct)}}
async function dec(ct,salt,iv,pw){var k=await key(pw,unb64(salt));return crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(iv)},k,unb64(ct))}
function unlock(msg,fn){return new Promise(function(res){var m=$("#pwm"),i=$("#pwi"),e=$("#e"),ok=$("#pwok");$("#pwt").textContent=msg;i.value="";e.textContent="";ok.disabled=false;m.style.display="flex";i.focus();
 function done(v){m.style.display="none";ok.onclick=$("#pwno").onclick=i.onkeydown=null;res(v)}
 $("#pwno").onclick=function(){done(null)};i.onkeydown=function(ev){if(ev.key=="Enter")ok.click()};
 ok.onclick=async function(){ok.disabled=true;e.textContent="⏳ جاري الفتح...";try{done(await fn(i.value))}catch(x){e.textContent="❌ كلمة السر غير صحيحة";ok.disabled=false}}})}
/* عرض النص */
function safeLink(raw){
 raw=String(raw||"").trim();
 if(!raw||/[\u0000-\u001f\\]/.test(raw)||raw.startsWith("//"))return null;
 if(/^https?:\/\//i.test(raw)){try{var u=new URL(raw);return (u.protocol==="https:"||u.protocol==="http:")?u.href:null}catch(e){return null}}
 if(/^[a-z][a-z0-9+.-]*:/i.test(raw)||raw.startsWith("/"))return null;
 try{var u2=new URL(raw,location.href);return u2.origin===location.origin&&u2.pathname.indexOf(SITE_BASE)===0?raw:null}catch(e){return null}
}
function inl(e,t){
 var re=/\[([^\]]+)\]\(([^)\s]+)\)/g,last=0,m;
 function bold(node,s){s.split("**").forEach(function(x,i){if(x)node.appendChild(i%2?mk("b",0,x):document.createTextNode(x))})}
 while((m=re.exec(t))){bold(e,t.slice(last,m.index));var href=safeLink(m[2]);if(href){var a=mk("a");a.href=href;if(/^https?:\/\//i.test(href)){a.target="_blank";a.rel="noopener noreferrer"}bold(a,m[1]);e.appendChild(a)}else bold(e,m[0]);last=re.lastIndex}
 bold(e,t.slice(last));return e
}
function md(t,el){el.innerHTML="";var ul=null;t.split(NL).forEach(function(l){var m;if(m=/^(#{1,2}) (.+)/.exec(l)){ul=null;el.appendChild(inl(mk("h"+(m[1].length+1)),m[2]))}else if(m=/^[-•] (.+)/.exec(l)){if(!ul){ul=mk("ul");el.appendChild(ul)}ul.appendChild(inl(mk("li"),m[1]))}else if(m=/^!\[[^\]]*\]\((\S+)\)$/.exec(l)){ul=null;if(okU(m[1])){var im=mk("img","pi");im.src=m[1];im.alt="";el.appendChild(im)}}else if(m=/^> (.+)/.exec(l)){ul=null;el.appendChild(inl(mk("blockquote"),m[1]))}else if(l.trim()){ul=null;el.appendChild(inl(mk("p"),l))}else ul=null})}
function card(p,big){var a=mk("a","cd"+(big?" big":""));a.href=siteHref("post-"+p.id);if(okU(p.cover)){var im=mk("img");im.src=p.cover;im.alt="";im.loading="lazy";a.appendChild(im)}
 var b=mk("div","bd");if(tg(p).length)b.appendChild(mk("div","ct",tg(p).join(" · ")));b.appendChild(mk("h2",0,(p.pin?"📌 ":"")+(p.draft?"[مسودة] ":"")+(p.locked?"🔒 ":"")+p.title));
 b.appendChild(mk("p",0,p.locked?"محتوى محمي بكلمة سر":(p.body||"").replace(/[#*>]/g,"").slice(0,big?200:120)+((p.body||"").length>(big?200:120)?"…":"")));b.appendChild(mk("div","mut",dt(p.t)+" · "+(p.rt||1)+" د قراءة"));a.appendChild(b);return a}
function blog(){var v=$("#v");v.className="";v.innerHTML="";v.appendChild(mk("h1","ph","المدونة"));var cs=[];vis().forEach(function(p){tg(p).forEach(function(c){if(cs.indexOf(c)<0)cs.push(c)})});
 if(cs.length){var bar=mk("div","cats");[""].concat(cs).forEach(function(c){var b=mk("button","ch"+(c==cat?" on":""),c||"الكل");b.onclick=function(){cat=c;route(1)};bar.appendChild(b)});v.appendChild(bar)}
 var L=vis().filter(function(p){return(!cat||tg(p).indexOf(cat)>=0)&&(!q||(p.title+" "+(p.cat||"")+" "+(p.body||"")).toLowerCase().indexOf(q)>=0)});
 if(!L.length)v.appendChild(mk("p","mut",loaded?"لا توجد كتابات.":"جاري التحميل..."));L.forEach(function(p,i){v.appendChild(card(p,i==0&&!cat&&!q))})}
function pic(){if(okU(PR.photo)){var i=mk("img","pic");i.src=PR.photo;i.alt="";return i}return mk("div","pic",Array.from(PR.title||"؟")[0])}
function landing(){var v=$("#v");v.className="wide";v.innerHTML="";var h=mk("section","hero"),t=mk("div","ht");if(PR.job)t.appendChild(mk("div","ct",PR.job));t.appendChild(mk("h1","hh",PR.tag||("أهلاً، أنا "+(PR.title||"صاحب الموقع"))));
 var ab=(PR.about||"").replace(/[#*>]/g,"").slice(0,220);if(ab)t.appendChild(mk("p",0,ab+((PR.about||"").length>220?"…":"")));
 var a=mk("a","b","تعرّف علي");a.href=siteHref("about");var c=mk("a","b s","تواصل معي");c.href=siteHref("contact");c.style.marginRight="8px";t.append(a,c);var hw=wk.filter(function(x){return x.id==PR.hbtn})[0];if(hw){var hl=mk("a","b s","🧩 "+hw.title);hl.href=siteHref("work-"+hw.id);hl.style.marginRight="8px";t.appendChild(hl)}h.append(t,pic());v.appendChild(h);
 if(vis().length){var s=mk("section","sec");s.appendChild(mk("h2",0,"آخر الكتابات"));var g=mk("div","gr");vis().slice(0,3).forEach(function(p){g.appendChild(card(p))});s.appendChild(g);var m=mk("p");var l=mk("a",0,"كل الكتابات ←");l.href=siteHref("blog");m.appendChild(l);s.appendChild(m);v.appendChild(s)}}
function about(){var v=$("#v");v.className="one";v.innerHTML="";v.appendChild(mk("h1","pt","من أنا"));var h=mk("section","hero");h.style.paddingTop="10px";var t=mk("div","ht"),b=mk("div","art");if(PR.about)md(PR.about,b);else b.appendChild(mk("p","mut","لم تُضف نبذة بعد."));
 t.append(mk("p","mut",[PR.job,PR.city&&"📍 "+PR.city].filter(Boolean).join(" · ")),b);h.append(pic(),t);v.appendChild(h);cvx(v)}
function contact(){var v=$("#v");v.className="one";v.innerHTML="";v.appendChild(mk("h1","pt","تواصل معي"));v.appendChild(mk("p","mut","يسعدني تواصلك، اختر الطريقة المناسبة:"));var n=0;
 function add(i,t,s,u){var a=mk("a","cb");a.href=u;a.target="_blank";a.rel="noopener noreferrer";var d=mk("div");d.append(mk("b",0,t),mk("span","mut",s));a.append(mk("span","i",i),d);v.appendChild(a);n++}
 if(/^[^\s@]+@[^\s@]+$/.test(PR.email||""))add("✉️","البريد الإلكتروني",PR.email,"mailto:"+PR.email);
 if(/^\+?[0-9]{6,15}$/.test(PR.phone||""))add("📞","اتصال",PR.phone,"tel:"+PR.phone);
 if(/^[0-9]{6,15}$/.test(PR.wa||""))add("💬","واتساب","+"+PR.wa,"https://wa.me/"+PR.wa);
 if(/^[A-Za-z0-9_]{1,15}$/.test(PR.x||""))add("𝕏","X","@"+PR.x,"https://x.com/"+PR.x);
 var socials=[["instagram","Instagram","📸",/^https:\/\/(www\.)?instagram\.com\//i],["linkedin","LinkedIn","💼",/^https:\/\/(www\.)?linkedin\.com\//i],["github","GitHub","🐙",/^https:\/\/(www\.)?github\.com\//i],["tiktok","TikTok","🎵",/^https:\/\/(www\.)?tiktok\.com\//i],["youtube","YouTube","▶️",/^https:\/\/(www\.)?youtube\.com\//i],["snapchat","Snapchat","👻",/^https:\/\/(www\.)?snapchat\.com\//i],["telegram","Telegram","✈️",/^https:\/\/(www\.)?t\.me\//i],["discord","Discord","🎮",/^https:\/\/(www\.)?discord\.(gg|com)\//i],["facebook","Facebook","📘",/^https:\/\/(www\.)?facebook\.com\//i],["threads","Threads","🧵",/^https:\/\/(www\.)?threads\.net\//i]];
 socials.forEach(function(s){var u=(PR[s[0]]||"").trim();if(s[3].test(u))add(s[2],s[1],u,u)});
 if(PR.city)v.appendChild(mk("p","mut","📍 "+PR.city));if(!n)v.appendChild(mk("p","mut","لم تُضف وسائل تواصل بعد."));}
function post(p){var v=$("#v");v.className="one";v.innerHTML="";var a=mk("a","bk","→ كل الكتابات");a.href=siteHref("blog");v.appendChild(a);
 if(tg(p).length)v.appendChild(mk("div","ct",tg(p).join(" · ")));v.appendChild(mk("h1","pt",(p.draft?"[مسودة] ":"")+p.title));v.appendChild(mk("div","mut",dt(p.t)+" · "+(p.rt||1)+" د قراءة"+(p.locked?" · 🔒 مشفّرة":"")));
 if(okU(p.cover)){var im=mk("img","cv");im.src=p.cover;im.alt="";v.appendChild(im)}
 var b=mk("div","art");v.appendChild(b);
 if(!p.locked)md(p.body||"",b);else if(un[p.id]!=null)md(un[p.id],b);else{var k=mk("div","lkb");k.appendChild(mk("p",0,"🔒 هذه الكتابة محمية بكلمة سر"));var u=mk("button","b","🔓 أدخل كلمة السر");u.onclick=async function(){var t=await unlock("🔒 كلمة سر «"+p.title+"»",async function(pw){return new TextDecoder().decode(await dec(p.ct,p.salt,p.iv,pw))});if(t!=null){un[p.id]=t;md(t,b)}};k.appendChild(u);b.appendChild(k)}
 var rw=wk.filter(function(x){return x.id==p.rw})[0];if(rw){var bp=mk("p"),bt=mk("a","b","🧩 اطّلع على العمل: "+rw.title);bt.href=siteHref("work-"+rw.id);bp.appendChild(bt);v.appendChild(bp)}}
function works(){var v=$("#v");v.className="wide";v.innerHTML="";v.appendChild(mk("h1","pt","أعمالي"));if(!wk.length)v.appendChild(mk("p","mut",loaded?"لم تُضف أعمال بعد.":"جاري التحميل..."));var g=mk("div","gr");wk.forEach(function(w){var a=mk("div","cd");if(okU(w.img)){var im=mk("img");im.src=w.img;im.alt="";a.appendChild(im)}var b=mk("div","bd");b.append(mk("h2",0,w.title),mk("p",0,w.desc||""));var dd=mk("a","b s","التفاصيل"+((w.att||[]).length?" ("+w.att.length+" ملف)":""));dd.href=siteHref("work-"+w.id);dd.style.marginLeft="6px";b.appendChild(dd);if(/^https?:\/\//.test(w.url||"")){var l=mk("a","b","فتح المشروع ↗");l.href=w.url;l.target="_blank";l.rel="noopener noreferrer";b.appendChild(l)}a.appendChild(b);g.appendChild(a)});v.appendChild(g)}
function work(w){var v=$("#v");v.className="one";v.innerHTML="";var a=mk("a","bk","→ كل الأعمال");a.href=siteHref("works");v.appendChild(a);v.appendChild(mk("h1","pt",w.title));
 if(okU(w.img)){var im=mk("img","cv");im.src=w.img;im.alt="";v.appendChild(im)}
 var b=mk("div","art");md(w.desc||"",b);v.appendChild(b);
 if(/^https?:\/\//.test(w.url||"")){var l=mk("a","b","فتح المشروع ↗");l.href=w.url;l.target="_blank";l.rel="noopener noreferrer";v.appendChild(l)}
 if((w.att||[]).length){var s=mk("section","sec");s.appendChild(mk("h2",0,"الملفات المرفقة"));w.att.forEach(function(f){s.appendChild(frow(f))});v.appendChild(s)}}
function cvx(v){if(okU(PR.cvf)){var a=mk("a","b","📄 حمّل سيرتي الذاتية");a.href=PR.cvf;a.target="_blank";a.rel="noopener";v.appendChild(a)}
 var L=(PR.cv||"").split(NL).map(function(l){return l.split("|")}).filter(function(a){return a[0]&&a[1]});if(!L.length)return;var s=mk("section","sec");s.appendChild(mk("h2",0,"المسيرة"));L.forEach(function(a){var d=mk("div","tl");d.append(mk("b","ct",a[0].trim()),mk("div",0,a[1].trim()));if(a[2])d.appendChild(mk("div","mut",a[2].trim()));s.appendChild(d)});v.appendChild(s)}
function frow(f,adm){var r=mk("div","f");r.append(mk("span",0,f.locked?"🔒":ico(f.name)),mk("span",0,f.name),mk("small",0,sz(f.size)));
 if(adm){var x=mk("button","b s","🗑");x.onclick=function(){cf(x,function(){delFile(f)})};r.appendChild(x)}
 else if(f.locked||f.packed){var b=mk("button","b",f.locked?"🔓 فتح":"⬇ تحميل");b.onclick=function(){openFile(f)};r.appendChild(b)}
 else if(okU(f.url)){var a=mk("a",0,"فتح");a.href=f.url;a.target="_blank";a.rel="noopener";r.appendChild(a)}return r}
function files(){var v=$("#v");v.className="one";v.innerHTML="";v.appendChild(mk("h1","pt","المرفقات"));if(!fl.length)v.appendChild(mk("p","mut",loaded?"لا توجد ملفات بعد.":"جاري التحميل..."));fl.forEach(function(f){v.appendChild(frow(f))})}
async function packed(r){var t=await (await fetch(r.url)).text();return new Blob([unb64(t)],{type:r.mime||"application/octet-stream"})}
async function openFile(r){var bl=r.packed?await packed(r).catch(function(){return null}):await unlock("🔒 كلمة سر الملف «"+r.name+"»",async function(pw){var t=await (await fetch(r.url)).text();return new Blob([await dec(t,r.salt,r.iv,pw)],{type:r.mime||"application/octet-stream"})});if(!bl)return;
 if(isImg(r.name)){var b=$("#rb");b.innerHTML="";var im=mk("img");im.style.maxWidth="100%";im.src=URL.createObjectURL(bl);b.appendChild(im);$("#rd").style.display="flex";return}
 try{var d=await claude.use("downloads");if(!d)throw 0;await d.save({filename:r.name,data:bl})}catch(e){$("#rb").textContent="تعذّر حفظ الملف هنا (قد يكون نوعه غير مدعوم).";$("#rd").style.display="flex"}}

/* قائمة التنقل للجوال */
(function(){
 var hd=document.querySelector(".hd"),toggle=document.querySelector("#menuToggle"),nav=document.querySelector("#mainNav");
 if(!hd||!toggle||!nav)return;
 function closeMenu(){hd.classList.remove("menu-open");toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-label","فتح القائمة")}
 toggle.addEventListener("click",function(){
  var open=!hd.classList.contains("menu-open");
  hd.classList.toggle("menu-open",open);
  toggle.setAttribute("aria-expanded",String(open));
  toggle.setAttribute("aria-label",open?"إغلاق القائمة":"فتح القائمة");
 });
 nav.addEventListener("click",function(ev){if(ev.target.closest("a"))closeMenu()});
 document.addEventListener("keydown",function(ev){if(ev.key==="Escape")closeMenu()});
 document.addEventListener("click",function(ev){if(!hd.contains(ev.target))closeMenu()});
})();

/* Clean path routing */
function currentRoute(){
 var raw=decodeURIComponent(location.pathname),base=SITE_BASE.replace(/\/$/,"");
 if(base&&raw.indexOf(base+"/")===0)raw=raw.slice(base.length);
 else if(base&&raw===base)raw="/";
 var path=raw.replace(/\/$/,"")||"/";
 var legacy=location.hash.slice(1);
 if(legacy==="panel")return "panel";
 if(legacy&&path==="/")return legacy;
 if(path==="/")return "";
 var m=/^\/(post-[\w-]+|work-[\w-]+|about|works|blog|contact|files|panel)$/.exec(path);
 return m?m[1]:"";
}
function route(keep){
 if(keep&&document.activeElement&&/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)&&$("#v").contains(document.activeElement))return;
 var h=currentRoute(),A=$("#adm"),adm=h==="panel"&&ready&&mode==="owner"&&!!A;
 if(A)A.style.display=adm?"block":"none";
 if(adm){gate();return}
 $("#sq").hidden=h!=="blog";
 var m=/^post-([\w-]+)$/.exec(h),mw=/^work-([\w-]+)$/.exec(h);
 document.querySelectorAll("[data-n]").forEach(function(a){a.classList.toggle("on",a.dataset.n==(m?"blog":mw?"works":h===""?"h":h))});
 if(m){var p=vis().filter(function(x){return x.id===m[1]})[0];if(p)post(p);else{$("#v").className="one";$("#v").textContent=loaded?"هذه الكتابة غير موجودة.":"جاري التحميل..."}}
 else if(mw){var wv=wk.filter(function(x){return x.id===mw[1]})[0];if(wv)work(wv);else{$("#v").className="one";$("#v").textContent=loaded?"هذا العمل غير موجود.":"جاري التحميل..."}}
 else if(h==="files")files();else if(h==="about")about();else if(h==="works")works();else if(h==="contact")contact();else if(h==="blog")blog();else landing();
 if(!keep)scrollTo(0,0);prog()
}
function prog(){var m=/^\/post-/.test(location.pathname),h=document.documentElement.scrollHeight-innerHeight;$("#pb").style.width=m&&h>0?Math.min(100,scrollY/h*100)+"%":"0"}
function ap(p){$("#st").textContent=p.title||"موقعي";$("#ab").textContent="© "+new Date().getFullYear()+" "+(p.title||"");document.title=p.title||"موقعي";if(currentRoute()!=="panel"||mode!=="owner")route(1)}
/* مشترك مع لوحة التحكم */
function say(m){var e=$("#ast");if(e)e.textContent=m}
function cf(x,fn){if(x.dataset.s)fn();else{x.dataset.s=1;x.textContent="تأكيد؟";setTimeout(function(){x.dataset.s="";x.textContent="🗑"},3000)}}
function admr(){}function admx(){}function gate(){}
function upd(){admr();if(currentRoute()!=="panel"||mode!=="owner")route(1)}
$("#th").onclick=function(){var R=document.documentElement,d=(R.dataset.theme||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light"))=="dark";R.dataset.theme=d?"light":"dark";try{localStorage.setItem("th",R.dataset.theme)}catch(e){}};
try{var t0=localStorage.getItem("th");if(t0)document.documentElement.dataset.theme=t0}catch(e){}
addEventListener("popstate",function(){route()});addEventListener("hashchange",function(){route()});addEventListener("scroll",prog);
document.addEventListener("click",function(ev){
 var a=ev.target.closest("a[href]");if(!a||a.target==="_blank"||ev.defaultPrevented||ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
 var u=new URL(a.href,location.href);if(u.origin!==location.origin||u.hash==="#panel")return;
 var basePath=SITE_BASE.replace(/\/$/,""),localPath=u.pathname.indexOf(SITE_BASE)===0?u.pathname.slice(basePath.length)||"/":null;
 if(localPath&&/^\/(?:post-[\w-]+|work-[\w-]+|about|works|blog|contact|files)?$/.test(localPath)){ev.preventDefault();history.pushState({},"",u.pathname);route()}
});
$("#rx").onclick=function(){$("#rd").style.display="none"};
$("#sq").oninput=function(){q=this.value.trim().toLowerCase();if(currentRoute()!=="blog"){history.pushState({},"",siteHref("blog"));route()}else route(1)};
route();
(async function(){try{await window.__ready}catch(e){}
 try{if(window.claude){assets=await claude.use("assets");db=await claude.use("db")}}catch(e){}
 CFG=(window.__S&&window.__S.CFG)||{};
 mode=db&&assets?"owner":db?"visitor":"local";var ab=$("#admb");if(ab)ab.hidden=mode!="owner";
 if(!db){loaded=1;upd()}ready=1;if(mode=="owner"&&currentRoute()===""){history.replaceState({},"",siteHref("panel"))}route(1);
 if(db){try{
  db.doc("site/profile").onSnapshot(function(s){if(s.exists){PR=s.data();ap(PR);var a=$("#f_title");if(a&&document.activeElement!==a){a.value=PR.title||"";["tag","job","city","email","phone","wa","x","instagram","linkedin","github","tiktok","youtube","snapchat","telegram","discord","facebook","threads","about","cv"].forEach(function(k){var el=$("#f_"+k);if(el&&document.activeElement!==el)el.value=PR[k]||""});admr()}}});
  db.collection("posts").onSnapshot(function(s){ps=s.docs.map(function(d){return d.data()}).sort(function(a,b){return b.t-a.t});loaded=1;upd()},function(){loaded=1;upd()});
  db.collection("files").onSnapshot(function(s){fl=s.docs.map(function(d){return d.data()}).sort(function(a,b){return b.t-a.t});upd()},function(){upd()});
  db.collection("works").onSnapshot(function(s){wk=s.docs.map(function(d){return d.data()}).sort(function(a,b){return b.t-a.t});upd()},function(){});
  db.collection("comments").onSnapshot(function(s){cms=s.docs.map(function(d){return d.data()});upd()},function(){});
  db.collection("inbox").onSnapshot(function(s){inb=s.docs.map(function(d){return d.data()}).sort(function(a,b){return b.t-a.t});admx()},function(){})}catch(e){}}})();
