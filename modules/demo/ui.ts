// K-038: the demo mode of Your Little Engineer, isolated from the product. Inserted into the page only when the demo mode is
// on (modules/demo/config.ts). Delete this folder (and the switch) after the contest: the product keeps working with the stubs
// in modules/inspection-case/ui.ts. Prepared FICTIONAL data of the demo house only; the real mechanisms do all the work.
export const DEMO_JS = String.raw`
var DEMO_ANS={moisture:'Vlaga se javlja posle jakih kiša. Spoljna hidroizolacija podruma dugo nije obnavljana. Prinudne ventilacije podruma nema.',electric:'Napajanje je trofazno, glavni osigurač je 25 A po fazi. Instalacija je delimično zamenjena 2008. godine. Uzemljenje i FID sklopku niko nije proveravao.',heat:'Tavan je izolovan mineralnom vunom, oko 5 cm. Gasa potrošimo oko 2400 m3 godišnje. Prozori su PVC u prizemlju, a stari drveni na spratu.',other:'Kuća je 150 m2 sa dogradnjom na spratu; izvod iz katastra je stariji od dogradnje.'};
function demoAnswer(q){var x=(q.text||'').toLowerCase()+' '+((q.translations||[]).map(function(y){return y.text;}).join(' ')).toLowerCase();
 if(/vlag|сыр|влаж|подвал|podrum|damp|basement|кров|krov|крыш|tavan|протеч|רטיב|מרתף/.test(x))return DEMO_ANS.moisture;
 if(/struj|электр|щит|elektr|panel|wiring|fuse|חשמל|осигур|проводк/.test(x))return DEMO_ANS.electric;
 if(/grej|отоплен|утепл|izolac|kotao|котёл|котел|gas|газ|heat|insulat|prozor|окн|window|חימום/.test(x))return DEMO_ANS.heat;
 return DEMO_ANS.other;}
// K-030: one button fills the inspection of the prepared FICTIONAL demo house. Only empty items are filled; the buyer's own
// entries are never overwritten. Photos are the demo house's own photos, attached to the matching items. Seller answers come
// from the prepared answers. The specialists get the example data and calculate for real (the server never repeats a done
// calculation). Shown only for the prepared example (isDemoCase()).
var DEMO_FILL=[
 ['site-drainage','attention',{ru:'После дождя у северной стены стоит лужа, отмостка с трещинами.',sr:'Posle kiše uz severni zid stoji bara, trotoar oko kuće je ispucao.',en:'After rain a puddle stands by the north wall; the paving around the house is cracked.',he:'אחרי גשם עומדת שלולית ליד הקיר הצפוני; המדרכה סביב הבית סדוקה.'}],
 ['site-plot','attention',{ru:'Куска забора справа нет, межевые знаки не нашли.',sr:'Deo ograde desno nedostaje, međne oznake nismo našli.',en:'A piece of the fence on the right is missing; no boundary markers found.',he:'חסר קטע גדר מימין; לא נמצאו סימוני גבול.'}],
 ['found-cracks','ok',{ru:'Видимых трещин в цоколе нет.',sr:'Vidljivih pukotina na sokli nema.',en:'No visible cracks in the plinth.',he:'אין סדקים נראים בבסיס הקיר.'}],
 ['found-damp','attention',{ru:'Белый налёт и сырые пятна внизу стен подвала.',sr:'Beli nalet i vlažne mrlje pri dnu zidova podruma.',en:'White deposits and damp patches at the bottom of the basement walls.',he:'משקעים לבנים וכתמי רטיבות בתחתית קירות המרתף.'},'sample-demo-photo-4'],
 ['walls-facade','attention',{ru:'Штукатурка отслаивается у входа и под окнами.',sr:'Malter se ljušti kod ulaza i ispod prozora.',en:'Plaster is peeling by the entrance and under the windows.',he:'הטיח מתקלף ליד הכניסה ומתחת לחלונות.'},'sample-demo-photo-2'],
 ['roof-cover','ok',{ru:'С земли черепица лежит ровно.',sr:'Sa zemlje crep izgleda ravno.',en:'From the ground the roof tiles look even.',he:'מהקרקע הרעפים נראים ישרים.'},'sample-demo-photo-1'],
 ['roof-drain','attention',{ru:'Водосточная труба на углу оторвана снизу.',sr:'Oluk na uglu je odvaljen pri dnu.',en:'The downpipe at the corner is detached at the bottom.',he:'מרזב הניקוז בפינה מנותק בחלקו התחתון.'}],
 ['attic','attention',{ru:'Утеплитель тонкий, около 5 см; на досках тёмные пятна от протечек.',sr:'Izolacija je tanka, oko 5 cm; na daskama tamne mrlje od curenja.',en:'The insulation is thin, about 5 cm; dark leak stains on the boards.',he:'הבידוד דק, כ־5 ס״מ; כתמים כהים מנזילות על הקרשים.'},'sample-demo-photo-3'],
 ['house-basement','attention',{ru:'Затхлый запах, на лестнице в подвал сырое пятно и открытые провода.',sr:'Ustajao miris, na stepeništu za podrum vlažna mrlja i goli kablovi.',en:'Musty smell; a damp patch and exposed wires on the basement stairs.',he:'ריח עבש; כתם רטיבות וחוטים חשופים במדרגות למרתף.'},'sample-demo-photo-5'],
 ['walls-cracks','ok',{ru:'Трещин в стенах не видно.',sr:'Pukotine u zidovima se ne vide.',en:'No cracks seen in the walls.',he:'לא נראים סדקים בקירות.'}],
 ['win-doors','attention',{ru:'Внизу пластиковые окна в порядке; наверху старые деревянные, дует.',sr:'Dole su PVC prozori u redu; gore stari drveni, duva.',en:'Plastic windows downstairs are fine; the old wooden ones upstairs are draughty.',he:'החלונות מפלסטיק למטה תקינים; חלונות העץ הישנים למעלה מכניסים רוח.'},'sample-demo-photo-8'],
 ['stairs','ok',{ru:'Лестница крепкая, ступени не шатаются.',sr:'Stepenice su čvrste, stepenici se ne klimaju.',en:'The staircase is solid; the steps do not wobble.',he:'המדרגות יציבות; השלבים לא מתנדנדים.'}],
 ['slab','ok',{ru:'Прогибов перекрытия не заметно.',sr:'Ugibanja međuspratne konstrukcije se ne vide.',en:'No sagging of the floor slab noticed.',he:'לא נראית שקיעה של התקרה בין הקומות.'}],
 ['interior-moisture','attention',{ru:'В углу спальни наверху тёмное пятно на потолке.',sr:'U uglu spavaće sobe gore tamna mrlja na plafonu.',en:'A dark patch on the ceiling in the corner of the upstairs bedroom.',he:'כתם כהה בתקרה בפינת חדר השינה למעלה.'}],
 ['rooms-walk','ok',{ru:'Обошли все комнаты, ремонт свежий.',sr:'Obišli smo sve sobe, renoviranje je novo.',en:'Walked through all rooms; the decoration is recent.',he:'עברנו בכל החדרים; השיפוץ חדש.'}],
 ['heat-source','ok',{ru:'Газовый котёл Vaillant, бойлер рядом; со слов продавца котлу около 10 лет.',sr:'Gasni kotao Vaillant, bojler pored; po rečima prodavca kotao ima oko 10 godina.',en:'Vaillant gas boiler with a hot water cylinder; the seller says the boiler is about 10 years old.',he:'דוד גז Vaillant עם מיכל מים חמים; לפי המוכר הדוד בן כ־10 שנים.'},'sample-demo-photo-6'],
 ['heat-distribution','ok',{ru:'Радиаторы тёплые, подтёков нет.',sr:'Radijatori su topli, curenja nema.',en:'Radiators are warm; no leaks.',he:'הרדיאטורים חמים; אין נזילות.'}],
 ['heat-flue','not_applicable',{ru:'Дымоход котла посмотреть не удалось, нужен доступ на чердак к трубе.',sr:'Dimnjak kotla nije bilo moguće pogledati, potreban je pristup cevi na tavanu.',en:'Could not see the boiler flue; access to the pipe in the attic is needed.',he:'לא ניתן היה לראות את ארובת הדוד; צריך גישה לצינור בעליית הגג.'}],
 ['water-supply','ok',{ru:'Городской водопровод, напор хороший.',sr:'Gradski vodovod, pritisak je dobar.',en:'Mains water; good pressure.',he:'מים מהרשת העירונית; לחץ טוב.'}],
 ['water-leaks','ok',{ru:'Под раковинами сухо.',sr:'Ispod sudopera je suvo.',en:'Dry under the sinks.',he:'יבש מתחת לכיורים.'}],
 ['sewage-type','ok',{ru:'Септик на участке.',sr:'Septička jama na placu.',en:'A septic tank on the plot.',he:'בור ספיגה במגרש.'}],
 ['sewage-septic','attention',{ru:'Септик в 6 м от дома, когда чистили — продавец не помнит.',sr:'Septička jama je 6 m od kuće, prodavac se ne seća kada je čišćena.',en:'The septic tank is 6 m from the house; the seller does not remember when it was emptied.',he:'בור הספיגה במרחק 6 מ׳ מהבית; המוכר לא זוכר מתי רוקן.'}],
 ['sewage-use','ok',{ru:'Сливы уходят быстро, запаха нет.',sr:'Odvodi brzo odvode, mirisa nema.',en:'Drains empty quickly; no smell.',he:'הניקוזים מתרוקנים מהר; אין ריח.'}],
 ['elec-panel','attention',{ru:'Старый щит, автоматы без подписей, УЗО не видно.',sr:'Stara tabla, osigurači bez oznaka, FID sklopka se ne vidi.',en:'An old panel; breakers not labelled; no RCD visible.',he:'לוח ישן; המפסקים לא מסומנים; לא נראה מפסק פחת.'},'sample-demo-photo-7'],
 ['elec-sockets','ok',{ru:'Розетки целые, следов перегрева нет.',sr:'Utičnice su cele, tragova pregrevanja nema.',en:'Sockets intact; no signs of overheating.',he:'השקעים שלמים; אין סימני התחממות.'}],
 ['docs-area','attention',{ru:'В выписке 132 м², в объявлении 150 м²; пристройка около 18 м² не внесена.',sr:'U izvodu 132 m², u oglasu 150 m²; dogradnja od oko 18 m² nije upisana.',en:'The extract says 132 m², the listing 150 m²; an addition of about 18 m² is not registered.',he:'בנסח 132 מ״ר, במודעה 150 מ״ר; תוספת של כ־18 מ״ר לא רשומה.'}],
 ['docs-permits','attention',{ru:'Разрешения на пристройку продавец не показал.',sr:'Prodavac nije pokazao dozvolu za dogradnju.',en:'The seller did not show a permit for the addition.',he:'המוכר לא הציג היתר לתוספת.'}],
 ['docs-year','ok',{ru:'Год постройки 1989 совпадает с выпиской.',sr:'Godina izgradnje 1989 odgovara izvodu.',en:'Year built 1989 matches the extract.',he:'שנת הבנייה 1989 תואמת לנסח.'}]
];
var FILL_T={
 ru:{fillBtn:'Заполнить демонстрационный осмотр',fillNote:'Вымышленные данные примера, не настоящий осмотр.',fillSkip:'Уже заполненные вами пункты останутся как есть: {n}. Продолжить?',fillRun:'Заполняю осмотр примера…',fillPhotos:'Прикрепляю фото…',fillAns:'Записываю ответы продавца…',fillSpec:'Передаю данные специалистам, они считают…',fillDone:'Готово: заполнено пунктов {n}, фото {p}, ответов продавца {a}. Специалисты считают. Можно открыть отчёт.',fillToReport:'Открыть отчёт',fillTag:'(вымышленные данные примера)'},
 sr:{fillBtn:'Popuni demonstracioni pregled',fillNote:'Izmišljeni podaci primera, nije pravi pregled.',fillSkip:'Stavke koje ste već popunili ostaju kako jesu: {n}. Nastaviti?',fillRun:'Popunjavam pregled primera…',fillPhotos:'Prilažem slike…',fillAns:'Upisujem odgovore prodavca…',fillSpec:'Šaljem podatke stručnjacima, računaju…',fillDone:'Gotovo: popunjeno stavki {n}, slika {p}, odgovora prodavca {a}. Stručnjaci računaju. Možete da otvorite izveštaj.',fillToReport:'Otvori izveštaj',fillTag:'(izmišljeni podaci primera)'},
 en:{fillBtn:'Fill in the demo inspection',fillNote:'Fictional example data, not a real inspection.',fillSkip:'Items you have already filled stay as they are: {n}. Continue?',fillRun:'Filling in the example inspection…',fillPhotos:'Attaching photos…',fillAns:'Recording the seller’s answers…',fillSpec:'Passing the data to the specialists; they are calculating…',fillDone:'Done: {n} items, {p} photos and {a} seller answers filled in. The specialists are calculating. You can open the report.',fillToReport:'Open the report',fillTag:'(fictional example data)'},
 he:{fillBtn:"למלא את בדיקת ההדגמה",fillNote:"נתוני דוגמה בדויים, לא בדיקה אמיתית.",fillSkip:"פריטים שכבר מילאת יישארו כמו שהם: {n}. להמשיך?",fillRun:"ממלא את בדיקת הדוגמה…",fillPhotos:"מצרף תמונות…",fillAns:"רושם את תשובות המוכר…",fillSpec:"מעביר נתונים למומחים; הם מחשבים…",fillDone:"מוכן: מולאו {n} פריטים, {p} תמונות ו־{a} תשובות מוכר. המומחים מחשבים. אפשר לפתוח את הדוח.",fillToReport:"לפתוח את הדוח",fillTag:"(נתוני דוגמה בדויים)"}
};
for(var fl in FILL_T)for(var fk in FILL_T[fl])TC[fl][fk]=FILL_T[fl][fk];
st.fill={busy:false,msg:null,done:null};
// K-038: the demo data are chosen ONCE per object (after the first analysis). Then each step gets its prepared data when the
// buyer reaches it; the real mechanisms do the work (Kiro agents + MCP calculations, photo review, reports). Nothing the
// buyer entered is overwritten: only empty items, unanswered questions and specialists without data are filled.
(function(){var X={
 ru:{dmOffer:'Для знакомства с моей работой мы подготовили полный комплект демонстрационных данных: фотографии осмотра, ответы продавца, наблюдения и инженерные измерения. Ты можешь воспользоваться ими или самостоятельно пройти обследование дома.',dmUse:'Использовать демонстрационные данные',dmSelf:'Осмотреть самостоятельно',dmOn:'Демонстрационные данные включены: на каждом шаге я подставлю их сам.',dmSpec:'Передаю специалистам условные исходные данные, они считают…',dmFree1:'Окно на втором этаже: у откоса дует. Что с примыканием и утеплением?',dmFree2:'Фасад у входа: штукатурка отслаивается. Это только отделка или что-то со стеной?'},
 sr:{dmOffer:'Za upoznavanje sa mojim radom pripremili smo kompletan set demonstracionih podataka: fotografije pregleda, odgovore prodavca, zapažanja i inženjerska merenja. Možeš da ih koristiš ili da sam pregledaš kuću.',dmUse:'Koristi demonstracione podatke',dmSelf:'Pregledaću sam',dmOn:'Demonstracioni podaci su uključeni: na svakom koraku ću ih sam uneti.',dmSpec:'Šaljem stručnjacima uslovne ulazne podatke, računaju…',dmFree1:'Prozor na spratu: kod špaletne duva. Šta je sa spojem i izolacijom?',dmFree2:'Fasada kod ulaza: malter se ljušti. Da li je to samo završni sloj ili nešto sa zidom?'},
 en:{dmOffer:'To show you how I work, we have prepared a full set of demo data: inspection photos, the seller’s answers, observations and engineering measurements. You can use them or inspect the house yourself.',dmUse:'Use the demo data',dmSelf:'Inspect it myself',dmOn:'Demo data are on: I will fill them in myself at every step.',dmSpec:'Passing the assumed input data to the specialists; they are calculating…',dmFree1:'Upstairs window: there is a draught at the reveal. What about the junction and the insulation?',dmFree2:'Facade by the entrance: the plaster is peeling. Is it only the finish or something with the wall?'},
 he:{dmOffer:"כדי להכיר את העבודה שלי הכנו ערכת נתוני הדגמה מלאה: תמונות בדיקה, תשובות המוכר, תצפיות ומדידות הנדסיות. אפשר להשתמש בהן או לבדוק את הבית בעצמך.",dmUse:"להשתמש בנתוני ההדגמה",dmSelf:"לבדוק בעצמי",dmOn:"נתוני ההדגמה פעילים: בכל שלב אמלא אותם בעצמי.",dmSpec:"מעביר למומחים נתוני קלט משוערים; הם מחשבים…",dmFree1:"חלון בקומה השנייה: יש רוח ליד הספלט. מה עם החיבור והבידוד?",dmFree2:"החזית ליד הכניסה: הטיח מתקלף. זו רק שכבת הגמר או משהו בקיר?"}
};for(var l in X)for(var k in X[l])TC[l][k]=X[l][k];})();
function demoChoice(){
 if(!isDemoCase()||!st.caseId)return null;var v=null;try{v=localStorage.getItem('yle.demo.'+st.caseId);}catch(e){}
 if(!v&&((st.data&&st.data.events)||[]).some(function(e){return e.eventType==='specialist.data'&&e.payload&&e.payload.source==='example';}))v='data'; // chosen on another device
 return v;
}
function demoData(){return demoChoice()==='data';}
function setDemoChoice(v){try{localStorage.setItem('yle.demo.'+st.caseId,v);}catch(e){}render();}
function demoChoiceEl(){
 if(!isDemoCase()||demoChoice())return null;
 return el('div',{class:'card','data-demo':'offer'},[el('div',{class:'say'},[charEl('guide'),el('p',{class:'bubble',text:t('dmOffer')})]),el('div',{class:'flow-actions'},[
  el('button',{class:'primary',type:'button','data-demo':'use',text:t('dmUse'),onclick:function(){setDemoChoice('data');}}),
  el('button',{class:'sec',type:'button','data-demo':'self',text:t('dmSelf'),onclick:function(){setDemoChoice('self');}})])]);
}
st.demoRun={};
var DEMO_JOBS={
 // the specialists get the assumed input data (real Kiro agents + MCP); a specialist with data of the buyer is left alone
 spec:async function(){
  var sr=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{headers:caseHdr()});var sj=sr.ok?await sr.json():null;var known=(sj&&sj.specialists)||[];
  if(!known.length)return; // the specialists are called by the analysis first
  // a specialist still busy with the first analysis gets its data when it is done: the job is asked again later
  if(known.some(function(sp){return (sp.state==='queued'||sp.state==='running')&&!sp.dataSource;}))setTimeout(function(){delete st.demoRun[st.caseId+':spec'];demoStep(st.view);},15000);
  var sent=0;for(var x=0;x<known.length;x++){var sp=known[x];if((sp.view&&sp.view.keyResult)||sp.dataSource||sp.state==='queued'||sp.state==='running')continue;
   st.fill={busy:true,msg:t('dmSpec'),done:null};render();
   var r=await fetch('/api/case?id='+encodeURIComponent(st.caseId)+'&action=specialists&lang='+st.lang,{method:'POST',headers:caseHdr({'content-type':'application/json'}),body:JSON.stringify({specialist:sp.specialist,use_example:true})});
   if(r.ok){var j=await r.json();if(j&&j.specialists)st.specs=j.specialists;sent++;}}
  st.fill={busy:false,msg:null,done:null};if(sent){specTries=0;pollSpecs();}
 },
 answers:async function(){
  if(!st.questions)await loadQuestions();if(st.questions&&!st.questions.length)await seedQuestions();
  var qs=(st.questions||[]).slice(),an=0;
  for(var q=0;q<qs.length;q++){var qq=qs[q];if((qq.answers&&qq.answers.length)||qq.status==='no_answer')continue;
   try{var v=await qApi('POST','?id='+qq.id+'&action=answer',{text:demoAnswer(qq),lang:'sr',source:'typed',expected_version:qq.version});qReplace(v);an++;}catch(e){}}
  if(an)try{autoTranslateAll();}catch(e){}
 },
 items:async function(){
  var all=items(),byCode={};all.forEach(function(i){byCode[i.code]=i;});var n=0,ph=0,tag=' '+t('fillTag');
  st.fill={busy:true,msg:t('fillRun'),done:null};render();
  for(var k=0;k<DEMO_FILL.length;k++){var row=DEMO_FILL[k],it=byCode[row[0]];
   if(!it||it.status!=='not_checked'||(it.comment||'').trim())continue;
   try{var u=await api('PATCH','?action=item&item_id='+it.id,{status:row[1],comment:(row[2][st.lang]||row[2].en)+tag});it.status=u.status;it.comment=u.comment;n++;}catch(e){}}
  st.fill.msg=t('fillPhotos');render();
  try{await loadMats();}catch(e){}
  for(var j=0;j<DEMO_FILL.length;j++){var r2=DEMO_FILL[j],it2=byCode[r2[0]];
   if(!r2[3]||!it2||hasMaterials(it2))continue;
   var mat=(st.mats||[]).filter(function(x){return x.sourceId===r2[3];})[0];if(!mat)continue;
   if(await demoPhoto(mat,it2))ph++;}
  try{await load();}catch(e){}
  st.fill={busy:false,msg:null,done:{n:n,p:ph,a:((st.questions||[]).filter(function(q){return q.answers&&q.answers.length;})).length}};
 },
 // free inspection: two of the house's photos with the buyer's questions, then the existing engineering photo review
 free:async function(){
  if(freeItems().length||!st.sessionId)return;
  try{await loadMats();}catch(e){}
  var pick=[['sample-demo-photo-8','dmFree1'],['sample-demo-photo-2','dmFree2']],made=0;
  st.free.busy=true;st.free.prog=t('fillPhotos');render();
  for(var i=0;i<pick.length;i++){var mat=(st.mats||[]).filter(function(x){return x.sourceId===pick[i][0];})[0];if(!mat)continue;
   try{var it=await api('POST','?action=item&session_id='+encodeURIComponent(st.sessionId),{code:'free-demo-'+(i+1),section:'free',title:t('frItem')+' '+(i+1),guidance:''});st.data.checklist.push(it);
    var u=await api('PATCH','?action=item&item_id='+it.id,{comment:t(pick[i][1])+' '+t('fillTag')});it.comment=u.comment;
    if(await demoPhoto(mat,it))made++;}catch(e){}}
  st.free.busy=false;st.free.prog=null;
  if(made)await freeReviewRun();
 }
};
async function demoPhoto(mat,item){
 try{var g=await fetch('/api/materials?case_id='+encodeURIComponent(st.caseId)+'&action=original&material_id='+encodeURIComponent(mat.id),{headers:caseHdr()});if(!g.ok)return false;
  var blob=await g.blob();
  var up=await fetch('/api/evidence?item_id='+encodeURIComponent(item.id),{method:'POST',headers:{'x-case-token':st.token||'','content-type':'image/jpeg','x-captured-at':new Date().toISOString()},body:blob});
  var ej=null;try{ej=await up.json();}catch(e){}
  if(up.ok&&ej){st.data.evidence=(st.data.evidence||[]).concat([ej]);blobUrls[ej.id]=URL.createObjectURL(blob);return true;}
 }catch(e){}
 return false;
}
// called after every render: each job runs once per object and page visit, when the buyer reaches its step
function demoStep(view){
 if(!demoData()||!st.caseId||!st.data||st.busy)return;
 var jobs=[];
 if(view==='specs'||view==='report')jobs.push('spec'); // K-039: the calculations come after the data of the visit
 if(view==='questions')jobs.push('answers');
 if(view==='elements'||view==='element')jobs.push('items','answers');
 if(view==='free')jobs.push('free');
 if(view==='report')jobs.push('items','answers');
 jobs.forEach(function(j){var key=st.caseId+':'+j;if(st.demoRun[key])return;st.demoRun[key]=1;
  DEMO_JOBS[j]().catch(function(){}).then(function(){render();});});
}
function fillBox(){
 if(!isDemoCase())return null;
 var c=demoChoiceEl();if(c)return c;
 if(!demoData())return null;
 var b=el('div',{class:'card flat','data-fill':'box'});
 if(st.fill.busy){b.append(el('div',{class:'saved',role:'status','data-fill':'busy',text:st.fill.msg||'…'}));return b;}
 if(st.fill.done){b.append(el('div',{class:'saved',role:'status','data-fill':'done',text:t('fillDone').replace('{n}',st.fill.done.n).replace('{p}',st.fill.done.p).replace('{a}',st.fill.done.a)}),el('button',{class:'primary',type:'button','data-fill':'report',text:t('fillToReport'),onclick:function(){st.view='report';render();window.scrollTo(0,0);}}));return b;}
 b.append(el('p',{class:'small muted','data-fill':'on',text:t('dmOn')+' '+t('fillNote')}));
 return b;
}

`;
