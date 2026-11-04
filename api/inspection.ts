import type { IncomingMessage, ServerResponse } from 'node:http';
import { generateInspectionChecklist } from '../modules/inspection';

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  if (req.method !== 'GET') {
    res.writeHead(405, {'content-type':'application/json'});
    res.end(JSON.stringify({error:'Method not allowed'})); return;
  }
  const url = new URL(req.url ?? '/', 'https://local.invalid');
  const requestedType = (url.searchParams.get('type') ?? 'apartment').toLowerCase();
  const kind = requestedType === 'house' ? 'House' : requestedType === 'apartment' ? 'Квартира' : 'Unknown';
  const data = generateInspectionChecklist({property_id:'browser-draft',property:{type:kind}});
  const encoded = JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
  const heading = kind === 'House' ? 'Осмотр дома' : kind === 'Квартира' ? 'Осмотр квартиры' : 'Осмотр недвижимости';
  const css = ':root{font-family:Inter,system-ui,sans-serif;background:#f3f7f6;color:#12312e}*{box-sizing:border-box}body{margin:0}header{background:#123c39;color:white;padding:26px 20px}header div,main{max-width:920px;margin:auto}h1{font-size:clamp(28px,5vw,42px);margin:8px 0}main{padding:24px 16px 90px}h2{margin:32px 0 12px}.notice{background:#e2f2ed;color:#255e50;padding:17px;border-radius:15px;line-height:1.6;font-size:13px}.card{background:#fff;border:1px solid #dfe8e5;border-radius:16px;padding:19px;margin:11px 0}.card h3{margin:0 0 8px;font-size:17px}.tip{font-size:13px;color:#6a8079;line-height:1.6}.choices{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.choices label{display:flex;gap:4px;align-items:center;justify-content:center;border:1px solid #d5e2de;padding:12px 6px;border-radius:10px;font-size:12px;cursor:pointer}.choices label:has(input:checked){background:#d9f4e7;border-color:#24866a;font-weight:800}input{accent-color:#23846a}textarea{font:inherit;font-size:14px;border:1px solid #d7e3e0;border-radius:10px;padding:12px;width:100%;min-height:65px;resize:vertical;margin-top:12px}.meter{height:8px;background:#d9e7e1;border-radius:8px;overflow:hidden}.meter div{height:100%;background:#25846a}button{background:#126a57;border:0;color:white;font:inherit;font-weight:700;border-radius:12px;padding:14px 22px;cursor:pointer;margin:14px 10px 0 0}button.secondary{background:#dceae4;color:#245d4c}footer{font-size:12px;color:#667c78;line-height:1.6;margin-top:24px}@media(max-width:580px){.choices{grid-template-columns:repeat(2,1fr)}}';
  const js = String.raw`(function(){
const data=JSON.parse(document.getElementById('data').textContent);
const key='kiro-m5-v01-'+data.propertyType;
const statuses=[['unchecked','Не проверено'],['ok','Без замечаний'],['attention','Замечание'],['not_accessible','Нет доступа']];
try{
 const saved=JSON.parse(localStorage.getItem(key)||'{}');
 for(const item of data.items){const entry=saved[item.id];if(entry){
  if(statuses.some(x=>x[0]===entry.status))item.status=entry.status;
  if(typeof entry.comment==='string')item.comment=entry.comment.slice(0,3000);
 }}
}catch{}
const root=document.getElementById('root');
for(const section of [...new Set(data.items.map(x=>x.section))]){
 const heading=document.createElement('h2');heading.textContent=section;root.append(heading);
 for(const item of data.items.filter(x=>x.section===section)){
  const card=document.createElement('div');card.className='card';root.append(card);
  const title=document.createElement('h3');title.textContent=item.title;card.append(title);
  const tip=document.createElement('p');tip.className='tip';tip.textContent=item.guidance;card.append(tip);
  const row=document.createElement('div');row.className='choices';card.append(row);
  for(const [status,label] of statuses){
   const wrap=document.createElement('label'),radio=document.createElement('input');
   radio.type='radio';radio.name=item.id;radio.value=status;radio.checked=item.status===status;
   radio.addEventListener('change',()=>{item.status=status;save();});
   wrap.append(radio,document.createTextNode(label));row.append(wrap);
  }
  const notes=document.createElement('textarea');notes.maxLength=3000;notes.value=item.comment;
  notes.placeholder='Что увидели? Что нужно проверить?';
  notes.addEventListener('input',()=>{item.comment=notes.value;save();});card.append(notes);
 }
}
function save(){
 try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(data.items.map(i=>[i.id,{status:i.status,comment:i.comment}]))));}catch{}
 const done=data.items.filter(i=>i.status!=='unchecked').length;
 document.getElementById('progress').textContent=done+' из '+data.items.length+' пунктов отмечено';
 document.getElementById('fill').style.width=Math.round(done*100/data.items.length)+'%';
}
document.getElementById('clear').addEventListener('click',()=>{
 if(!confirm('Очистить черновик?'))return;
 try{localStorage.removeItem(key)}catch{}
 location.reload();
});
document.getElementById('export').addEventListener('click',()=>{
 const blob=new Blob([JSON.stringify({...data,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
 const u=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=u;a.download='inspection-'+data.propertyType+'.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(u),1000);
});
save();
})();`;
  const html = '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+heading+' | Property Intelligence</title><style>'+css+'</style></head><body>'
    +'<header><div><small>PROPERTY INTELLIGENCE · P1 / M5</small><h1>'+heading+'</h1><small>Чек-лист осмотра недвижимости</small></div></header><main>'
    +'<div class="notice"><b>Локальный черновик.</b> Отметки остаются только в этом браузере, не записываются в Supabase. Данные можно экспортировать в JSON. Это не техническое заключение.</div>'
    +'<p id="progress"></p><div class="meter"><div id="fill" style="width:0%"></div></div><div id="root"></div>'
    +'<button id="export">Экспорт JSON</button><button class="secondary" id="clear">Очистить</button>'
    +'<footer>Предварительный визуальный осмотр не заменяет инженерное обследование, проверку документов и консультации профильных специалистов.</footer></main>'
    +'<script type="application/json" id="data">'+encoded+'</script><script>'+js+'</script></body></html>';
  res.statusCode=200;
  res.setHeader('content-type','text/html; charset=utf-8');
  res.setHeader('cache-control','no-store');
  res.setHeader('x-content-type-options','nosniff');
  res.end(html);
}
