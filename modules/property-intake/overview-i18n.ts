// K-018 rework: display localization of the Free Overview (presentation only).
// The stored overview (overview-v0.1/v0.2) stays English and unchanged; this returns a translated COPY for display.
// Every deterministic template of overview.ts / classify.ts / extract.ts has a translation here (tests check it).
// Data stays data: free-text quotes, city/country names, source ids and AI output are not translated; in Hebrew
// they are wrapped in Unicode isolates (FSI…PDI) so Latin text and numbers keep their order inside RTL text.
// AI findings are shown as produced by the provider (AI is off until O4 is decided).
import type { FieldName, FocusArea, FreeOverview } from './types';

export type DisplayLang = 'ru' | 'sr' | 'en' | 'he';
type Tx = Exclude<DisplayLang, 'en'>;
export const DISPLAY_LANGS: DisplayLang[] = ['ru', 'sr', 'en', 'he'];

const EN_LABEL: Record<FieldName, string> = {
  property_type: 'Property type', subtype: 'Subtype', country: 'Country', city: 'City', area_m2: 'Living area', plot_m2: 'Plot area',
  rooms: 'Rooms', year_built: 'Year built', building_floors: 'Floors in the building', unit_floor: 'Floor of the unit',
  house_floors: 'Storeys', elevator: 'Elevator', balcony: 'Balcony / loggia', basement: 'Basement', attic: 'Attic', garage: 'Garage',
  parking: 'Parking', heating: 'Heating', roof_type: 'Roof', roof_renovated: 'Roof renovation', foundation: 'Foundation',
  water_supply: 'Water supply', sewage: 'Sewage', electricity: 'Electricity', windows: 'Windows', facade: 'Facade',
  renovation: 'Renovation', leaks_claim: 'Leaks / damp', asking_price: 'Asking price', energy_certificate: 'Energy certificate',
  permits: 'Permits / registration', building_management: 'Building management',
};
const FIELDS = Object.keys(EN_LABEL) as FieldName[];

const LABEL: Record<Tx, Record<FieldName, string>> = {
  ru: {
    property_type: 'Тип объекта', subtype: 'Подтип', country: 'Страна', city: 'Город', area_m2: 'Жилая площадь', plot_m2: 'Площадь участка',
    rooms: 'Комнаты', year_built: 'Год постройки', building_floors: 'Этажей в доме', unit_floor: 'Этаж квартиры', house_floors: 'Этажность дома',
    elevator: 'Лифт', balcony: 'Балкон / лоджия', basement: 'Подвал', attic: 'Чердак', garage: 'Гараж', parking: 'Парковка', heating: 'Отопление',
    roof_type: 'Крыша', roof_renovated: 'Ремонт крыши', foundation: 'Фундамент', water_supply: 'Водоснабжение', sewage: 'Канализация',
    electricity: 'Электричество', windows: 'Окна', facade: 'Фасад', renovation: 'Ремонт', leaks_claim: 'Протечки / сырость',
    asking_price: 'Цена продавца', energy_certificate: 'Энергетический сертификат', permits: 'Разрешения / регистрация', building_management: 'Управление домом',
  },
  sr: {
    property_type: 'Tip nekretnine', subtype: 'Podtip', country: 'Država', city: 'Grad', area_m2: 'Stambena površina', plot_m2: 'Površina placa',
    rooms: 'Sobe', year_built: 'Godina gradnje', building_floors: 'Spratova u zgradi', unit_floor: 'Sprat stana', house_floors: 'Spratnost kuće',
    elevator: 'Lift', balcony: 'Balkon / lođa', basement: 'Podrum', attic: 'Tavan', garage: 'Garaža', parking: 'Parking', heating: 'Grejanje',
    roof_type: 'Krov', roof_renovated: 'Renoviranje krova', foundation: 'Temelj', water_supply: 'Vodosnabdevanje', sewage: 'Kanalizacija',
    electricity: 'Struja', windows: 'Prozori', facade: 'Fasada', renovation: 'Renoviranje', leaks_claim: 'Curenje / vlaga',
    asking_price: 'Tražena cena', energy_certificate: 'Energetski pasoš', permits: 'Dozvole / upis', building_management: 'Upravljanje zgradom',
  },
  he: {
    property_type: 'סוג הנכס', subtype: 'תת־סוג', country: 'מדינה', city: 'עיר', area_m2: 'שטח מגורים', plot_m2: 'שטח המגרש',
    rooms: 'חדרים', year_built: 'שנת בנייה', building_floors: 'קומות בבניין', unit_floor: 'קומת הדירה', house_floors: 'קומות בבית',
    elevator: 'מעלית', balcony: 'מרפסת / לוג׳יה', basement: 'מרתף', attic: 'עליית גג', garage: 'מוסך', parking: 'חניה', heating: 'חימום',
    roof_type: 'גג', roof_renovated: 'שיפוץ הגג', foundation: 'יסודות', water_supply: 'אספקת מים', sewage: 'ביוב',
    electricity: 'חשמל', windows: 'חלונות', facade: 'חזית', renovation: 'שיפוץ', leaks_claim: 'נזילות / רטיבות',
    asking_price: 'מחיר מבוקש', energy_certificate: 'תעודת אנרגיה', permits: 'היתרים / רישום', building_management: 'ניהול הבניין',
  },
};

