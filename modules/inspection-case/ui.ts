import { ELEMENTS, ENGINEER_PHRASES } from './checklist-rules';

// Mobile-first guided inspection page. Presentation only: all data lives in Neon behind /api/case.
// The page contains no secrets. The server token is typed by the user and kept in memory only;
// afterwards only the per-case access token is stored in this browser.

const DEMO_PROFILE = {
  country: 'Serbia', region: 'Šumadija', city: 'Kragujevac', type: 'house', floors: 2, area_m2: 160,
  plot_m2: 450, year_built_claimed: 1998, rooms: 6, heating: 'gas boiler', water_supply: 'city supply', sewage: 'city sewer',
}; // fictional demo house; roof, foundation and electrics are intentionally unknown

const safeJson = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

const CSS = String.raw`
:root{--bg:#f4f7f5;--ink:#14302c;--mut:#5f776f;--line:#d9e5e0;--brand:#126a57;--warn:#b4531a;--card:#fff;--tap:48px}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--ink);line-height:1.45}
header{position:sticky;top:0;z-index:5;background:#123c39;color:#fff;padding:10px 14px;display:flex;gap:10px;align-items:center}
header .logo{flex:0 0 auto;width:44px;height:44px}
header .title{flex:1;min-width:0;font-weight:700;font-size:15px}header .title small{display:block;font-weight:400;opacity:.8;font-size:12px}
.langs{display:flex;gap:4px}.langs button{min-width:40px;min-height:36px;border-radius:8px;border:1px solid #4d7a73;background:transparent;color:#fff;font:inherit;font-size:13px}
.langs button[aria-pressed=true]{background:#fff;color:#123c39;font-weight:700}
main{max-width:640px;margin:0 auto;padding:12px 12px 90px}
.bubble{background:#fff8dc;border:1px solid #ecd98a;border-radius:16px;padding:12px 14px;margin:6px 0 12px;font-size:15px;position:relative}
.bubble:before{content:"";position:absolute;top:-8px;left:22px;border:8px solid transparent;border-top:0;border-bottom-color:#ecd98a}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;margin:10px 0}
h2{font-size:18px;margin:14px 2px 6px}h3{font-size:16px;margin:0 0 6px}
.meter{height:10px;background:#dbe8e2;border-radius:8px;overflow:hidden}.meter>div{height:100%;background:var(--brand);transition:width .2s}
.small{font-size:13px;color:var(--mut)}
button.primary{width:100%;min-height:var(--tap);border:0;border-radius:12px;background:var(--brand);color:#fff;font:inherit;font-weight:700;padding:12px 16px}
button.link{min-height:var(--tap);background:none;border:0;color:var(--brand);font:inherit;font-weight:600;padding:0 4px;text-align:left}
input[type=password],textarea{width:100%;font:inherit;font-size:16px;border:1px solid #cdddd6;border-radius:12px;padding:12px;margin:6px 0}
textarea{min-height:76px;resize:vertical}
.el{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;text-align:left;background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px 14px;margin:8px 0;font:inherit;color:inherit}
.el b{flex:1}.el .cnt{font-size:13px;color:var(--mut)}.el .dot{width:12px;height:12px;border-radius:50%;background:#cfd9d5}.el .dot.done{background:#2a9d6f}.el .dot.warn{background:var(--warn)}
.tag{display:inline-block;font-size:12px;border-radius:999px;padding:2px 9px;margin-bottom:8px;background:#e8f1ee;color:#2d5a4e}.tag.unknown{background:#fdeedd;color:#8a4210}
.st{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:10px 0}
.st button{min-height:var(--tap);border-radius:12px;border:1px solid #cddbd5;background:#fff;font:inherit;font-size:14px;color:inherit;padding:6px}
.st button[aria-pressed=true]{background:#d8f1e5;border-color:#1f8a68;font-weight:700}
.st button[data-s=attention][aria-pressed=true]{background:#fde8d3;border-color:var(--warn)}
.st button[data-s=not_applicable][aria-pressed=true]{background:#e9edf0;border-color:#8a99a3}
.saved{font-size:12px;color:var(--mut);min-height:16px}.err{color:#a42a2a}
nav.bottom{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid var(--line);padding:8px 12px calc(8px + env(safe-area-inset-bottom))}
nav.bottom button{max-width:616px;margin:0 auto;display:block}
footer{font-size:12px;color:var(--mut);margin-top:18px}
@media(min-width:520px){.st{grid-template-columns:repeat(4,1fr)}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const UI_JS = String.raw`(function(){
'use strict';
var D=JSON.parse(document.getElementById('boot').textContent);
var T={
 ru:{app:'Your Little Engineer',sub:'Осмотр дома',token:'Серверный токен (нужен один раз)',demo:'Открыть демонстрационный дом',resume:'Продолжить осмотр',begin:'Начать осмотр',all:'Все элементы',of:'из',st_not_checked:'Не проверено',st_ok:'Без замечаний',st_attention:'Замечание',st_not_applicable:'Не применимо',comment:'Комментарий: что увидели?',saving:'Сохраняю…',saved:'Сохранено',fail:'Не удалось сохранить. Попробуйте ещё раз.',claimed:'Заявлено',unknown:'Не указано',general:'Общий пункт',nav:'К списку элементов',reset:'Начать заново',demoNote:'Демо: вымышленный двухэтажный дом, Сербия, около 160 м². Предварительный визуальный осмотр, не техническое заключение.',loadErr:'Не удалось открыть кейс. Проверьте токен.',done:'Отмечено',disc:'Это предварительный осмотр. Он не заменяет инженера, юриста или нотариуса.'},
 sr:{app:'Your Little Engineer',sub:'Pregled kuće',token:'Serverski token (treba jednom)',demo:'Otvori demo kuću',resume:'Nastavi pregled',begin:'Počni pregled',all:'Svi elementi',of:'od',st_not_checked:'Nije provereno',st_ok:'Bez primedbi',st_attention:'Primedba',st_not_applicable:'Nije primenljivo',comment:'Komentar: šta ste videli?',saving:'Čuvam…',saved:'Sačuvano',fail:'Čuvanje nije uspelo. Pokušajte ponovo.',claimed:'Navedeno',unknown:'Nije navedeno',general:'Opšta stavka',nav:'Nazad na elemente',reset:'Počni iznova',demoNote:'Demo: izmišljena dvospratna kuća, Srbija, oko 160 m². Preliminarni vizuelni pregled, nije stručni nalaz.',loadErr:'Slučaj nije moguće otvoriti. Proverite token.',done:'Označeno',disc:'Ovo je preliminarni pregled. Ne zamenjuje inženjera, advokata ili beležnika.'},
 en:{app:'Your Little Engineer',sub:'House walk-through',token:'Server token (needed once)',demo:'Open the demo house',resume:'Resume inspection',begin:'Start inspection',all:'All elements',of:'of',st_not_checked:'Not checked',st_ok:'Nothing seen',st_attention:'Attention',st_not_applicable:'Not applicable',comment:'Comment: what did you see?',saving:'Saving…',saved:'Saved',fail:'Could not save. Please retry.',claimed:'Claimed',unknown:'Not stated',general:'General item',nav:'Back to elements',reset:'Start over',demoNote:'Demo: fictional two-storey house, Serbia, about 160 m². Preliminary visual walk-through, not an engineering conclusion.',loadErr:'Could not open the case. Check the token.',done:'Marked',disc:'This is a preliminary walk-through. It does not replace an engineer, lawyer or notary.'}
};
var KEY='yle.v1';
var st={lang:'ru',caseId:null,token:null,sessionId:null,data:null,view:'start',element:null,busy:false,bubble:null,adminToken:'',flash:null};
try{var s=JSON.parse(localStorage.getItem(KEY)||'{}');if(s.lang)st.lang=s.lang;st.caseId=s.caseId||null;st.token=s.token||null;st.sessionId=s.sessionId||null;}catch(e){}
function persist(){try{localStorage.setItem(KEY,JSON.stringify({lang:st.lang,caseId:st.caseId,token:st.token,sessionId:st.sessionId}));}catch(e){}}
function t(k){return T[st.lang][k]||k;}
function el(tag,attrs,kids){var n=document.createElement(tag);for(var k in (attrs||{})){if(k==='class')n.className=attrs[k];else if(k==='text')n.textContent=attrs[k];else if(k.slice(0,2)==='on')n.addEventListener(k.slice(2),attrs[k]);else n.setAttribute(k,attrs[k]);}(kids||[]).forEach(function(c){if(c)n.append(c);});return n;}
function say(kind){var list=D.phrases[kind]||[];if(!list.length)return;st.bubble=list[Math.floor(Math.random()*list.length)];}
function bubbleText(){return st.bubble?st.bubble[st.lang]:'';}
async function api(method,qs,body,tok){
 var r=await fetch('/api/case'+qs,{method:method,headers:{'x-case-token':tok||st.token||'','content-type':'application/json'},body:body?JSON.stringify(body):undefined});
 var j=null;try{j=await r.json();}catch(e){}
 if(!r.ok){var e=new Error((j&&j.error)||('HTTP '+r.status));e.status=r.status;throw e;}
 return j;
}
function lt(item,field){var m=item[field+'I18n']||{};return m[st.lang]||item[field]||'';}
function items(){return st.data?st.data.checklist.filter(function(i){return i.sessionId===st.sessionId;}):[];}
function isDone(i){return i.status!=='not_checked';}
function elementKeys(){var seen={},keys=[];items().forEach(function(i){var k=i.element||'general';if(!seen[k]){seen[k]=1;keys.push(k);}});keys.sort(function(a,b){return ((D.elements[a]||{order:99}).order)-((D.elements[b]||{order:99}).order);});return keys;}
function elLabel(k){var e=D.elements[k];return e?e.label[st.lang]:k;}

async function load(){
 st.data=await api('GET','?id='+encodeURIComponent(st.caseId));
 var sess=st.data.sessions.filter(function(s){return s.status==='active';});
 st.sessionId=sess.length?sess[sess.length-1].id:null;
 if(!st.sessionId){var ns=await api('POST','?id='+st.caseId+'&action=session',{lang:st.lang});st.sessionId=ns.id;await api('POST','?action=seed&session_id='+st.sessionId);st.data=await api('GET','?id='+encodeURIComponent(st.caseId));}
 persist();
}
async function openDemo(){
 var tok=st.adminToken.trim();if(!tok)return;
 st.busy=true;render();
 try{
  var c=await api('POST','',{profile:D.demo,lang:st.lang},tok);
  st.caseId=c.case.id;st.token=c.accessToken; // the server token is dropped here; only the case token stays
  st.adminToken='';
  var s=await api('POST','?id='+st.caseId+'&action=session',{lang:st.lang});
  st.sessionId=s.id;
  await api('POST','?action=seed&session_id='+s.id);
  persist();await load();say('start');st.view='elements';
 }catch(e){st.bubble=null;alert(t('loadErr'));}
 st.busy=false;render();
}
async function save(item,patch,node){
 var prev={status:item.status,comment:item.comment};
 if(patch.status!==undefined)item.status=patch.status;if(patch.comment!==undefined)item.comment=patch.comment;
 function show(text,err){st.flash={id:item.id,text:text,err:err};if(node&&node.isConnected){node.className='saved'+(err?' err':'');node.textContent=text;}}
 show(t('saving'),false);
 try{
  var u=await api('PATCH','?action=item&item_id='+item.id,patch);
  item.status=u.status;item.comment=u.comment;
  show(t('saved'),false);
 }catch(e){
  item.status=prev.status;item.comment=prev.comment;
  show(t('fail'),true);
 }
}
function header(){
 var logo=document.createElementNS('http://www.w3.org/2000/svg','svg');logo.setAttribute('viewBox','0 0 48 48');logo.setAttribute('class','logo');logo.setAttribute('role','img');logo.setAttribute('aria-label','Little Engineer');
 logo.innerHTML='<circle cx="24" cy="28" r="15" fill="#ffd9b0"/><path d="M8 24a16 16 0 0 1 32 0z" fill="#f5b800"/><rect x="5" y="23" width="38" height="5" rx="2.5" fill="#e0a300"/><circle cx="18" cy="33" r="2" fill="#14302c"/><circle cx="30" cy="33" r="2" fill="#14302c"/><path d="M18 39q6 4 12 0" stroke="#14302c" stroke-width="2" fill="none" stroke-linecap="round"/>';
 var langs=el('div',{class:'langs',role:'group','aria-label':'Language'},['ru','sr','en'].map(function(l){return el('button',{type:'button','aria-pressed':String(st.lang===l),text:l.toUpperCase(),onclick:function(){st.lang=l;persist();render();}});}));
 return el('header',{},[logo,el('div',{class:'title'},[document.createTextNode(t('app')),el('small',{text:t('sub')})]),langs]);
}
function progress(){var all=items(),d=all.filter(isDone).length;return el('div',{},[el('p',{class:'small',text:t('done')+': '+d+' '+t('of')+' '+all.length}),el('div',{class:'meter',role:'progressbar','aria-valuemin':'0','aria-valuemax':String(all.length),'aria-valuenow':String(d)},[el('div',{style:'width:'+(all.length?Math.round(d*100/all.length):0)+'%'})])]);}
function viewStart(m){
 m.append(el('div',{class:'bubble',text:bubbleText()||(st.caseId?D.phrases.resume[0][st.lang]:D.phrases.start[0][st.lang])}));
 var c=el('div',{class:'card'},[el('p',{class:'small',text:t('demoNote')})]);
 if(st.caseId&&st.token){c.append(el('button',{class:'primary',type:'button',text:t('resume'),onclick:async function(){st.busy=true;render();try{await load();say('resume');st.view='elements';}catch(e){alert(t('loadErr'));}st.busy=false;render();}}));c.append(el('button',{class:'link',type:'button',text:t('reset'),onclick:function(){st.caseId=null;st.token=null;st.sessionId=null;st.data=null;persist();render();}}));}
 else{
  var inp=el('input',{type:'password',autocomplete:'off',placeholder:t('token'),'aria-label':t('token'),oninput:function(e){st.adminToken=e.target.value;}});inp.value=st.adminToken;
  c.append(inp,el('button',{class:'primary',type:'button',text:t('demo'),onclick:openDemo}));
 }
 m.append(c);
}
function viewElements(m){
 m.append(el('div',{class:'bubble',text:bubbleText()}));
 m.append(progress());
 elementKeys().forEach(function(k){
  var its=items().filter(function(i){return (i.element||'general')===k;});
  var d=its.filter(isDone).length,warn=its.some(function(i){return i.status==='attention';});
  m.append(el('button',{class:'el',type:'button',onclick:function(){st.element=k;st.view='element';render();window.scrollTo(0,0);}},[el('span',{class:'dot'+(warn?' warn':(d===its.length?' done':''))}),el('b',{text:elLabel(k)}),el('span',{class:'cnt',text:d+'/'+its.length})]));
 });
 m.append(el('footer',{text:t('disc')}));
}
function viewElement(m){
 m.append(el('h2',{text:elLabel(st.element)}));
 m.append(el('div',{class:'bubble',text:bubbleText()}));
 items().filter(function(i){return (i.element||'general')===st.element;}).forEach(function(it){
  var fl=st.flash&&st.flash.id===it.id?st.flash:null;
  var saved=el('div',{class:'saved'+(fl&&fl.err?' err':''),'aria-live':'polite',text:fl?fl.text:''});
  var card=el('div',{class:'card'});
  card.append(el('span',{class:'tag'+(it.basis==='unknown'?' unknown':''),text:t(it.basis)}),el('h3',{text:lt(it,'title')}),el('p',{class:'small',text:lt(it,'guidance')}));
  var row=el('div',{class:'st',role:'group','aria-label':lt(it,'title')});
  ['not_checked','ok','attention','not_applicable'].forEach(function(s){
   row.append(el('button',{type:'button','data-s':s,'aria-pressed':String(it.status===s),text:t('st_'+s),onclick:async function(){
    await save(it,{status:s},saved);say(s);
    var allDone=items().every(isDone);if(allDone)say('done');
    render();
   }}));
  });
  var ta=el('textarea',{maxlength:'3000',placeholder:t('comment'),'aria-label':t('comment')});ta.value=it.comment||'';
  ta.addEventListener('blur',async function(){if(ta.value!==(it.comment||'')){await save(it,{comment:ta.value},saved);say('comment');var b=document.querySelector('.bubble');if(b)b.textContent=bubbleText();}});
  card.append(row,ta,saved);m.append(card);
 });
}
function render(){
 var root=document.getElementById('app');root.textContent='';
 root.append(header());
 var m=el('main',{});
 if(st.busy)m.append(el('p',{class:'small',text:'…'}));
 else if(st.view==='element'&&st.data)viewElement(m);
 else if(st.view==='elements'&&st.data)viewElements(m);
 else viewStart(m);
 root.append(m);
 if(st.view==='element')root.append(el('nav',{class:'bottom'},[el('button',{class:'primary',type:'button',text:t('nav'),onclick:function(){st.view='elements';render();window.scrollTo(0,0);}})]));
 document.documentElement.lang=st.lang;
}
render();
})();`;

export function renderInspectionPage(): string {
  const boot = safeJson({
    demo: DEMO_PROFILE,
    elements: ELEMENTS,
    phrases: ENGINEER_PHRASES,
  });
  return (
    '<!doctype html><html lang="ru"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<meta name="robots" content="noindex"><title>Your Little Engineer</title><style>' + CSS + '</style></head><body>' +
    '<div id="app"></div><script type="application/json" id="boot">' + boot + '</script><script>' + UI_JS + '</script></body></html>'
  );
}
