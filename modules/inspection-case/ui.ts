import { ELEMENTS, ENGINEER_PHRASES } from './checklist-rules';
import { SERBIAN_SCRIPT_JS } from './translation/serbian-script';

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
.photos{margin-top:10px;border-top:1px dashed var(--line);padding-top:8px}
.thumbs{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0}
.thumb{width:76px;height:76px;border-radius:10px;border:1px solid var(--line);padding:0;overflow:hidden;background:#eef3f1;color:var(--mut);font-size:11px}
.thumb img{width:100%;height:100%;object-fit:cover;display:block}
.pbtn{display:inline-flex;align-items:center;justify-content:center;position:relative;min-height:var(--tap);padding:0 14px;border:1px solid var(--brand);border-radius:12px;color:var(--brand);font-weight:600;margin:6px 8px 0 0;background:#fff;overflow:hidden}
.pbtn input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:0;cursor:pointer}
.preview{margin:8px 0}.preview img{max-width:100%;max-height:45vh;border-radius:12px;display:block}
.viewer{position:fixed;inset:0;z-index:20;background:rgba(10,25,22,.94);display:flex;flex-direction:column;padding:10px;gap:10px}
.viewer .img{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;color:#fff}
.viewer img{max-width:100%;max-height:100%;object-fit:contain}
.viewer .bar{display:flex;gap:10px;padding-bottom:env(safe-area-inset-bottom)}
.viewer button{flex:1;min-height:var(--tap);border-radius:12px;border:0;font:inherit;font-weight:700}
.viewer .danger{background:#fde8d3;color:#8a2c0a}
.ovrow{padding:6px 0;border-bottom:1px solid var(--line)}.ovrow:last-child{border-bottom:0}
.notice{background:#e2f2ed;color:#255e50;padding:12px;border-radius:12px;font-size:13px;margin:8px 0}
select{width:100%;font:inherit;font-size:16px;min-height:var(--tap);border:1px solid #cdddd6;border-radius:12px;padding:8px;margin:6px 0;background:#fff;color:inherit}
button.sec{min-height:var(--tap);border-radius:12px;border:1px solid var(--brand);background:#fff;color:var(--brand);font:inherit;font-weight:600;padding:0 14px}
button.sec.warn{border-color:var(--warn);color:var(--warn)}
.qrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.qrow button{flex:1 1 130px}
.ans{background:#f6faf8;border-left:3px solid #d8a460;padding:8px 10px;margin:6px 0;border-radius:8px;white-space:pre-wrap;font-size:15px}
.claim{display:inline-block;font-size:12px;color:#8a4210;background:#fdeedd;border-radius:999px;padding:2px 9px;margin:6px 0 0}
.qtext{white-space:pre-wrap;margin:4px 0 8px}
details summary{min-height:var(--tap);display:flex;align-items:center;color:var(--brand);font-weight:600}
.tag.hi{background:#fde8d3;color:#8a4210}
.tr{margin:6px 0 8px;padding:8px 10px;background:#f1f6fb;border-left:3px solid #5a8fc4;border-radius:8px}
.trtext{white-space:pre-wrap;margin:4px 0}.trmeta{font-size:12px;color:var(--mut)}
.stale{color:#8a4210;font-size:13px;margin:4px 0}
.trrow{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.trrow button,.trrow select{flex:1 1 130px;min-height:var(--tap);margin:0}
.show{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;padding:12px;background:#fff;color:#0b1f1c;gap:12px}
.showbar{display:flex;gap:8px;flex-wrap:wrap}.showbar button{flex:1 1 110px;min-height:var(--tap);border-radius:12px;border:1px solid var(--brand);background:#fff;color:var(--brand);font:inherit;font-weight:600}
.showtext{flex:1;display:flex;align-items:center;justify-content:center;text-align:center;font-size:clamp(28px,8vw,56px);line-height:1.25;font-weight:700;padding:8px;white-space:pre-wrap;overflow-wrap:anywhere}
.showtext.none{font-size:18px;font-weight:400;color:var(--mut)}
.shownav{display:flex;gap:8px;align-items:center;justify-content:space-between;padding-bottom:env(safe-area-inset-bottom)}
.shownav button{min-width:72px;min-height:var(--tap);border-radius:12px;border:1px solid var(--line);background:#fff;font:inherit;font-size:22px}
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
var TP={
 ru:{photoCam:'Сфотографировать',photoPick:'Загрузить фото',photos:'Фото',send:'Отправить',cancel:'Отмена',preparing:'Готовлю фото…',uploading:'Отправляю…',uploaded:'Фото сохранено',photoFail:'Не удалось отправить фото. Попробуйте ещё раз.',tooBig:'Фото слишком большое.',unsupported:'Этот формат не подходит. Нужны JPEG, PNG или WebP.',heic:'Браузер не смог открыть это фото (возможно, HEIC). Сделайте снимок камерой или выберите JPEG, PNG, WebP.',dup:'Это фото уже прикреплено к пункту.',limit:'К одному пункту можно прикрепить не больше 10 фото.',storageDown:'Хранилище фото сейчас недоступно. Попробуйте позже.',del:'Удалить фото',delConfirm:'Удалить это фото?',close:'Закрыть',viewerAlt:'Фото осмотра',previewAlt:'Предпросмотр',kb:'КБ',mb:'МБ'},
 sr:{photoCam:'Slikaj',photoPick:'Otpremi fotografiju',photos:'Fotografije',send:'Pošalji',cancel:'Otkaži',preparing:'Pripremam fotografiju…',uploading:'Šaljem…',uploaded:'Fotografija je sačuvana',photoFail:'Slanje nije uspelo. Pokušajte ponovo.',tooBig:'Fotografija je prevelika.',unsupported:'Format nije podržan. Potrebni su JPEG, PNG ili WebP.',heic:'Pregledač nije mogao da otvori fotografiju (možda HEIC). Slikajte kamerom ili izaberite JPEG, PNG, WebP.',dup:'Ova fotografija je već priložena stavci.',limit:'Uz jednu stavku može najviše 10 fotografija.',storageDown:'Skladište fotografija trenutno nije dostupno. Pokušajte kasnije.',del:'Obriši fotografiju',delConfirm:'Obrisati ovu fotografiju?',close:'Zatvori',viewerAlt:'Fotografija pregleda',previewAlt:'Pregled',kb:'KB',mb:'MB'},
 en:{photoCam:'Take a photo',photoPick:'Upload photo',photos:'Photos',send:'Send',cancel:'Cancel',preparing:'Preparing photo…',uploading:'Uploading…',uploaded:'Photo saved',photoFail:'Could not send the photo. Please retry.',tooBig:'The photo is too large.',unsupported:'Unsupported format. Use JPEG, PNG or WebP.',heic:'The browser could not open this photo (maybe HEIC). Take a new photo with the camera or pick JPEG, PNG, WebP.',dup:'This photo is already attached to the item.',limit:'At most 10 photos per item.',storageDown:'Photo storage is unavailable right now. Please try later.',del:'Delete photo',delConfirm:'Delete this photo?',close:'Close',viewerAlt:'Inspection photo',previewAlt:'Preview',kb:'KB',mb:'MB'}
};
var KEY='yle.v1';
var st={lang:'ru',caseId:null,token:null,sessionId:null,data:null,view:'start',element:null,busy:false,bubble:null,flash:null,pending:null,photoMsg:null,viewer:null,overview:null,rpMsg:null,demoMsg:null,questions:null,qFail:false,qDraft:{text:'',itemId:'',priority:'normal',lang:''},qEdit:null,qEditText:'',qAnswering:null,aDraft:{},qMsg:null,aLang:{},qTarget:{},trEdit:null,trText:'',showIdx:0,showMode:'seller',script:'lat'};
try{var s=JSON.parse(localStorage.getItem(KEY)||'{}');if(s.lang)st.lang=s.lang;st.caseId=s.caseId||null;st.token=s.token||null;st.sessionId=s.sessionId||null;}catch(e){}
function persist(){try{localStorage.setItem(KEY,JSON.stringify({lang:st.lang,caseId:st.caseId,token:st.token,sessionId:st.sessionId}));}catch(e){}}
var TQ={
 ru:{questions:'Вопросы продавцу',qNote:'Ответы продавца это сведения со слов продавца. Они не проверены и не являются подтверждёнными фактами.',qNew:'Новый вопрос',qPlaceholder:'О чём спросить продавца?',qItem:'Пункт осмотра',qNoItem:'Без привязки к пункту',qPriority:'Важность',pr_low:'Низкая',pr_normal:'Обычная',pr_high:'Высокая',qAdd:'Добавить вопрос',qEmpty:'Вопросов пока нет. Запишите то, что хотите уточнить.',qs_open:'Без ответа',qs_answered:'Есть ответ',qs_no_answer:'Продавец не ответил',qAnswer:'Ответ продавца',qAnswerPlaceholder:'Что сказал продавец?',qSaveAnswer:'Сохранить ответ',qNoAnswerBtn:'Продавец не ответил',qEdit:'Изменить',qSave:'Сохранить',qCancel:'Отмена',qDelete:'Удалить',qDeleteConfirm:'Удалить этот вопрос? Записи об ответах останутся в истории кейса.',qClaim:'Со слов продавца, не проверено',qEarlier:'Прежние ответы',qBack:'К списку элементов',qLoadFail:'Не удалось загрузить вопросы. Остальной осмотр работает.',qSaveFail:'Не удалось сохранить. Попробуйте ещё раз.',qConflict:'Запись уже изменили. Список обновлён, повторите действие.',qInvalid:'Проверьте текст: он не должен быть пустым или слишком длинным.',qLink:'Вопрос продавцу',qOpenWord:'без ответа',qRetry:'Повторить',qLang:'Язык текста',qAnswerLang:'Язык ответа',l_ru:'русский',l_sr:'сербский',l_en:'английский',qTranslateSeller:'Перевести для продавца',qTranslateTo:'Перевести на',qTranslating:'Перевожу…',qTranslation:'Перевод',trMachine:'машинный перевод',trManual:'введён вручную',trMock:'тестовый перевод',trNote:'Перевод помогает понять текст, но не подтверждает, что ответ правдив.',trStale:'Текст изменили после перевода. Переведите заново.',trManualBtn:'Ввести перевод вручную',trEdit:'Исправить перевод',trNotConfigured:'Автоперевод пока не подключён. Перевод можно ввести вручную.',trUnavailable:'Сервис перевода сейчас недоступен. Попробуйте позже или введите перевод вручную.',trLimit:'Достигнут лимит переводов. Введите перевод вручную.',showSeller:'Показать продавцу',showBack:'Назад к осмотру',showOther:'Показать оригинал',showSerbian:'Показать по-сербски',showCyr:'Ћирилица',showLat:'Latinica',showNone:'Нет перевода на сербский. Переведите вопрос и вернитесь сюда.',showNoOther:'У этого вопроса нет перевода.',showPrev:'Предыдущий вопрос',showNext:'Следующий вопрос'},
 sr:{questions:'Pitanja za prodavca',qNote:'Odgovori prodavca su podaci sa reči prodavca. Nisu provereni i nisu potvrđene činjenice.',qNew:'Novo pitanje',qPlaceholder:'Šta želite da pitate prodavca?',qItem:'Stavka pregleda',qNoItem:'Bez veze sa stavkom',qPriority:'Važnost',pr_low:'Niska',pr_normal:'Uobičajena',pr_high:'Visoka',qAdd:'Dodaj pitanje',qEmpty:'Još nema pitanja. Zapišite šta želite da razjasnite.',qs_open:'Bez odgovora',qs_answered:'Ima odgovor',qs_no_answer:'Prodavac nije odgovorio',qAnswer:'Odgovor prodavca',qAnswerPlaceholder:'Šta je rekao prodavac?',qSaveAnswer:'Sačuvaj odgovor',qNoAnswerBtn:'Prodavac nije odgovorio',qEdit:'Izmeni',qSave:'Sačuvaj',qCancel:'Otkaži',qDelete:'Obriši',qDeleteConfirm:'Obrisati ovo pitanje? Zapisi o odgovorima ostaju u istoriji slučaja.',qClaim:'Prema prodavcu, nije provereno',qEarlier:'Raniji odgovori',qBack:'Nazad na elemente',qLoadFail:'Pitanja nije moguće učitati. Ostatak pregleda radi.',qSaveFail:'Čuvanje nije uspelo. Pokušajte ponovo.',qConflict:'Zapis je već izmenjen. Lista je osvežena, ponovite radnju.',qInvalid:'Proverite tekst: ne sme biti prazan ni predugačak.',qLink:'Pitanje za prodavca',qOpenWord:'bez odgovora',qRetry:'Pokušaj ponovo',qLang:'Jezik teksta',qAnswerLang:'Jezik odgovora',l_ru:'ruski',l_sr:'srpski',l_en:'engleski',qTranslateSeller:'Prevedi za prodavca',qTranslateTo:'Prevedi na',qTranslating:'Prevodim…',qTranslation:'Prevod',trMachine:'mašinski prevod',trManual:'ručno uneto',trMock:'probni prevod',trNote:'Prevod pomaže da se tekst razume, ali ne potvrđuje da je odgovor tačan.',trStale:'Tekst je izmenjen posle prevoda. Prevedite ponovo.',trManualBtn:'Unesi prevod ručno',trEdit:'Ispravi prevod',trNotConfigured:'Automatski prevod još nije uključen. Prevod možete uneti ručno.',trUnavailable:'Servis za prevod trenutno nije dostupan. Pokušajte kasnije ili unesite prevod ručno.',trLimit:'Dostignuto je ograničenje prevoda. Unesite prevod ručno.',showSeller:'Prikaži prodavcu',showBack:'Nazad na pregled',showOther:'Prikaži original',showSerbian:'Prikaži na srpskom',showCyr:'Ћирилица',showLat:'Latinica',showNone:'Nema prevoda na srpski. Prevedite pitanje i vratite se ovde.',showNoOther:'Ovo pitanje nema prevod.',showPrev:'Prethodno pitanje',showNext:'Sledeće pitanje'},
 en:{questions:'Seller questions',qNote:'The answers are what the seller said. They are not verified and are not confirmed facts.',qNew:'New question',qPlaceholder:'What do you want to ask the seller?',qItem:'Inspection item',qNoItem:'Not linked to an item',qPriority:'Priority',pr_low:'Low',pr_normal:'Normal',pr_high:'High',qAdd:'Add question',qEmpty:'No questions yet. Write down what you want to clarify.',qs_open:'No answer yet',qs_answered:'Answered',qs_no_answer:'Seller did not answer',qAnswer:'Seller answer',qAnswerPlaceholder:'What did the seller say?',qSaveAnswer:'Save answer',qNoAnswerBtn:'Seller did not answer',qEdit:'Edit',qSave:'Save',qCancel:'Cancel',qDelete:'Delete',qDeleteConfirm:'Delete this question? Answer records stay in the case history.',qClaim:'Seller claim, not verified',qEarlier:'Earlier answers',qBack:'Back to elements',qLoadFail:'Could not load the questions. The rest of the inspection works.',qSaveFail:'Could not save. Please retry.',qConflict:'The record was changed meanwhile. The list is refreshed, please repeat.',qInvalid:'Check the text: it must not be empty or too long.',qLink:'Seller question',qOpenWord:'unanswered',qRetry:'Retry',qLang:'Text language',qAnswerLang:'Answer language',l_ru:'Russian',l_sr:'Serbian',l_en:'English',qTranslateSeller:'Translate for the seller',qTranslateTo:'Translate to',qTranslating:'Translating…',qTranslation:'Translation',trMachine:'machine translation',trManual:'entered by hand',trMock:'test translation',trNote:'A translation helps to understand the text. It does not confirm that the answer is true.',trStale:'The text was edited after it was translated. Translate again.',trManualBtn:'Enter translation by hand',trEdit:'Correct translation',trNotConfigured:'Automatic translation is not connected yet. You can enter the translation by hand.',trUnavailable:'The translation service is unavailable right now. Try later or enter the translation by hand.',trLimit:'The translation limit is reached. Enter the translation by hand.',showSeller:'Show to the seller',showBack:'Back to the inspection',showOther:'Show original',showSerbian:'Show in Serbian',showCyr:'Ћирилица',showLat:'Latinica',showNone:'No Serbian translation yet. Translate the question and come back.',showNoOther:'This question has no translation.',showPrev:'Previous question',showNext:'Next question'}
};
var TO={
 ru:{demoBusy:'Сейчас создано слишком много демо-дел. Попробуйте позже.',demoOff:'Демо здесь недоступно.',demoFail:'Не удалось открыть демо. Попробуйте ещё раз.',rpTitle:'Протокол осмотра',rpNote:'Протокол собирается из записей этого осмотра. Сейчас он только на английском.',rpOpen:'Открыть протокол',rpPdf:'Скачать PDF',rpMaking:'Готовлю протокол…',rpDone:'Протокол готов.',rpFail:'Не удалось подготовить протокол. Попробуйте ещё раз.',ovDemoApt:'Открыть демонстрационную квартиру',ovTitle:'Что мы узнали',ovNote:'Сводка по присланным материалам. Это не осмотр и не заключение. Тексты объявления и продавца — непроверенные заявления.',ov_confirmed:'подтверждено',ov_reported:'со слов',ov_inferred:'вывод',ov_unknown:'неизвестно',ov_characteristics:'Что известно',ov_uncertain:'Заявлено, но не проверено',ov_contradictions:'Противоречия',ov_missing:'Чего не хватает до покупки',ov_focus:'На что посмотреть',ov_next:'Следующие шаги',ov_unsupported:'Не обработано',ovSrc:'Источник',ovGen:'Сформировано'},
 sr:{demoBusy:'Trenutno je napravljeno previše demo slučajeva. Pokušajte kasnije.',demoOff:'Demo ovde nije dostupan.',demoFail:'Demo nije moguće otvoriti. Pokušajte ponovo.',rpTitle:'Zapisnik pregleda',rpNote:'Zapisnik se pravi iz beležaka ovog pregleda. Za sada je samo na engleskom.',rpOpen:'Otvori zapisnik',rpPdf:'Preuzmi PDF',rpMaking:'Pripremam zapisnik…',rpDone:'Zapisnik je spreman.',rpFail:'Zapisnik nije moguće pripremiti. Pokušajte ponovo.',ovDemoApt:'Otvori demo stan',ovTitle:'Šta smo saznali',ovNote:'Sažetak dostavljenih materijala. Ovo nije pregled ni nalaz. Tekst oglasa i reči prodavca su neprovereni navodi.',ov_confirmed:'potvrđeno',ov_reported:'prema navodima',ov_inferred:'zaključak',ov_unknown:'nepoznato',ov_characteristics:'Šta je poznato',ov_uncertain:'Navedeno, ali nije provereno',ov_contradictions:'Protivrečnosti',ov_missing:'Šta nedostaje pre kupovine',ov_focus:'Na šta obratiti pažnju',ov_next:'Sledeći koraci',ov_unsupported:'Nije obrađeno',ovSrc:'Izvor',ovGen:'Generisano'},
 en:{demoBusy:'Too many demo cases were created just now. Please try later.',demoOff:'The demo is not available here.',demoFail:'Could not open the demo. Please retry.',rpTitle:'Inspection protocol',rpNote:'The protocol is built from the notes of this inspection. English only for now.',rpOpen:'Open protocol',rpPdf:'Download PDF',rpMaking:'Preparing the protocol…',rpDone:'Protocol ready.',rpFail:'Could not prepare the protocol. Please retry.',ovDemoApt:'Open the demo apartment',ovTitle:'What we learned',ovNote:'Summary of the supplied material. Not an inspection or an opinion. Listing and seller texts are unverified claims.',ov_confirmed:'confirmed',ov_reported:'reported',ov_inferred:'inferred',ov_unknown:'unknown',ov_characteristics:'What is known',ov_uncertain:'Claimed, not verified',ov_contradictions:'Contradictions',ov_missing:'Missing before purchase',ov_focus:'What to look at',ov_next:'Next steps',ov_unsupported:'Not processed',ovSrc:'Source',ovGen:'Generated by'}
};
// K-016: sign-in, portfolio and account texts. No technical token is ever shown or asked for.
var TA={
 ru:{acTitle:'Вход или регистрация',acWhy:'Нужен только email. Мы пришлём ссылку для входа, пароль не нужен. Новый адрес — новый аккаунт.',acEmail:'Email',acSend:'Получить ссылку для входа',acSent:'Если адрес верный, письмо со ссылкой уже отправлено. Ссылка действует 15 минут и работает один раз. Ссылка потерялась — запросите новую.',acBadEmail:'Проверьте адрес email.',acBusy:'Слишком много попыток. Попробуйте позже.',acFail:'Не получилось. Попробуйте ещё раз.',acLinkBad:'Ссылка недействительна или устарела. Запросите новую.',acPrivacy:'Условия использования и политика конфиденциальности ещё готовятся. Не загружайте чужие документы и лишние личные данные.',pfTitle:'Мои объекты',pfEmpty:'Пока пусто. Начните новое исследование.',pfNew:'Новое исследование',pfNewNote:'Добавьте свои материалы или подготовленный пример. Тип объекта система определит сама.',pfApt:'Пример материалов: квартира',pfHouse:'Пример материалов: дом',pfBack:'← Мои объекты',pfFail:'Не удалось создать исследование. Попробуйте ещё раз.',pfOpenFail:'Не удалось открыть объект.',acAccount:'Аккаунт',acSince:'С нами с',acExport:'Скачать мои данные (JSON)',acDelete:'Запросить удаление аккаунта',acDelConfirm:'Отправить запрос на удаление аккаунта? Удаление выполняется вручную после проверки.',acDelDone:'Запрос записан. Удаление выполняется вручную после проверки, пока не автоматически.',acSignOut:'Выйти',t_house:'Дом',t_apartment:'Квартира',t_other:'Объект'},
 sr:{acTitle:'Prijava ili registracija',acWhy:'Potreban je samo email. Poslaćemo link za prijavu, lozinka nije potrebna. Nova adresa — novi nalog.',acEmail:'Email',acSend:'Pošalji link za prijavu',acSent:'Ako je adresa ispravna, poruka sa linkom je poslata. Link važi 15 minuta i radi jednom. Izgubili ste link — zatražite novi.',acBadEmail:'Proverite email adresu.',acBusy:'Previše pokušaja. Pokušajte kasnije.',acFail:'Nije uspelo. Pokušajte ponovo.',acLinkBad:'Link nije važeći ili je istekao. Zatražite novi.',acPrivacy:'Uslovi korišćenja i politika privatnosti su još u pripremi. Ne otpremajte tuđa dokumenta i suvišne lične podatke.',pfTitle:'Moje nekretnine',pfEmpty:'Još ništa. Započnite novo istraživanje.',pfNew:'Novo istraživanje',pfNewNote:'Dodajte svoje materijale ili pripremljeni primer. Tip nekretnine sistem određuje sam.',pfApt:'Primer materijala: stan',pfHouse:'Primer materijala: kuća',pfBack:'← Moje nekretnine',pfFail:'Istraživanje nije napravljeno. Pokušajte ponovo.',pfOpenFail:'Nekretnina nije otvorena.',acAccount:'Nalog',acSince:'Sa nama od',acExport:'Preuzmi moje podatke (JSON)',acDelete:'Zatraži brisanje naloga',acDelConfirm:'Poslati zahtev za brisanje naloga? Brisanje se radi ručno posle provere.',acDelDone:'Zahtev je zabeležen. Brisanje se radi ručno posle provere, još ne automatski.',acSignOut:'Odjava',t_house:'Kuća',t_apartment:'Stan',t_other:'Nekretnina'},
 en:{acTitle:'Sign in or create an account',acWhy:'Only an email is needed. We send a sign-in link; no password. A new address creates a new account.',acEmail:'Email',acSend:'Send me a sign-in link',acSent:'If the address is valid, an email with a link is on its way. The link works once for 15 minutes. Lost it? Ask for a new one.',acBadEmail:'Please check the email address.',acBusy:'Too many attempts. Please try later.',acFail:'That did not work. Please try again.',acLinkBad:'The link is invalid or expired. Ask for a new one.',acPrivacy:'Terms of use and the privacy policy are still being prepared. Do not upload other people\u2019s documents or extra personal data.',pfTitle:'My properties',pfEmpty:'Nothing yet. Start a new research.',pfNew:'New research',pfNewNote:'Add your own materials or a prepared sample. The system works out the property type itself.',pfApt:'Sample materials: apartment',pfHouse:'Sample materials: house',pfBack:'← My properties',pfFail:'Could not create the research. Please retry.',pfOpenFail:'Could not open the property.',acAccount:'Account',acSince:'Member since',acExport:'Download my data (JSON)',acDelete:'Request account deletion',acDelConfirm:'Send a request to delete your account? Deletion is done manually after a check.',acDelDone:'Request recorded. Deletion is done manually after a check; not automatic yet.',acSignOut:'Sign out',t_house:'House',t_apartment:'Apartment',t_other:'Property'}
};
// K-017: materials and analysis texts (RU/SR/EN; Hebrew UI is not built yet).
var TM={
 ru:{mTitle:'Материалы об объекте',mAddTo:'Добавить материалы к объекту',mIntro:'Добавьте описание, документы PDF или фото. Тип объекта система определит сама.',mText:'Текст объявления или заметки',mRole:'Чей это текст',r_listing:'Объявление / агент',r_seller:'Слова продавца',r_official:'Официальный документ (реестр, кадастр)',mAddText:'Добавить текст',mFile:'Файл: PDF, JPEG, PNG или WebP, до 3 МБ',mUrl:'Ссылка на объявление',mAddUrl:'Добавить ссылку',mSampleApt:'Пример материалов: квартира',mSampleHouse:'Пример материалов: дом',mList:'Добавлено',mNone:'Пока ничего не добавлено.',mRemove:'Убрать',mRun:'Проанализировать',mBusy:'Анализирую материалы… Это может занять до минуты.',mPrivacy:'Перед анализом мы скрываем email, телефоны и номера документов. Фото и ссылки не отправляются в AI. Оригиналы хранятся приватно.',mNotEnough:'Пока не хватает сведений: тип объекта или площадь неизвестны. Добавьте материалы. Ничего не сохранено.',mTooBig:'Слишком большой файл или запрос (до 3 МБ на файл, до 4 МБ всего).',mBadFile:'Этот файл не подходит. Можно PDF, JPEG, PNG или WebP.',mNoStore:'Хранилище файлов сейчас недоступно. Текст можно добавить.',mFail:'Анализ не удался. Попробуйте ещё раз.',mEmpty:'Добавьте хотя бы один материал.',mReadFail:'Не удалось прочитать файл.',m_text:'Текст',m_pdf:'PDF',m_image:'Фото',m_url:'Ссылка',m_sample:'Пример',aiUsed:'Анализ выполнен AI',aiRules:'Анализ по правилам (не AI)',ai_not_configured:'AI не подключён.',ai_failed:'AI сейчас недоступен, показан результат по правилам. Можно повторить позже.',ai_limit_reached:'Дневной лимит AI исчерпан, показан результат по правилам.',ai_used:'',aiMasked:'Скрыто перед анализом',aiNotSent:'Не отправлено в AI',ov_ai_risks:'Возможные риски (вывод AI, не осмотр)',ov_ai_questions:'Вопросы продавцу (предложение AI)',ov_ai_directions:'Что проверить на осмотре (предложение AI)',ov_unconfirmed:'без подтверждения',ovAddMat:'Добавить материалы и пересчитать',ovInspect:'Перейти к осмотру',mRerun:'Пересчитать анализ'},
 sr:{mTitle:'Materijali o nekretnini',mAddTo:'Dodaj materijale nekretnini',mIntro:'Dodajte opis, PDF dokumenta ili fotografije. Tip nekretnine sistem određuje sam.',mText:'Tekst oglasa ili beleške',mRole:'Čiji je ovo tekst',r_listing:'Oglas / agent',r_seller:'Reči prodavca',r_official:'Zvaničan dokument (katastar, registar)',mAddText:'Dodaj tekst',mFile:'Fajl: PDF, JPEG, PNG ili WebP, do 3 MB',mUrl:'Link oglasa',mAddUrl:'Dodaj link',mSampleApt:'Primer materijala: stan',mSampleHouse:'Primer materijala: kuća',mList:'Dodato',mNone:'Još ništa nije dodato.',mRemove:'Ukloni',mRun:'Analiziraj',mBusy:'Analiziram materijale… Može trajati do jednog minuta.',mPrivacy:'Pre analize skrivamo email, telefone i brojeve dokumenata. Fotografije i linkovi se ne šalju AI-ju. Originali se čuvaju privatno.',mNotEnough:'Još nema dovoljno podataka: tip nekretnine ili površina nisu poznati. Dodajte materijale. Ništa nije sačuvano.',mTooBig:'Fajl ili zahtev je prevelik (do 3 MB po fajlu, do 4 MB ukupno).',mBadFile:'Ovaj fajl nije podržan. Može PDF, JPEG, PNG ili WebP.',mNoStore:'Skladište fajlova trenutno nije dostupno. Tekst možete dodati.',mFail:'Analiza nije uspela. Pokušajte ponovo.',mEmpty:'Dodajte bar jedan materijal.',mReadFail:'Fajl nije moguće pročitati.',m_text:'Tekst',m_pdf:'PDF',m_image:'Fotografija',m_url:'Link',m_sample:'Primer',aiUsed:'Analizu je uradio AI',aiRules:'Analiza po pravilima (nije AI)',ai_not_configured:'AI nije povezan.',ai_failed:'AI trenutno nije dostupan, prikazan je rezultat po pravilima. Pokušajte kasnije.',ai_limit_reached:'Dnevni AI limit je potrošen, prikazan je rezultat po pravilima.',ai_used:'',aiMasked:'Skriveno pre analize',aiNotSent:'Nije poslato AI-ju',ov_ai_risks:'Mogući rizici (zaključak AI, nije pregled)',ov_ai_questions:'Pitanja za prodavca (predlog AI)',ov_ai_directions:'Šta proveriti na pregledu (predlog AI)',ov_unconfirmed:'bez potvrde',ovAddMat:'Dodaj materijale i ponovi analizu',ovInspect:'Idi na pregled',mRerun:'Ponovi analizu'},
 en:{mTitle:'Materials about the property',mAddTo:'Add materials to this property',mIntro:'Add a description, PDF documents or photos. The system works out the property type itself.',mText:'Listing text or notes',mRole:'Whose text is it',r_listing:'Listing / agent',r_seller:'Seller\u2019s words',r_official:'Official document (register, cadastre)',mAddText:'Add text',mFile:'File: PDF, JPEG, PNG or WebP, up to 3 MB',mUrl:'Listing link',mAddUrl:'Add link',mSampleApt:'Sample materials: apartment',mSampleHouse:'Sample materials: house',mList:'Added',mNone:'Nothing added yet.',mRemove:'Remove',mRun:'Analyse',mBusy:'Analysing the materials… This can take up to a minute.',mPrivacy:'Before the analysis we hide e-mails, phone numbers and document numbers. Photos and links are not sent to the AI. Originals are stored privately.',mNotEnough:'Not enough information yet: the property type or area is unknown. Add materials. Nothing was saved.',mTooBig:'The file or request is too large (3 MB per file, 4 MB in total).',mBadFile:'This file is not supported. Use PDF, JPEG, PNG or WebP.',mNoStore:'File storage is not available right now. You can still add text.',mFail:'The analysis failed. Please try again.',mEmpty:'Add at least one material.',mReadFail:'Could not read the file.',m_text:'Text',m_pdf:'PDF',m_image:'Photo',m_url:'Link',m_sample:'Sample',aiUsed:'Analysed by AI',aiRules:'Analysed by rules (not AI)',ai_not_configured:'AI is not connected.',ai_failed:'AI is not available right now; the rules result is shown. Try again later.',ai_limit_reached:'The daily AI limit is used up; the rules result is shown.',ai_used:'',aiMasked:'Hidden before the analysis',aiNotSent:'Not sent to the AI',ov_ai_risks:'Possible risks (AI inference, not an inspection)',ov_ai_questions:'Questions for the seller (AI suggestion)',ov_ai_directions:'What to check at the visit (AI suggestion)',ov_unconfirmed:'not confirmed',ovAddMat:'Add materials and analyse again',ovInspect:'Go to the inspection',mRerun:'Analyse again'}
};
function t(k){return (TM[st.lang]&&TM[st.lang][k])||(TA[st.lang]&&TA[st.lang][k])||(TO[st.lang]&&TO[st.lang][k])||(TQ[st.lang]&&TQ[st.lang][k])||(TP[st.lang]&&TP[st.lang][k])||T[st.lang][k]||k;}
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
 await Promise.all([loadQuestions(),loadOverview()]);
}
async function loadQuestions(){
 try{st.questions=await qApi('GET','?case_id='+encodeURIComponent(st.caseId));st.qFail=false;}
 catch(e){st.questions=null;st.qFail=true;} // the inspection itself keeps working without questions
}
async function getReport(format){
 st.rpMsg={text:t('rpMaking'),err:false};render();
 try{
  var r=await fetch('/api/report?id='+encodeURIComponent(st.caseId)+'&format='+format+'&lang=en',{headers:{'x-case-token':st.token||''}});
  if(!r.ok)throw new Error('HTTP '+r.status);
  var u=URL.createObjectURL(await r.blob());
  if(format==='pdf'){var a=document.createElement('a');a.href=u;a.download='inspection-protocol.pdf';document.body.append(a);a.click();a.remove();}
  else window.open(u,'_blank','noopener');
  setTimeout(function(){URL.revokeObjectURL(u);},60000);
  st.rpMsg={text:t('rpDone'),err:false};
 }catch(e){st.rpMsg={text:t('rpFail'),err:true};}
 render();
}
async function loadOverview(){
 try{st.overview=await api('GET','?id='+encodeURIComponent(st.caseId)+'&action=overview');}catch(e){st.overview=null;} // older cases have none
}
async function openDemo(kind){
 st.busy=true;st.demoMsg=null;render();
 try{
  // Public demo: no server token. The server answers with this case's own access token only.
  var r=await fetch('/api/case?action=demo',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({fixture:kind==='apartment'?'apartment':'house',lang:st.lang})});
  var c=null;try{c=await r.json();}catch(e){}
  if(!r.ok){var er=new Error('HTTP '+r.status);er.status=r.status;throw er;}
  st.overview=c.overview||null;
  st.caseId=c.case.id;st.token=c.accessToken;
  var s=await api('POST','?id='+st.caseId+'&action=session',{lang:st.lang});
  st.sessionId=s.id;
  await api('POST','?action=seed&session_id='+s.id);
  persist();await load();say('start');st.view='elements';
 }catch(e){st.bubble=null;st.demoMsg=e&&e.status===429?t('demoBusy'):e&&e.status===403?t('demoOff'):t('demoFail');}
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
var MAXPX=2048,MAXSEND=3500000,blobUrls={};
function loadImg(file){return new Promise(function(res,rej){var u=URL.createObjectURL(file),i=new Image();i.onload=function(){URL.revokeObjectURL(u);res(i);};i.onerror=function(){URL.revokeObjectURL(u);rej(new Error('decode'));};i.src=u;});}
async function defaultCompress(file){
 var src;try{src=await createImageBitmap(file);}catch(e){src=await loadImg(file);}
 var w=src.width||src.naturalWidth,h=src.height||src.naturalHeight;if(!w||!h)throw new Error('decode');
 var scale=Math.min(1,MAXPX/Math.max(w,h)),blob=null;
 for(var round=0;round<4;round++){
  var cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale)),c=document.createElement('canvas');c.width=cw;c.height=ch;
  var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cw,ch);x.drawImage(src,0,0,cw,ch);
  blob=await new Promise(function(r){c.toBlob(r,'image/jpeg',round<2?0.85:0.7);});
  if(blob&&blob.size<=MAXSEND)return blob;scale*=0.75;
 }
 throw new Error('toobig');
}
function compress(file){return window.yleCompress?window.yleCompress(file):defaultCompress(file);}
function sizeText(n){return n>=1048576?(n/1048576).toFixed(1)+' '+t('mb'):Math.max(1,Math.round(n/1024))+' '+t('kb');}
function photoError(status,msg){
 if(status===413)return t('tooBig');
 if(status===415)return /HEIC/.test(msg||'')?t('heic'):t('unsupported');
 if(status===409)return /at most/.test(msg||'')?t('limit'):t('dup');
 if(status===503)return t('storageDown');
 return t('photoFail');
}
async function onFile(item,file){
 if(!file)return;
 st.photoMsg=null;st.pending={itemId:item.id,busy:'prep'};render();
 try{
  var blob=await compress(file);
  st.pending={itemId:item.id,blob:blob,url:URL.createObjectURL(blob),name:file.name||'photo'};
 }catch(e){
  st.pending=null;st.photoMsg={id:item.id,text:e&&e.message==='toobig'?t('tooBig'):t('heic'),err:true};
 }
 render();
}
async function sendPhoto(item){
 var p=st.pending;if(!p||!p.blob)return;
 p.busy='send';st.photoMsg=null;render();
 try{
  var r=await fetch('/api/evidence?item_id='+encodeURIComponent(item.id),{method:'POST',headers:{'x-case-token':st.token||'','content-type':'image/jpeg','x-captured-at':new Date().toISOString()},body:p.blob});
  var j=null;try{j=await r.json();}catch(e){}
  if(!r.ok){st.photoMsg={id:item.id,text:photoError(r.status,j&&j.error),err:true};p.busy=null;render();return;}
  st.data.evidence=(st.data.evidence||[]).concat([j]);
  blobUrls[j.id]=p.url;
  st.pending=null;st.photoMsg={id:item.id,text:t('uploaded'),err:false};say('photo');
 }catch(e){st.photoMsg={id:item.id,text:t('photoFail'),err:true};p.busy=null;}
 render();
}
function cancelPhoto(){if(st.pending&&st.pending.url)URL.revokeObjectURL(st.pending.url);st.pending=null;render();}
async function photoUrl(id){
 if(blobUrls[id])return blobUrls[id];
 var r=await fetch('/api/evidence?id='+encodeURIComponent(id),{headers:{'x-case-token':st.token||''}});
 if(!r.ok)throw new Error('HTTP '+r.status);
 blobUrls[id]=URL.createObjectURL(await r.blob());return blobUrls[id];
}
async function deletePhoto(id){
 if(!confirm(t('delConfirm')))return;
 try{
  var r=await fetch('/api/evidence?id='+encodeURIComponent(id),{method:'DELETE',headers:{'x-case-token':st.token||''}});
  if(!r.ok)throw new Error('HTTP '+r.status);
  st.data.evidence=(st.data.evidence||[]).filter(function(e){return e.id!==id;});
  if(blobUrls[id]){URL.revokeObjectURL(blobUrls[id]);delete blobUrls[id];}
  st.viewer=null;say('photo_deleted');
 }catch(e){alert(t('photoFail'));}
 render();
}
function fileButton(item,key,capture){
 var inp=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp,image/heic,image/heif','aria-label':t(key)});
 if(capture)inp.setAttribute('capture','environment');
 inp.addEventListener('change',function(){onFile(item,inp.files&&inp.files[0]);});
 return el('label',{class:'pbtn'},[document.createTextNode(t(key)),inp]);
}
function photoBlock(item){
 var box=el('div',{class:'photos'});
 var list=(st.data.evidence||[]).filter(function(e){return e.itemId===item.id;});
 if(list.length){
  var th=el('div',{class:'thumbs'});
  list.forEach(function(e){
   var img=el('img',{alt:t('viewerAlt'),loading:'lazy'});
   var b=el('button',{class:'thumb',type:'button','aria-label':t('viewerAlt'),onclick:function(){st.viewer=e.id;render();}},[img]);
   photoUrl(e.id).then(function(u){img.src=u;}).catch(function(){b.append(document.createTextNode('!'));});
   th.append(b);
  });
  box.append(th);
 }
 var p=st.pending&&st.pending.itemId===item.id?st.pending:null;
 if(p&&p.busy==='prep')box.append(el('p',{class:'small',text:t('preparing')}));
 else if(p&&p.blob){
  box.append(el('div',{class:'preview'},[el('img',{src:p.url,alt:t('previewAlt')}),el('p',{class:'small',text:sizeText(p.blob.size)})]));
  var bar=el('div',{});
  var send=el('button',{class:'primary',type:'button',text:p.busy==='send'?t('uploading'):t('send'),onclick:function(){sendPhoto(item);}});
  if(p.busy==='send')send.disabled=true;
  bar.append(send,el('button',{class:'link',type:'button',text:t('cancel'),onclick:cancelPhoto}));
  box.append(bar);
 }else{
  box.append(fileButton(item,'photoCam',true),fileButton(item,'photoPick',false));
 }
 if(st.photoMsg&&st.photoMsg.id===item.id)box.append(el('div',{class:'saved'+(st.photoMsg.err?' err':''),role:'status',text:st.photoMsg.text}));
 return box;
}
function viewerEl(){
 var id=st.viewer;if(!id)return null;
 var img=el('img',{alt:t('viewerAlt')}),holder=el('div',{class:'img'},[img]);
 photoUrl(id).then(function(u){img.src=u;}).catch(function(){holder.textContent='!';});
 var bar=el('div',{class:'bar'},[
  el('button',{type:'button',class:'danger',text:t('del'),onclick:function(){deletePhoto(id);}}),
  el('button',{type:'button',text:t('close'),onclick:function(){st.viewer=null;render();}})
 ]);
 return el('div',{class:'viewer',role:'dialog','aria-modal':'true','aria-label':t('viewerAlt')},[holder,bar]);
}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&st.viewer){st.viewer=null;render();}});
async function qApi(method,qs,body){
 var r=await fetch('/api/questions'+qs,{method:method,headers:{'x-case-token':st.token||'','content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 var j=null;try{j=await r.json();}catch(e){}
 if(!r.ok){var e=new Error((j&&j.error)||('HTTP '+r.status));e.status=r.status;throw e;}
 return j;
}
function qError(e){
 if(e.message==='translation_not_configured')return t('trNotConfigured');
 if(e.message==='translation_unavailable')return t('trUnavailable');
 if(e.message==='translation_limit')return t('trLimit');
 if(e.status===409)return t('qConflict');if(e.status===400)return t('qInvalid');return t('qSaveFail');}
function qReplace(v){st.questions=(st.questions||[]).map(function(q){return q.id===v.id?v:q;});}
async function qRun(id,fn){
 st.qMsg=null;
 try{await fn();}catch(e){st.qMsg={id:id,text:qError(e),err:true};if(e.status===409||e.status===404)await loadQuestions();}
 render();
}
function itemTitle(itemId){var it=((st.data&&st.data.checklist)||[]).filter(function(i){return i.id===itemId;})[0];return it?lt(it,'title'):'';}
function openCount(){return (st.questions||[]).filter(function(q){return q.status!=='answered';}).length;}
function invalid(){var e=new Error('invalid');e.status=400;return e;}
function selectEl(label,options,value,onchange){
 var sel=el('select',{'aria-label':label});
 options.forEach(function(o){sel.append(el('option',{value:o[0],text:o[1]}));});
 sel.value=value;sel.addEventListener('change',function(){onchange(sel.value);});return sel;
}
function trFor(q,answerId,target){
 var found=null;(q.translations||[]).forEach(function(x){if((x.answerId||null)===(answerId||null)&&x.targetLang===target)found=x;});return found;
}
function defaultTarget(lang){return lang==='sr'?'ru':'sr';}
function langOptions(except){return ['ru','sr','en'].filter(function(l){return l!==except;}).map(function(l){return [l,t('l_'+l)];});}
async function doTranslate(q,aid,target){
 st.qMsg={id:q.id,text:t('qTranslating'),err:false};render();
 try{qReplace(await qApi('POST','?id='+q.id+'&action=translate',{to:target,answer_id:aid}));st.qMsg=null;}
 catch(e){st.qMsg={id:q.id,text:qError(e),err:true};if(e.status===409||e.status===404)await loadQuestions();}
 render();
}
function trBlock(q,answer){
 var aid=answer?answer.id:null,subj=answer?answer.lang:q.lang,key=aid||q.id;
 var target=st.qTarget[key]||defaultTarget(subj);if(target===subj)target=defaultTarget(subj);
 var box=el('div',{class:'tr'});
 var cur=trFor(q,aid,target);
 if(cur){
  var origin=cur.origin==='manual'?t('trManual'):(cur.provider==='mock'?t('trMock'):t('trMachine'));
  box.append(el('div',{class:'trmeta',text:t('qTranslation')+' → '+t('l_'+target)+' · '+origin}));
  var tx=el('div',{class:'trtext',text:cur.text});tx.setAttribute('lang',target);box.append(tx);
  if(cur.stale)box.append(el('div',{class:'stale',role:'status',text:t('trStale')}));
  if(answer)box.append(el('div',{class:'trmeta',text:t('trNote')}));
 }
 if(st.trEdit===key+':'+target){
  var ta=el('textarea',{maxlength:'4000','aria-label':t('trEdit')});ta.value=st.trText;ta.addEventListener('input',function(){st.trText=ta.value;});
  box.append(ta,el('div',{class:'trrow'},[
   el('button',{class:'primary',type:'button',text:t('qSave'),onclick:function(){qRun(q.id,async function(){
    var text=st.trText.trim();if(!text)throw invalid();
    qReplace(await qApi('POST','?id='+q.id+'&action=set_translation',{to:target,text:text,answer_id:aid}));st.trEdit=null;});}}),
   el('button',{class:'sec',type:'button',text:t('qCancel'),onclick:function(){st.trEdit=null;render();}})
  ]));
  return box;
 }
 var row=el('div',{class:'trrow'});
 row.append(selectEl(t('qTranslateTo'),langOptions(subj),target,function(v){st.qTarget[key]=v;render();}));
 var label=(target==='sr'&&!answer)?t('qTranslateSeller'):t('qTranslateTo')+' '+t('l_'+target);
 row.append(el('button',{class:'sec','data-tr':'auto',type:'button',text:label,onclick:function(){doTranslate(q,aid,target);}}));
 row.append(el('button',{class:'sec','data-tr':'manual',type:'button',text:cur?t('trEdit'):t('trManualBtn'),onclick:function(){st.trEdit=key+':'+target;st.trText=cur?cur.text:'';render();}}));
 box.append(row);
 return box;
}
function serbianTextOf(q){return q.lang==='sr'?q.text:(trFor(q,null,'sr')||{}).text;}
function otherTextOf(q){if(q.lang!=='sr')return q.text;var x=trFor(q,null,'ru')||trFor(q,null,'en');return x?x.text:undefined;}
function showScreen(){
 var list=st.questions||[],q=list[st.showIdx];
 var wrap=el('div',{class:'show'});
 var bar=el('div',{class:'showbar'},[el('button',{type:'button','data-show':'back',text:t('showBack'),onclick:function(){st.view='questions';render();window.scrollTo(0,0);}})]);
 wrap.append(bar);
 if(!q){wrap.append(el('div',{class:'showtext none',text:t('qEmpty')}));return wrap;}
 var seller=st.showMode!=='other',txt=seller?serbianTextOf(q):otherTextOf(q);
 bar.append(el('button',{type:'button','data-show':'toggle',text:seller?t('showOther'):t('showSerbian'),onclick:function(){st.showMode=seller?'other':'seller';render();}}));
 if(seller&&txt)bar.append(el('button',{type:'button','data-show':'script',text:st.script==='cyr'?t('showLat'):t('showCyr'),onclick:function(){st.script=st.script==='cyr'?'lat':'cyr';render();}}));
 var shown=txt?(seller?(st.script==='cyr'?toCyr(txt):toLat(txt)):txt):(seller?t('showNone'):t('showNoOther'));
 var big=el('div',{class:'showtext'+(txt?'':' none'),'data-show':'text',text:shown});
 if(txt)big.setAttribute('lang',seller?'sr':(q.lang==='sr'?'ru':q.lang));
 wrap.append(big);
 var nav=el('div',{class:'shownav'});
 nav.append(el('button',{type:'button','aria-label':t('showPrev'),'data-show':'prev',text:'‹',onclick:function(){st.showIdx=(st.showIdx+list.length-1)%list.length;render();}}));
 nav.append(el('span',{class:'small',text:(st.showIdx+1)+' / '+list.length}));
 nav.append(el('button',{type:'button','aria-label':t('showNext'),'data-show':'next',text:'›',onclick:function(){st.showIdx=(st.showIdx+1)%list.length;render();}}));
 wrap.append(nav);
 return wrap;
}
function questionCard(q){
 var card=el('div',{class:'card'});
 var tags=el('div',{});
 tags.append(el('span',{class:'tag'+(q.status==='answered'?'':' unknown'),text:t('qs_'+q.status)}));
 tags.append(document.createTextNode(' '),el('span',{class:'tag'+(q.priority==='high'?' hi':''),text:t('pr_'+q.priority)}));
 if(q.itemId&&itemTitle(q.itemId))tags.append(document.createTextNode(' '),el('span',{class:'tag',text:itemTitle(q.itemId)}));
 card.append(tags);
 if(st.qEdit===q.id){
  var ta=el('textarea',{maxlength:'1000','aria-label':t('qEdit')});ta.value=st.qEditText;
  ta.addEventListener('input',function(){st.qEditText=ta.value;});
  card.append(ta,el('div',{class:'qrow'},[
   el('button',{class:'primary',type:'button',text:t('qSave'),onclick:function(){qRun(q.id,async function(){
    var text=st.qEditText.trim();if(!text)throw invalid();
    qReplace(await qApi('PATCH','?id='+q.id,{text:text,expected_version:q.version}));st.qEdit=null;});}}),
   el('button',{class:'sec',type:'button',text:t('qCancel'),onclick:function(){st.qEdit=null;render();}})
  ]));
 }else{
  card.append(el('p',{class:'qtext',text:q.text}),trBlock(q,null));
  card.append(el('div',{class:'trrow'},[el('button',{class:'sec','data-show':'open',type:'button',text:t('showSeller'),onclick:function(){
   st.showIdx=Math.max(0,(st.questions||[]).indexOf(q));st.showMode='seller';st.view='show';render();window.scrollTo(0,0);}})]));
 }
 if(q.answers.length){
  var last=q.answers[q.answers.length-1];
  card.append(el('span',{class:'claim',text:t('qClaim')}),el('div',{class:'ans',text:last.text}),trBlock(q,last));
  if(q.answers.length>1){
   var det=el('details',{},[el('summary',{text:t('qEarlier')+' ('+(q.answers.length-1)+')'})]);
   q.answers.slice(0,-1).reverse().forEach(function(a){
    det.append(el('div',{class:'ans',text:a.text}));
    var old=(q.translations||[]).filter(function(x){return x.answerId===a.id;}).pop();
    if(old)det.append(el('div',{class:'trmeta',text:t('qTranslation')+' → '+t('l_'+old.targetLang)+': '+old.text}));
   });
   card.append(det);
  }
 }else if(q.status==='no_answer')card.append(el('p',{class:'small',text:t('qs_no_answer')}));
 if(st.qAnswering===q.id){
  var at=el('textarea',{maxlength:'2000',placeholder:t('qAnswerPlaceholder'),'aria-label':t('qAnswer')});at.value=st.aDraft[q.id]||'';
  at.addEventListener('input',function(){st.aDraft[q.id]=at.value;});
  card.append(at,selectEl(t('qAnswerLang'),[['sr',t('l_sr')],['ru',t('l_ru')],['en',t('l_en')]],st.aLang[q.id]||'sr',function(v){st.aLang[q.id]=v;}),el('div',{class:'qrow'},[
   el('button',{class:'primary',type:'button',text:t('qSaveAnswer'),onclick:function(){qRun(q.id,async function(){
    var text=(st.aDraft[q.id]||'').trim();if(!text)throw invalid();
    qReplace(await qApi('POST','?id='+q.id+'&action=answer',{text:text,lang:st.aLang[q.id]||'sr',source:'typed',expected_version:q.version}));
    st.aDraft[q.id]='';st.qAnswering=null;say('answer');});}}),
   el('button',{class:'sec',type:'button',text:t('qCancel'),onclick:function(){st.qAnswering=null;render();}})
  ]));
 }else if(st.qEdit!==q.id){
  var row=el('div',{class:'qrow'});
  row.append(el('button',{class:'sec',type:'button',text:t('qAnswer'),onclick:function(){st.qAnswering=q.id;render();}}));
  if(q.status!=='no_answer')row.append(el('button',{class:'sec',type:'button',text:t('qNoAnswerBtn'),onclick:function(){qRun(q.id,async function(){qReplace(await qApi('POST','?id='+q.id+'&action=no_answer',{expected_version:q.version}));});}}));
  row.append(el('button',{class:'sec',type:'button',text:t('qEdit'),onclick:function(){st.qEdit=q.id;st.qEditText=q.text;render();}}));
  row.append(el('button',{class:'sec warn',type:'button',text:t('qDelete'),onclick:function(){if(!confirm(t('qDeleteConfirm')))return;qRun(q.id,async function(){
   await qApi('DELETE','?id='+q.id);st.questions=st.questions.filter(function(x){return x.id!==q.id;});});}}));
  card.append(row);
 }
 if(st.qMsg&&st.qMsg.id===q.id)card.append(el('div',{class:'saved err',role:'status',text:st.qMsg.text}));
 return card;
}
function viewQuestions(m){
 m.append(el('h2',{text:t('questions')}));
 m.append(el('div',{class:'bubble',text:bubbleText()}));
 m.append(el('div',{class:'notice',role:'note',text:t('qNote')}));
 if(st.qFail||st.questions===null){
  m.append(el('div',{class:'card'},[el('p',{class:'saved err',role:'status',text:t('qLoadFail')}),el('button',{class:'sec',type:'button',text:t('qRetry'),onclick:async function(){await loadQuestions();render();}})]));
  return;
 }
 var f=el('div',{class:'card'},[el('h3',{text:t('qNew')})]);
 var ta=el('textarea',{maxlength:'1000',placeholder:t('qPlaceholder'),'aria-label':t('qPlaceholder')});ta.value=st.qDraft.text;
 ta.addEventListener('input',function(){st.qDraft.text=ta.value;});
 var itemOpts=[['',t('qNoItem')]].concat(items().map(function(i){return [i.id,lt(i,'title')];}));
 var prOpts=['low','normal','high'].map(function(p){return [p,t('pr_'+p)];});
 f.append(ta,selectEl(t('qItem'),itemOpts,st.qDraft.itemId,function(v){st.qDraft.itemId=v;}),
  selectEl(t('qPriority'),prOpts,st.qDraft.priority,function(v){st.qDraft.priority=v;}),
  selectEl(t('qLang'),[['ru',t('l_ru')],['sr',t('l_sr')],['en',t('l_en')]],st.qDraft.lang||st.lang,function(v){st.qDraft.lang=v;}),
  el('button',{class:'primary',type:'button',text:t('qAdd'),onclick:function(){qRun('new',async function(){
   var text=st.qDraft.text.trim();if(!text)throw invalid();
   var v=await qApi('POST','?case_id='+encodeURIComponent(st.caseId),{text:text,item_id:st.qDraft.itemId||null,priority:st.qDraft.priority,lang:st.qDraft.lang||st.lang});
   st.questions=(st.questions||[]).concat([v]);st.qDraft={text:'',itemId:'',priority:'normal',lang:''};say('question');});}}));
 if(st.qMsg&&st.qMsg.id==='new')f.append(el('div',{class:'saved err',role:'status',text:st.qMsg.text}));
 m.append(f);
 if(!st.questions.length)m.append(el('p',{class:'small',text:t('qEmpty')}));
 st.questions.forEach(function(q){m.append(questionCard(q));});
}
function header(){
 var logo=document.createElementNS('http://www.w3.org/2000/svg','svg');logo.setAttribute('viewBox','0 0 48 48');logo.setAttribute('class','logo');logo.setAttribute('role','img');logo.setAttribute('aria-label','Little Engineer');
 logo.innerHTML='<circle cx="24" cy="28" r="15" fill="#ffd9b0"/><path d="M8 24a16 16 0 0 1 32 0z" fill="#f5b800"/><rect x="5" y="23" width="38" height="5" rx="2.5" fill="#e0a300"/><circle cx="18" cy="33" r="2" fill="#14302c"/><circle cx="30" cy="33" r="2" fill="#14302c"/><path d="M18 39q6 4 12 0" stroke="#14302c" stroke-width="2" fill="none" stroke-linecap="round"/>';
 var langs=el('div',{class:'langs',role:'group','aria-label':'Language'},['ru','sr','en'].map(function(l){return el('button',{type:'button','aria-pressed':String(st.lang===l),text:l.toUpperCase(),onclick:function(){st.lang=l;persist();render();}});}));
 return el('header',{},[logo,el('div',{class:'title'},[document.createTextNode(t('app')),el('small',{text:t('sub')})]),langs]);
}
function progress(){var all=items(),d=all.filter(isDone).length;return el('div',{},[el('p',{class:'small',text:t('done')+': '+d+' '+t('of')+' '+all.length}),el('div',{class:'meter',role:'progressbar','aria-valuemin':'0','aria-valuemax':String(all.length),'aria-valuenow':String(d)},[el('div',{style:'width:'+(all.length?Math.round(d*100/all.length):0)+'%'})])]);}
// ---- K-016 accounts: the session lives in an HttpOnly cookie the page cannot read; only the server sees it. ----
function signedIn(){return !!(st.acct&&typeof st.acct==='object'&&st.acct.account);}
async function acctApi(method,action,body){
 var r=await fetch('/api/account?action='+action,{method:method,headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined});
 var j=null;try{j=await r.json();}catch(e){}
 return {status:r.status,ok:r.ok,body:j};
}
async function loadPortfolio(){
 try{var r=await acctApi('GET','portfolio');st.entries=r.ok&&r.body?r.body.entries:[];}catch(e){st.entries=[];}
}
async function initAccount(){
 var acct=null;
 try{
  var m=/^#signin=([A-Za-z0-9_-]{43})$/.exec(location.hash||'');
  if(m){
   history.replaceState(null,'',location.pathname+location.search); // the one-time token leaves the address bar at once
   var c=await acctApi('POST','complete',{token:m[1],lang:st.lang});
   if(c.ok&&c.body&&c.body.account)acct=c.body;else st.acctMsg=t('acLinkBad');
  }
  if(!acct){
   var me=await acctApi('GET','me');
   // 200 = signed in, 401 = signed out; anything else = sign-in is not available here (the old demo start stays).
   acct=me.ok&&me.body&&me.body.account?me.body:(me.status===401?'out':'off');
  }
 }catch(e){acct='off';}
 st.acct=acct;
 if(signedIn()){
  st.token=null;
  if(!st.data||st.view==='start'){st.caseId=null;st.sessionId=null;st.data=null;st.overview=null;persist();st.view='portfolio';}
  await loadPortfolio();
 }else if(acct==='out'&&(!st.data||st.view==='start')){st.view='signin';}
 render();
}
async function requestLink(email){
 st.busy=true;st.acctMsg=null;render();
 try{
  var r=await acctApi('POST','request',{email:email,lang:st.lang});
  st.acctMsg=r.status===202?t('acSent'):r.status===400?t('acBadEmail'):r.status===429?t('acBusy'):t('acFail');
  st.acctSent=r.status===202;
 }catch(e){st.acctMsg=t('acFail');}
 st.busy=false;render();
}
async function openCase(caseId){
 st.busy=true;st.pfMsg=null;render();
 try{st.caseId=caseId;st.token=null;st.sessionId=null;st.data=null;persist();await load();say('resume');st.view='elements';}
 catch(e){st.pfMsg=t('pfOpenFail');st.view='portfolio';}
 st.busy=false;render();
}
async function signOut(){
 try{await acctApi('POST','signout');}catch(e){}
 st.acct='out';st.entries=[];st.caseId=null;st.token=null;st.sessionId=null;st.data=null;st.overview=null;st.questions=null;persist();
 st.view='signin';st.acctMsg=null;st.acctSent=false;render();
}
async function exportData(){
 try{
  var r=await fetch('/api/account?action=export');if(!r.ok)throw new Error('HTTP '+r.status);
  var u=URL.createObjectURL(await r.blob()),a=document.createElement('a');a.href=u;a.download='your-little-engineer-account.json';document.body.append(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(u);},60000);
 }catch(e){st.acctMsg=t('acFail');render();}
}
async function requestDeletion(){
 if(!window.confirm(t('acDelConfirm')))return;
 var r=await acctApi('POST','delete_request');st.acctMsg=r.status===202?t('acDelDone'):t('acFail');render();
}
function entryLabel(e){
 var s=e.summary||{},parts=[t('t_'+(s.type||'other'))];
 if(s.area)parts.push(s.area+' m²');if(s.city)parts.push(s.city);
 return parts.join(' · ');
}
function viewSignIn(m){
 m.append(el('div',{class:'bubble',text:bubbleText()||D.phrases.start[0][st.lang]}));
 var input=el('input',{type:'email',name:'email',autocomplete:'email',inputmode:'email','aria-label':t('acEmail'),placeholder:'name@example.com'});
 var form=el('form',{class:'card','data-acct':'signin',onsubmit:function(ev){ev.preventDefault();requestLink(input.value);}},[
  el('h2',{text:t('acTitle')}),el('p',{class:'small',text:t('acWhy')}),el('label',{class:'small',text:t('acEmail')}),input,
  el('button',{class:'primary',type:'submit','data-acct':'send',text:t('acSend')})]);
 if(st.acctMsg)form.append(el('div',{class:'saved'+(st.acctSent?'':' err'),role:'status',text:st.acctMsg}));
 form.append(el('p',{class:'small',text:t('acPrivacy')}));
 m.append(form);
}
function viewPortfolio(m){
 m.append(el('h2',{text:t('pfTitle')}));
 var list=st.entries||[];
 if(!list.length)m.append(el('p',{class:'small',text:t('pfEmpty')}));
 list.forEach(function(e){
  m.append(el('button',{class:'el',type:'button','data-entry':e.caseId,onclick:function(){openCase(e.caseId);}},[el('span',{class:'dot'}),el('b',{text:entryLabel(e)}),el('small',{text:new Date(e.createdAt).toLocaleDateString()})]));
 });
 var c=el('div',{class:'card'},[el('h2',{text:t('pfNew')}),el('p',{class:'small',text:t('pfNewNote')}),
  el('button',{class:'primary',type:'button','data-new':'research',text:t('pfNew'),onclick:function(){openResearch(null);}})]);
 if(st.pfMsg)c.append(el('div',{class:'saved err',role:'alert',text:st.pfMsg}));
 m.append(c);
 m.append(el('button',{class:'link',type:'button','data-acct':'account',text:t('acAccount')+': '+st.acct.account.email,onclick:function(){st.view='account';st.acctMsg=null;render();}}));
}
function viewAccount(m){
 var a=st.acct.account;
 var c=el('div',{class:'card','data-acct':'panel'},[el('h2',{text:t('acAccount')}),el('p',{text:a.email}),el('p',{class:'small',text:t('acSince')+' '+new Date(a.createdAt).toLocaleDateString()}),
  el('button',{class:'primary',type:'button','data-acct':'export',text:t('acExport'),onclick:exportData}),
  el('button',{class:'link',type:'button','data-acct':'delete',text:t('acDelete'),onclick:requestDeletion}),
  el('button',{class:'link',type:'button','data-acct':'signout',text:t('acSignOut'),onclick:signOut})]);
 if(st.acctMsg)c.append(el('div',{class:'saved',role:'status',text:st.acctMsg}));
 c.append(el('p',{class:'small',text:t('acPrivacy')}));
 m.append(c);
 m.append(el('button',{class:'link',type:'button',text:t('pfBack'),onclick:function(){st.view='portfolio';loadPortfolio().then(render);}}));
}
// ---- K-017 materials: one flow for samples and own materials; the server decides the property type. ----
function openResearch(caseId){st.mat=[];st.mMsg=null;st.addTo=caseId||null;st.view='research';render();window.scrollTo(0,0);}
function roleSelect(){return selectEl(t('mRole'),[['listing',t('r_listing')],['seller',t('r_seller')],['official',t('r_official')]],'listing',function(){});}
function addMat(x){st.mat=(st.mat||[]).concat([x]);st.mMsg=null;render();}
function readFile(file,role){
 var fr=new FileReader();
 fr.onload=function(){var s=String(fr.result||''),i=s.indexOf(',');addMat({kind:'file',role:role,name:file.name,content_base64:i>=0?s.slice(i+1):'',size:file.size});};
 fr.onerror=function(){st.mMsg=t('mReadFail');render();};
 fr.readAsDataURL(file);
}
async function runAnalysis(){
 var list=(st.mat||[]).map(function(x){var y={};for(var k in x)if(k!=='size')y[k]=x[k];return y;});
 if(!list.length&&!st.addTo){st.mMsg=t('mEmpty');render();return;}
 st.busy=true;st.busyText=t('mBusy');st.mMsg=null;render();
 try{
  var r=await fetch('/api/materials?action=analyze'+(st.addTo?'&case_id='+encodeURIComponent(st.addTo):''),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({materials:list,lang:st.lang})});
  var j=null;try{j=await r.json();}catch(e){}
  if(r.status===201||r.status===200){
   st.caseId=j.caseId;st.token=null;st.overview=j.overview;st.mat=[];persist();
   if(r.status===201){st.sessionId=null;await load();st.overview=j.overview;}
   st.view='overview';st.addTo=null;
  }else st.mMsg=r.status===422?t('mNotEnough'):r.status===413?t('mTooBig'):r.status===415?t('mBadFile'):r.status===503&&j&&j.error==='storage_unavailable'?t('mNoStore'):r.status===400&&j&&/at least one/.test(j.error||'')?t('mEmpty'):t('mFail');
  if(r.status===422)st.draft=j.overview;
 }catch(e){st.mMsg=t('mFail');}
 st.busy=false;st.busyText=null;render();window.scrollTo(0,0);
}
function viewResearch(m){
 m.append(el('h2',{text:st.addTo?t('mAddTo'):t('mTitle')}));
 m.append(el('p',{class:'small',text:t('mIntro')}));
 var ta=el('textarea',{'data-m':'text','aria-label':t('mText'),placeholder:t('mText'),maxlength:'20000'}),rs=roleSelect();
 m.append(el('div',{class:'card'},[ta,rs,el('button',{class:'primary',type:'button','data-m':'add-text',text:t('mAddText'),onclick:function(){var v=ta.value.trim();if(v)addMat({kind:'text',role:rs.value,label:v.slice(0,40),text:v});}})]));
 var fs=roleSelect(),fi=el('input',{type:'file','data-m':'file',accept:'application/pdf,image/jpeg,image/png,image/webp','aria-label':t('mFile'),onchange:function(){if(fi.files&&fi.files[0])readFile(fi.files[0],fs.value);}});
 m.append(el('div',{class:'card'},[el('p',{class:'small',text:t('mFile')}),fi,fs]));
 var ui=el('input',{type:'url','data-m':'url','aria-label':t('mUrl'),placeholder:'https://'});
 m.append(el('div',{class:'card'},[ui,el('button',{class:'link',type:'button','data-m':'add-url',text:t('mAddUrl'),onclick:function(){var v=ui.value.trim();if(v)addMat({kind:'url',url:v,label:v.slice(0,60)});}})]));
 m.append(el('div',{class:'card'},[
  el('button',{class:'link',type:'button','data-m':'sample-apartment',text:t('mSampleApt'),onclick:function(){addMat({kind:'sample',sample:'apartment',label:t('mSampleApt')});}}),
  el('button',{class:'link',type:'button','data-m':'sample-house',text:t('mSampleHouse'),onclick:function(){addMat({kind:'sample',sample:'house',label:t('mSampleHouse')});}})]));
 var lc=el('div',{class:'card','data-m':'list'},[el('h3',{text:t('mList')})]);
 if(!(st.mat||[]).length)lc.append(el('p',{class:'small',text:t('mNone')}));
 (st.mat||[]).forEach(function(x,i){
  var kind=x.kind==='file'?(/\.pdf$/i.test(x.name||'')?'pdf':'image'):x.kind;
  lc.append(el('div',{class:'ovrow'},[el('span',{class:'tag',text:t('m_'+kind)}),document.createTextNode(' '+(x.name||x.label||'')+(x.role&&x.kind!=='sample'&&x.kind!=='url'?' · '+t('r_'+x.role):'')),
   el('button',{class:'link',type:'button','data-m':'remove',text:t('mRemove'),onclick:function(){st.mat.splice(i,1);render();}})]));
 });
 m.append(lc);
 m.append(el('p',{class:'small',text:t('mPrivacy')}));
 m.append(el('button',{class:'primary',type:'button','data-m':'run',text:st.addTo&&!(st.mat||[]).length?t('mRerun'):t('mRun'),onclick:runAnalysis}));
 if(st.mMsg)m.append(el('div',{class:'saved err',role:'alert','data-m':'msg',text:st.mMsg}));
 if(st.draft&&st.mMsg===t('mNotEnough')){
  var dc=el('div',{class:'card','data-m':'draft'},[el('h3',{text:t('ov_missing')})]);
  (st.draft.missing||[]).forEach(function(x){dc.append(el('div',{class:'ovrow',text:x.question}));});
  m.append(dc);
 }
 m.append(el('button',{class:'link',type:'button',text:t('pfBack'),onclick:function(){st.view=st.addTo&&st.data?'overview':'portfolio';st.addTo=null;if(st.view==='portfolio')loadPortfolio().then(render);else render();}}));
}
function viewStart(m){
 m.append(el('div',{class:'bubble',text:bubbleText()||(st.caseId?D.phrases.resume[0][st.lang]:D.phrases.start[0][st.lang])}));
 var c=el('div',{class:'card'},[el('p',{class:'small',text:t('demoNote')})]);
 if(st.caseId&&st.token){c.append(el('button',{class:'primary',type:'button',text:t('resume'),onclick:async function(){st.busy=true;render();try{await load();say('resume');st.view='elements';}catch(e){alert(t('loadErr'));}st.busy=false;render();}}));c.append(el('button',{class:'link',type:'button',text:t('reset'),onclick:function(){st.caseId=null;st.token=null;st.sessionId=null;st.data=null;st.overview=null;persist();render();}}));}
 else{
  c.append(el('button',{class:'primary',type:'button','data-demo':'house',text:t('demo'),onclick:function(){openDemo('house');}}),
   el('button',{class:'primary',type:'button','data-demo':'apartment',style:'margin-top:8px',text:t('ovDemoApt'),onclick:function(){openDemo('apartment');}}));
  if(st.demoMsg)c.append(el('div',{class:'saved err',role:'alert',text:st.demoMsg}));
 }
 m.append(c);
}
function viewOverview(m){
 var o=st.overview;
 m.append(el('h2',{text:t('ovTitle')}));
 m.append(el('div',{class:'notice',role:'note',text:t('ovNote')}));
 m.append(analysisCard(o));
 var idc=el('div',{class:'card','data-ov':'identity'},[el('h3',{text:o.identity.title}),el('span',{class:'tag'+(o.identity.status==='unknown'?' unknown':''),text:t('ov_'+o.identity.status)})]);
 if(o.identity.subtype)idc.append(el('p',{class:'small',text:o.identity.subtype}));
 m.append(idc);
 function section(key,list,render1){
  if(!list||!list.length)return;
  var c=el('div',{class:'card','data-ov':key},[el('h3',{text:t('ov_'+key)})]);
  list.forEach(function(x){c.append(render1(x));});
  m.append(c);
 }
 function stmt(s){
  var row=el('div',{class:'ovrow'},[el('span',{class:'tag'+(s.status==='unknown'?' unknown':''),text:t('ov_'+s.status)}),document.createTextNode(' '+s.text)]);
  if(s.citations&&s.citations.length)row.append(el('div',{class:'trmeta',text:t('ovSrc')+': '+s.citations.map(function(c){return c.sourceId;}).filter(function(v,i,a){return a.indexOf(v)===i;}).join(', ')}));
  return row;
 }
 section('characteristics',o.characteristics,stmt);
 section('uncertain',o.uncertain,stmt);
 section('contradictions',o.contradictions,function(c){return el('div',{class:'ovrow'},[el('span',{class:'tag unknown',text:t('ov_unknown')}),document.createTextNode(' '+c.text)]);});
 section('missing',o.missing,function(x){return el('div',{class:'ovrow',text:x.question});});
 section('focus',o.focusAreas,function(f){return el('div',{class:'ovrow'},[el('span',{class:'tag'+(f.status==='unknown'?' unknown':''),text:t('ov_'+f.status)}),el('b',{text:' '+f.title}),el('div',{class:'small',text:f.why})]);});
 section('next',o.nextActions,function(x){return el('div',{class:'ovrow',text:'• '+x});});
 section('unsupported',o.unsupportedInputs,function(u){return el('div',{class:'ovrow small',text:u.sourceId+': '+u.reason});});
 // K-017: AI reasoning, always labelled as inference or suggestion; never shown as an observed defect.
 var ai=o.ai||{};
 function finding(f){var row=el('div',{class:'ovrow'},[el('span',{class:'tag'+(f.status==='unconfirmed'?' unknown':''),text:f.status==='unconfirmed'?t('ov_unconfirmed'):t('ov_inferred')}),el('b',{text:' '+(f.title||f.text)})]);
  if(f.why)row.append(el('div',{class:'small',text:f.why}));
  if(f.citations&&f.citations.length)row.append(el('div',{class:'trmeta',text:t('ovSrc')+': '+f.citations.map(function(c){return c.sourceId+' «'+c.quote+'»';}).join('; ')}));
  return row;}
 section('ai_risks',ai.risks,finding);
 section('ai_questions',ai.sellerQuestions,finding);
 section('ai_directions',ai.directions,finding);
 if(st.data&&signedIn())m.append(el('button',{class:'link',type:'button','data-nav':'addmat',text:t('ovAddMat'),onclick:function(){openResearch(st.caseId);}}));
 if(st.data)m.append(el('button',{class:'primary',type:'button','data-nav':'inspect',text:t('ovInspect'),onclick:function(){st.view='elements';render();window.scrollTo(0,0);}}));
 m.append(el('footer',{text:o.disclaimer+' · '+t('ovGen')+': '+o.generator.provider+' ('+o.generator.kind+')'}));
}
function analysisCard(o){
 var a=o.analysis;
 var c=el('div',{class:'notice','data-ov':'analysis',role:'note'},[el('b',{text:o.generator.kind==='ai'?t('aiUsed')+(a&&a.model?' ('+a.model+')':''):t('aiRules')})]);
 if(a&&a.aiStatus&&a.aiStatus!=='used')c.append(el('div',{class:'small',text:t('ai_'+a.aiStatus)}));
 if(a&&a.masked){var parts=[];for(var k in a.masked)parts.push(k.replace(/_/g,' ')+': '+a.masked[k]);if(parts.length)c.append(el('div',{class:'small',text:t('aiMasked')+': '+parts.join(', ')}));}
 if(a&&a.notSent&&a.notSent.length)c.append(el('div',{class:'small',text:t('aiNotSent')+': '+a.notSent.map(function(x){return x.sourceId;}).join(', ')}));
 return c;
}
function viewElements(m){
 if(signedIn())m.append(el('button',{class:'link',type:'button','data-nav':'portfolio',text:t('pfBack'),onclick:function(){st.view='portfolio';loadPortfolio().then(render);}}));
 m.append(el('div',{class:'bubble',text:bubbleText()}));
 m.append(progress());
 if(st.overview)m.append(el('button',{class:'el',type:'button','data-nav':'overview',onclick:function(){st.view='overview';render();window.scrollTo(0,0);}},[el('span',{class:'dot done'}),el('b',{text:t('ovTitle')}),el('span',{class:'cnt',text:String((st.overview.focusAreas||[]).length)})]));
 var qn=st.questions?st.questions.length:0,qo=openCount();
 m.append(el('button',{class:'el',type:'button','data-nav':'questions',onclick:function(){st.view='questions';st.qMsg=null;render();window.scrollTo(0,0);}},[el('span',{class:'dot'+(qn&&!qo?' done':'')}),el('b',{text:t('questions')}),el('span',{class:'cnt',text:qn?(qo?qo+' '+t('qOpenWord'):String(qn)):''})]));
 elementKeys().forEach(function(k){
  var its=items().filter(function(i){return (i.element||'general')===k;});
  var d=its.filter(isDone).length,warn=its.some(function(i){return i.status==='attention';});
  m.append(el('button',{class:'el',type:'button',onclick:function(){st.element=k;st.view='element';render();window.scrollTo(0,0);}},[el('span',{class:'dot'+(warn?' warn':(d===its.length?' done':''))}),el('b',{text:elLabel(k)}),el('span',{class:'cnt',text:d+'/'+its.length})]));
 });
 var rp=el('div',{class:'card','data-report':'1'},[el('h3',{text:t('rpTitle')}),el('p',{class:'small',text:t('rpNote')})]);
 rp.append(el('button',{class:'primary',type:'button','data-report':'html',text:t('rpOpen'),onclick:function(){getReport('html');}}),
  el('button',{class:'sec',type:'button','data-report':'pdf',style:'margin-top:8px;width:100%',text:t('rpPdf'),onclick:function(){getReport('pdf');}}));
 if(st.rpMsg)rp.append(el('div',{class:'saved'+(st.rpMsg.err?' err':''),role:'status',text:st.rpMsg.text}));
 m.append(rp);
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
  card.append(row,ta,saved,photoBlock(it),el('button',{class:'link',type:'button','data-q':'link',text:t('qLink'),onclick:function(){st.qDraft.itemId=it.id;st.view='questions';st.qMsg=null;render();window.scrollTo(0,0);}}));m.append(card);
 });
}
function render(){
 var root=document.getElementById('app');root.textContent='';
 if(st.view==='show'&&st.data){root.append(showScreen());document.documentElement.lang=st.lang;return;}
 root.append(header());
 var m=el('main',{});
 if(st.busy)m.append(el('p',{class:'small',role:'status','data-m':'busy',text:st.busyText||'…'}));
 else if(st.view==='element'&&st.data)viewElement(m);
 else if(st.view==='overview'&&st.data&&st.overview)viewOverview(m);
 else if(st.view==='questions'&&st.data)viewQuestions(m);
 else if(st.view==='elements'&&st.data)viewElements(m);
 else if(st.view==='portfolio'&&signedIn())viewPortfolio(m);
 else if(st.view==='research'&&signedIn())viewResearch(m);
 else if(st.view==='account'&&signedIn())viewAccount(m);
 else if(st.acct==='out')viewSignIn(m);
 else viewStart(m);
 root.append(m);
 var vw=viewerEl();if(vw)root.append(vw);
 if(st.view==='element'||st.view==='questions'||st.view==='overview')root.append(el('nav',{class:'bottom'},[el('button',{class:'primary',type:'button',text:t('nav'),onclick:function(){st.view='elements';render();window.scrollTo(0,0);}})]));
 document.documentElement.lang=st.lang;
}
render();
initAccount();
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
    '<div id="app"></div><script type="application/json" id="boot">' + boot + '</script><script>' + SERBIAN_SCRIPT_JS + UI_JS + '</script></body></html>'
  );
}