/** Normalized values produced by the extractor (extract.ts). Other values are quotes or names and stay as given. */
const VALUE: Record<Tx, Record<string, string>> = {
  ru: {
    yes: 'да', no: 'нет', apartment: 'квартира', house: 'дом', detached: 'отдельно стоящий', 'unit in a multi-unit building': 'квартира в многоквартирном доме',
    'district heating': 'центральное отопление', 'gas boiler': 'газовый котёл', 'heat pump': 'тепловой насос', 'solid fuel': 'твёрдое топливо', electric: 'электрическое',
    'flat roof': 'плоская крыша', 'pitched, tiled': 'скатная, черепица', 'metal sheet': 'металлический лист', 'concrete foundation': 'бетонный фундамент',
    'city supply': 'городской водопровод', 'private well': 'свой колодец', 'septic tank': 'септик', 'city sewer': 'городская канализация',
    'three-phase supply': 'трёхфазное подключение', 'rewired (claimed)': 'новая проводка (со слов)', 'insulated facade': 'утеплённый фасад',
  },
  sr: {
    yes: 'da', no: 'ne', apartment: 'stan', house: 'kuća', detached: 'samostojeća', 'unit in a multi-unit building': 'stan u stambenoj zgradi',
    'district heating': 'centralno grejanje', 'gas boiler': 'gasni kotao', 'heat pump': 'toplotna pumpa', 'solid fuel': 'čvrsto gorivo', electric: 'električno',
    'flat roof': 'ravan krov', 'pitched, tiled': 'kosi, crep', 'metal sheet': 'lim', 'concrete foundation': 'betonski temelj',
    'city supply': 'gradski vodovod', 'private well': 'sopstveni bunar', 'septic tank': 'septička jama', 'city sewer': 'gradska kanalizacija',
    'three-phase supply': 'trofazni priključak', 'rewired (claimed)': 'nova instalacija (prema navodima)', 'insulated facade': 'fasada sa izolacijom',
  },
  he: {
    yes: 'כן', no: 'לא', apartment: 'דירה', house: 'בית', detached: 'צמוד קרקע', 'unit in a multi-unit building': 'יחידה בבניין מגורים',
    'district heating': 'הסקה מרכזית', 'gas boiler': 'דוד גז', 'heat pump': 'משאבת חום', 'solid fuel': 'דלק מוצק', electric: 'חשמלי',
    'flat roof': 'גג שטוח', 'pitched, tiled': 'גג משופע, רעפים', 'metal sheet': 'פח', 'concrete foundation': 'יסודות בטון',
    'city supply': 'אספקה עירונית', 'private well': 'באר פרטית', 'septic tank': 'בור ספיגה', 'city sewer': 'ביוב עירוני',
    'three-phase supply': 'חיבור תלת־פאזי', 'rewired (claimed)': 'חיווט חדש (לפי הטענה)', 'insulated facade': 'חזית מבודדת',
  },
};

const QUESTION: Record<Tx, Partial<Record<FieldName, string>>> = {
  ru: {
    area_m2: 'Какая жилая площадь указана в документах?', plot_m2: 'Какая площадь участка в документах и где проходят границы?',
    rooms: 'Сколько комнат?', year_built: 'Когда построено здание?', unit_floor: 'На каком этаже квартира?',
    building_floors: 'Сколько этажей в доме?', house_floors: 'Сколько этажей в доме?', elevator: 'Есть ли работающий лифт?',
    heating: 'Чем отапливается объект и есть ли документы на обслуживание?', balcony: 'Есть ли балкон или лоджия?',
    windows: 'Какие окна установлены и когда?', building_management: 'Кто управляет домом и есть ли фонд ремонта?',
    energy_certificate: 'Есть ли энергетический сертификат?', permits: 'Зарегистрирован ли объект и есть ли разрешение на использование всех построек?',
    roof_type: 'Из чего крыша и когда её последний раз ремонтировали?', foundation: 'Какой фундамент у дома?',
    water_supply: 'Откуда поступает вода?', sewage: 'Куда уходят сточные воды?', electricity: 'Когда последний раз меняли проводку?',
    property_type: 'Это квартира или дом?',
  },
  sr: {
    area_m2: 'Kolika je stambena površina upisana u dokumentima?', plot_m2: 'Kolika je upisana površina placa i gde su granice?',
    rooms: 'Koliko ima soba?', year_built: 'Kada je zgrada izgrađena?', unit_floor: 'Na kom spratu je stan?',
    building_floors: 'Koliko spratova ima zgrada?', house_floors: 'Koliko spratova ima kuća?', elevator: 'Postoji li lift koji radi?',
    heating: 'Čime se greje nekretnina i postoje li papiri o servisu?', balcony: 'Postoji li balkon ili lođa?',
    windows: 'Koji prozori su ugrađeni i kada?', building_management: 'Ko upravlja zgradom i postoji li fond za održavanje?',
    energy_certificate: 'Postoji li energetski pasoš?', permits: 'Da li je nekretnina upisana, sa upotrebnom dozvolom za sve izgrađene delove?',
    roof_type: 'Od čega je krov i kada je poslednji put popravljan?', foundation: 'Kakav temelj ima kuća?',
    water_supply: 'Odakle dolazi voda?', sewage: 'Kuda odlaze otpadne vode?', electricity: 'Kada je poslednji put menjana instalacija?',
    property_type: 'Da li je ovo stan ili kuća?',
  },
  he: {
    area_m2: 'מה שטח המגורים הרשום?', plot_m2: 'מה שטח המגרש הרשום והיכן עוברים הגבולות?',
    rooms: 'כמה חדרים יש?', year_built: 'מתי נבנה הבניין?', unit_floor: 'באיזו קומה נמצאת הדירה?',
    building_floors: 'כמה קומות יש בבניין?', house_floors: 'כמה קומות יש בבית?', elevator: 'האם יש מעלית פועלת?',
    heating: 'במה מחומם הנכס, והאם יש מסמכי שירות?', balcony: 'האם יש מרפסת או לוג׳יה?',
    windows: 'אילו חלונות מותקנים ומתי?', building_management: 'מי מנהל את הבניין והאם יש קרן תיקונים?',
    energy_certificate: 'האם יש תעודת אנרגיה?', permits: 'האם הנכס רשום, עם היתר שימוש לכל החלקים הבנויים?',
    roof_type: 'ממה עשוי הגג ומתי תוקן לאחרונה?', foundation: 'אילו יסודות יש לבית?',
    water_supply: 'מאיפה מגיעים המים?', sewage: 'לאן הולכים השפכים?', electricity: 'מתי חודש החיווט לאחרונה?',
    property_type: 'האם זו דירה או בית?',
  },
};

type FocusText = { title: string; why: (v: string[]) => string };
const FOCUS: Record<Tx, Record<string, FocusText>> = {
  ru: {
    resolve: { title: 'Разобраться: {label}', why: (v) => `Источники дают разные значения (${v.join(' / ')}).` },
    roof_above_unit: { title: 'Потолок под крышей дома', why: () => 'Квартира указана на последнем этаже, протечки крыши проявятся здесь первыми.' },
    low_floor_damp: { title: 'Сырость у пола', why: () => 'Квартира указана на низком этаже, рядом с подвалом.' },
    leak_claim_check: { title: 'Проверить слова «протечек нет»', why: () => 'В объявлении сказано, что протечек нет. Это заявление, а не наблюдение.' },
    shared_building: { title: 'Общие части дома', why: () => 'Квартира зависит от общих частей: подъезда, стояков, крыши и управления домом.' },
    no_elevator: { title: 'Подъём без лифта', why: () => 'Для этого дома лифт не указан.' },
    district_heating: { title: 'Центральное отопление в квартире', why: () => 'Указано центральное отопление: важны радиаторы и общие трубы, своего котла нет.' },
    roof_and_drainage: { title: 'Крыша и водосток', why: (v) => (v[0] ? `У дома своя крыша (указано: ${v[0]}).` : 'У дома своя крыша; её тип не указан.') },
    septic: { title: 'Септик', why: () => 'Указан свой септик вместо городской канализации.' },
    well_water: { title: 'Вода из своего колодца', why: () => 'Указан свой колодец; качество воды без анализа неизвестно.' },
    basement_moisture: { title: 'Влажность в подвале', why: () => 'Указан подвал.' },
    foundation_unknown: { title: 'Фундамент и цоколь', why: () => 'Фундамент не описан ни в одном источнике.' },
    combustion_heating: { title: 'Котёл и дымоход', why: (v) => `Указано отопление: ${v[0]}.` },
    older_services: { title: 'Возраст труб и проводки', why: (v) => `Год постройки указан ${v[0]}; спросите, что с тех пор обновляли.` },
  },
  sr: {
    resolve: { title: 'Razjasniti: {label}', why: (v) => `Izvori daju različite vrednosti (${v.join(' / ')}).` },
    roof_above_unit: { title: 'Plafon ispod krova zgrade', why: () => 'Stan je naveden na poslednjem spratu, pa bi se prokišnjavanje krova prvo videlo ovde.' },
    low_floor_damp: { title: 'Vlaga uz pod', why: () => 'Stan je naveden na niskom spratu, blizu podruma.' },
    leak_claim_check: { title: 'Proveriti navod „nema curenja“', why: () => 'U oglasu piše da nema curenja. To je navod, ne zapažanje.' },
    shared_building: { title: 'Zajednički delovi zgrade', why: () => 'Stan zavisi od zajedničkih delova: ulaza, vertikala, krova i upravljanja zgradom.' },
    no_elevator: { title: 'Pristup bez lifta', why: () => 'Za ovu zgradu lift nije naveden.' },
    district_heating: { title: 'Centralno grejanje u stanu', why: () => 'Navedeno je centralno grejanje: važni su radijatori i zajedničke cevi, sopstvenog kotla nema.' },
    roof_and_drainage: { title: 'Krov i odvod kišnice', why: (v) => (v[0] ? `Kuća ima sopstveni krov (navedeno: ${v[0]}).` : 'Kuća ima sopstveni krov; vrsta nije navedena.') },
    septic: { title: 'Septička jama', why: () => 'Navedena je sopstvena septička jama umesto javne kanalizacije.' },
    well_water: { title: 'Voda iz sopstvenog bunara', why: () => 'Naveden je sopstveni bunar; kvalitet vode bez analize nije poznat.' },
    basement_moisture: { title: 'Vlaga u podrumu', why: () => 'Naveden je podrum.' },
    foundation_unknown: { title: 'Temelj i sokla', why: () => 'Temelj nije opisan ni u jednom izvoru.' },
    combustion_heating: { title: 'Kotao i dimnjak', why: (v) => `Navedeno grejanje: ${v[0]}.` },
    older_services: { title: 'Starost cevi i instalacija', why: (v) => `Navedena godina gradnje je ${v[0]}; pitajte šta je od tada obnovljeno.` },
  },
  he: {
    resolve: { title: 'ליישב סתירה: {label}', why: (v) => `המקורות נותנים ערכים שונים (${v.join(' / ')}).` },
    roof_above_unit: { title: 'התקרה מתחת לגג הבניין', why: () => 'הדירה מצוינת בקומה העליונה, ולכן נזילות מהגג יופיעו כאן קודם.' },
    low_floor_damp: { title: 'רטיבות ליד הרצפה', why: () => 'הדירה מצוינת בקומה נמוכה, קרוב למרתף.' },
    leak_claim_check: { title: 'לבדוק את הטענה „אין נזילות”', why: () => 'במודעה כתוב שאין נזילות. זו טענה, לא תצפית.' },
    shared_building: { title: 'החלקים המשותפים של הבניין', why: () => 'דירה תלויה בחלקים משותפים: כניסה, צנרת, גג וניהול הבניין.' },
    no_elevator: { title: 'גישה בלי מעלית', why: () => 'לבניין הזה לא צוינה מעלית.' },
    district_heating: { title: 'הסקה מרכזית בדירה', why: () => 'צוינה הסקה מרכזית: הרדיאטורים והצנרת המשותפת חשובים, אין דוד פרטי.' },
    roof_and_drainage: { title: 'גג וניקוז מי גשם', why: (v) => (v[0] ? `לבית יש גג משלו (צוין: ${v[0]}).` : 'לבית יש גג משלו; סוגו לא צוין.') },
    septic: { title: 'בור ספיגה', why: () => 'צוין בור ספיגה פרטי במקום ביוב ציבורי.' },
    well_water: { title: 'מים מבאר פרטית', why: () => 'צוינה באר פרטית; בלי בדיקה איכות המים אינה ידועה.' },
    basement_moisture: { title: 'לחות במרתף', why: () => 'צוין מרתף.' },
    foundation_unknown: { title: 'יסודות ובסיס הקיר', why: () => 'היסודות אינם מתוארים באף מקור.' },
    combustion_heating: { title: 'דוד וארובה', why: (v) => `צוין חימום: ${v[0]}.` },
    older_services: { title: 'גיל הצנרת והחיווט', why: (v) => `שנת הבנייה שצוינה היא ${v[0]}; שאלו מה חודש מאז.` },
  },
};

const PHRASE: Record<Tx, {
  type: { apartment: string; house: string; unknown: string }; area: (n: string) => string;
  reported: string; inferred: string; vs: string; askAbout: (l: string) => string;
  ctxAge: (age: string, year: string) => string; ctxTop: string; ctxLow: string; ctxSewer: string; ctxWater: string;
  nClear: (n: number) => string; nAsk: (n: number, list: string) => string; nTreat: string; nOnSite: (list: string) => string; nSpecialist: string;
  rUrl: string; rOcr: string; rNotUsed: (list: string) => string; rNone: string;
  disclaimer: string;
}> = {
  ru: {
    type: { apartment: 'Квартира', house: 'Дом', unknown: 'Объект неизвестного типа' }, area: (n) => `${n} м²`,
    reported: ' (со слов объявления или продавца, не проверено)', inferred: ' (вывод)', vs: ' / ', askAbout: (l) => `Спросите: ${l}`,
    ctxAge: (age, year) => `Возраст около ${age} ${ruYears(Number(age))}, если указанный год ${year} верен.`,
    ctxTop: 'Квартира на последнем этаже: прямо над ней крыша дома.', ctxLow: 'Квартира на низком этаже: ближе к подвалу и грунтовой влаге.',
    ctxSewer: 'Не подключён к городской канализации.', ctxWater: 'Нет городского водопровода.',
    nClear: (n) => `До осмотра проверьте по документам противоречивые факты (${n}).`,
    nAsk: (n, list) => `Задайте продавцу главные вопросы (${n}): ${list}.`,
    nTreat: 'Считайте слова объявления заявлениями; проверьте их на месте или по документам.',
    nOnSite: (list) => `На месте начните с: ${list}.`, nSpecialist: 'До решения закажите независимую проверку у квалифицированного специалиста.',
    rUrl: 'Загрузка страниц объявлений пока не поддерживается; вставьте текст объявления.', rOcr: 'Чтение документов (распознавание текста) пока не поддерживается.',
    rNotUsed: (list) => `Не использовано: ${list}`, rNone: 'не поддерживается',
    disclaimer: 'Предварительная сводка по предоставленной информации. Это не осмотр, не оценка и не инженерное или юридическое заключение. Слова объявления и продавца — непроверенные заявления.',
  },
  sr: {
    type: { apartment: 'Stan', house: 'Kuća', unknown: 'Nekretnina nepoznatog tipa' }, area: (n) => `${n} m²`,
    reported: ' (prema oglasu ili prodavcu, nije provereno)', inferred: ' (zaključak)', vs: ' / ', askAbout: (l) => `Pitajte: ${l}`,
    ctxAge: (age, year) => `Starost oko ${age} god., ako je navedena godina ${year} tačna.`,
    ctxTop: 'Stan na poslednjem spratu: krov zgrade je odmah iznad.', ctxLow: 'Stan na niskom spratu: bliže podrumu i vlazi iz tla.',
    ctxSewer: 'Nije priključena na javnu kanalizaciju.', ctxWater: 'Nema javnog vodovoda.',
    nClear: (n) => `Pre obilaska razjasnite protivrečne podatke pomoću dokumenata (${n}).`,
    nAsk: (n, list) => `Postavite prodavcu ključna pitanja (${n}): ${list}.`,
    nTreat: 'Navode iz oglasa smatrajte tvrdnjama; proverite ih na licu mesta ili u dokumentima.',
    nOnSite: (list) => `Na licu mesta počnite od: ${list}.`, nSpecialist: 'Pre odluke naručite nezavisnu proveru kod kvalifikovanog stručnjaka.',
    rUrl: 'Učitavanje stranica oglasa još nije podržano; nalepite tekst oglasa.', rOcr: 'Čitanje dokumenata (prepoznavanje teksta) još nije podržano.',
    rNotUsed: (list) => `Nije korišćeno: ${list}`, rNone: 'nije podržano',
    disclaimer: 'Preliminarni sažetak dostavljenih informacija. Nije pregled, procena vrednosti, inženjersko ni pravno mišljenje. Navodi iz oglasa i reči prodavca su neprovereni navodi.',
  },
  he: {
    type: { apartment: 'דירה', house: 'בית', unknown: 'נכס מסוג לא ידוע' }, area: (n) => `${n} מ״ר`,
    reported: ' (לפי המודעה או המוכר, לא אומת)', inferred: ' (הסקה)', vs: ' / ', askAbout: (l) => `שאלו על: ${l}`,
    ctxAge: (age, year) => `בן כ־${age} שנים, אם שנת הבנייה שצוינה (${year}) נכונה.`,
    ctxTop: 'דירה בקומה העליונה: גג הבניין נמצא ישירות מעליה.', ctxLow: 'דירה בקומה נמוכה: קרובה יותר למרתף ולרטיבות מהקרקע.',
    ctxSewer: 'לא מחובר לביוב ציבורי.', ctxWater: 'אין אספקת מים ציבורית.',
    nClear: (n) => `לפני הביקור בררו מול המסמכים עובדות סותרות (${n}).`,
    nAsk: (n, list) => `שאלו את המוכר שאלות מפתח (${n}): ${list}.`,
    nTreat: 'התייחסו לדברי המודעה כטענות; בדקו אותם בשטח או במסמכים.',
    nOnSite: (list) => `בשטח התחילו ב: ${list}.`, nSpecialist: 'לפני ההחלטה הזמינו בדיקה עצמאית אצל איש מקצוע מוסמך.',
    rUrl: 'טעינת דפי מודעות עדיין לא נתמכת; הדביקו את טקסט המודעה.', rOcr: 'קריאת מסמכים (זיהוי טקסט) עדיין לא נתמכת.',
    rNotUsed: (list) => `לא נוצל: ${list}`, rNone: 'לא נתמך',
    disclaimer: 'סיכום מקדים של המידע שנמסר. זו אינה בדיקה, הערכת שווי, או חוות דעת הנדסית או משפטית. דברי המודעה והמוכר הם טענות שלא אומתו.',
  },
};

function ruYears(n: number): string {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return 'года';
  return 'лет';
}

const FOCUS_EN_TITLE: Record<string, string> = {
  roof_above_unit: 'Ceiling under the building roof', low_floor_damp: 'Damp near the floor', leak_claim_check: 'Check the "no leaks" claim',
  shared_building: 'Shared building parts', no_elevator: 'Access without an elevator', district_heating: 'District heating in the unit',
  roof_and_drainage: 'Roof and rain drainage', septic: 'Septic tank', well_water: 'Own well water', basement_moisture: 'Basement moisture',
  foundation_unknown: 'Foundation and plinth', combustion_heating: 'Boiler and flue', older_services: 'Age of pipes and wiring',
};

const lower = (lang: Tx, s: string) => (lang === 'he' ? s : s.charAt(0).toLowerCase() + s.slice(1));

export class OverviewLocalizer {
  constructor(readonly lang: Tx) {}
  /** Data (names, quotes, numbers) inside localized text: isolated in Hebrew so it keeps its own direction. */
  data(v: string): string { return this.lang === 'he' ? `\u2068${v}\u2069` : v; }
  label(f: FieldName): string { return LABEL[this.lang][f]; }
  /** One value as overview.ts formats it (fmt): yes/no, "N m²", extractor vocabulary, otherwise data as given. */
  value(raw: string, field?: FieldName): string {
    const m2 = /^(\d+(?:[.,]\d+)?) m²$/.exec(raw);
    if (m2) return PHRASE[this.lang].area(m2[1]); // "54 מ״ר": number and unit follow the paragraph direction
    const eur = /^(\d+) EUR \(asking\)$/.exec(raw);
    if (eur) return this.data(`${eur[1]} EUR`); // the label already says "asking price"
    const v = VALUE[this.lang][raw];
    if (v) return v;
    void field;
    return this.data(raw);
  }
  fieldByLabel(label: string): FieldName | null { return FIELDS.find((f) => EN_LABEL[f] === label) ?? null; }
  statement(text: string): string {
    const P = PHRASE[this.lang];
    let rest = text, suffix = '';
    const REP = ' (stated by the listing or seller, not verified)', INF = ' (inferred)';
    if (rest.endsWith(REP)) { rest = rest.slice(0, -REP.length); suffix = P.reported; }
    else if (rest.endsWith(INF)) { rest = rest.slice(0, -INF.length); suffix = P.inferred; }
    const ctx = this.context(rest);
    if (ctx !== null) return ctx + suffix;
    const i = rest.indexOf(': ');
    const f = i > 0 ? this.fieldByLabel(rest.slice(0, i)) : null;
    if (!f) return this.data(rest) + suffix; // not one of our templates: shown as data, never silently mixed
    return `${this.label(f)}: ${this.value(rest.slice(i + 2), f)}${suffix}`;
  }
  context(text: string): string | null {
    const P = PHRASE[this.lang];
    const age = /^About (\d+) years old, if the reported year (\d+) is right\.$/.exec(text);
    if (age) return P.ctxAge(this.data(age[1]), this.data(age[2]));
    const fixed: Record<string, string> = {
      'Top-floor unit: the building roof is directly above it.': P.ctxTop,
      'Low-floor unit: closer to the basement and ground moisture.': P.ctxLow,
      'Not connected to a public sewer.': P.ctxSewer,
      'No public water supply.': P.ctxWater,
    };
    return fixed[text] ?? null;
  }
  contradiction(c: { field: FieldName; text: string }): string {
    const head = `${EN_LABEL[c.field]}: `;
    const body = c.text.startsWith(head) ? c.text.slice(head.length) : c.text;
    const parts = body.split(' vs ').map((p) => {
      const m = /^(.*) \(([^()]*)\)$/.exec(p);
      return m ? `${this.value(m[1], c.field)} ${this.data(`(${m[2]})`)}` : this.value(p, c.field);
    });
    return `${this.label(c.field)}: ${parts.join(PHRASE[this.lang].vs)}`;
  }
  question(field: FieldName): string { return QUESTION[this.lang][field] ?? PHRASE[this.lang].askAbout(this.label(field)); }
  focus(f: FocusArea): FocusArea {
    const T = FOCUS[this.lang];
    if (f.area.startsWith('resolve_')) {
      const field = f.area.slice('resolve_'.length) as FieldName;
      const m = /\((.*)\)\.$/.exec(f.why);
      const vals = m ? m[1].split(' vs ').map((v) => this.value(v, field)) : [];
      return { ...f, title: T.resolve.title.replace('{label}', lower(this.lang, this.label(field))), why: T.resolve.why(vals) };
    }
    const tx = T[f.area];
    if (!tx) return { ...f, title: this.data(f.title), why: this.data(f.why) };
    let vals: string[] = [];
    if (f.area === 'roof_and_drainage') { const m = /\((.*) reported\)\.$/.exec(f.why); vals = m ? [this.value(m[1], 'roof_type')] : []; }
    if (f.area === 'combustion_heating') { const m = /^(.*) heating is reported\.$/.exec(f.why); vals = m ? [this.value(m[1], 'heating')] : []; }
    if (f.area === 'older_services') { const m = /built in (\d+);/.exec(f.why); vals = m ? [this.data(m[1])] : []; }
    return { ...f, title: tx.title, why: tx.why(vals) };
  }
  nextAction(s: string): string {
    const P = PHRASE[this.lang];
    let m = /^Clear up (\d+) conflicting facts? with documents before the visit\.$/.exec(s);
    if (m) return P.nClear(Number(m[1]));
    m = /^Ask the seller (\d+) key questions: (.*)\.$/.exec(s);
    if (m) {
      const list = m[2].split(', ').map((l) => { const f = FIELDS.find((x) => EN_LABEL[x].toLowerCase() === l); return f ? lower(this.lang, this.label(f)) : this.data(l); });
      return P.nAsk(Number(m[1]), list.join(', '));
    }
    if (s === 'Treat listing statements as claims; check them on site or in documents.') return P.nTreat;
    m = /^On site, start with: (.*)\.$/.exec(s);
    if (m) {
      const list = m[1].split('; ').map((l) => {
        const area = Object.keys(FOCUS_EN_TITLE).find((a) => FOCUS_EN_TITLE[a].toLowerCase() === l);
        return area ? lower(this.lang, FOCUS[this.lang][area].title) : this.data(l);
      });
      return P.nOnSite(list.join('; '));
    }
    if (s === 'Order an independent check by a qualified specialist before deciding.') return P.nSpecialist;
    return this.data(s);
  }
  reason(r: string): string {
    const P = PHRASE[this.lang];
    if (r === 'Fetching listing URLs is not supported yet; paste the listing text instead.') return P.rUrl;
    if (r === 'Document reading (OCR) is not supported yet.') return P.rOcr;
    if (r === 'not supported') return P.rNone;
    const m = /^Not used: (.*)$/.exec(r);
    if (m) return P.rNotUsed(this.data(m[1]));
    return this.data(r);
  }
  title(o: FreeOverview): string {
    const P = PHRASE[this.lang];
    const type = o.identity.propertyType === 'apartment' ? P.type.apartment : o.identity.propertyType === 'house' ? P.type.house : P.type.unknown;
    const area = /, (\d+(?:\.\d+)?) m²/.exec(o.identity.title);
    return [type, area ? P.area(area[1]) : null, o.identity.location ? this.data(o.identity.location) : null].filter(Boolean).join(', ');
  }
}

/** Display copy of the overview in `lang`. 'en' (and unknown languages) return the overview unchanged. */
export function localizeOverview<T extends FreeOverview | null | undefined>(o: T, lang: string | null | undefined): T {
  if (!o || !lang || lang === 'en' || !(lang in PHRASE)) return o;
  const L = new OverviewLocalizer(lang as Tx);
  const ov = o as FreeOverview;
  return {
    ...ov,
    identity: { ...ov.identity, title: L.title(ov), subtype: ov.identity.subtype ? L.value(ov.identity.subtype, 'subtype') : ov.identity.subtype },
    characteristics: ov.characteristics.map((s) => ({ ...s, text: L.statement(s.text) })),
    uncertain: ov.uncertain.map((s) => ({ ...s, text: L.statement(s.text) })),
    contradictions: ov.contradictions.map((c) => ({ ...c, text: L.contradiction(c) })),
    missing: ov.missing.map((x) => ({ ...x, question: L.question(x.field) })),
    focusAreas: ov.focusAreas.map((f) => L.focus(f)),
    nextActions: ov.nextActions.map((s) => L.nextAction(s)),
    unsupportedInputs: ov.unsupportedInputs.map((u) => ({ ...u, reason: L.reason(u.reason) })),
    disclaimer: PHRASE[L.lang].disclaimer,
  } as unknown as T;
}

/** Parses an optional display language from a request; anything else means "as stored" (English). */
export function parseDisplayLang(v: unknown): DisplayLang | null {
  return typeof v === 'string' && (DISPLAY_LANGS as string[]).includes(v) ? (v as DisplayLang) : null;
}
