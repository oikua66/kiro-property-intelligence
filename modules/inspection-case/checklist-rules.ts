// Adaptive checklist rules v0.1 (deterministic, no AI). RU / SR (Latin) / EN / HE.
// Wording is preliminary: visual observation and recommended follow-up only.
// Unknown characteristics are never invented: they are marked basis='unknown'.
// HE added in K-018 rework (display language; v0.3 01 §4 p.0, 04). Values claimed in the profile are inserted as given.
import type { ChecklistBasis, I18n, PropertyProfile } from './types';

const L = (ru: string, sr: string, en: string, he: string): I18n => ({ ru, sr, en, he });

export const RULES_VERSION = 'adaptive-v0.1';

export const ELEMENTS: Record<string, { order: number; label: I18n }> = {
  site: { order: 1, label: L('Участок', 'Placa i okolina', 'Plot & surroundings', 'המגרש והסביבה') },
  foundation: { order: 2, label: L('Фундамент и цоколь', 'Temelj i sokla', 'Foundation & plinth', 'יסודות ובסיס הקיר') },
  walls: { order: 3, label: L('Стены и фасад', 'Zidovi i fasada', 'Walls & facade', 'קירות וחזית') },
  roof: { order: 4, label: L('Крыша и чердак', 'Krov i tavan', 'Roof & attic', 'גג ועליית גג') },
  envelope: { order: 5, label: L('Окна и двери', 'Prozori i vrata', 'Windows & doors', 'חלונות ודלתות') },
  stairs: { order: 6, label: L('Лестница и перекрытия', 'Stepenice i međuspratna konstrukcija', 'Stairs & floor slab', 'מדרגות ותקרות בין קומות') },
  interior: { order: 7, label: L('Помещения', 'Prostorije', 'Rooms', 'חדרים') },
  heating: { order: 8, label: L('Отопление', 'Grejanje', 'Heating', 'חימום') },
  water: { order: 9, label: L('Водоснабжение', 'Vodosnabdevanje', 'Water supply', 'אספקת מים') },
  sewage: { order: 10, label: L('Канализация', 'Kanalizacija', 'Sewage', 'ביוב') },
  electrical: { order: 11, label: L('Электрика (визуально)', 'Elektrika (vizuelno)', 'Electrics (visual only)', 'חשמל (בדיקה חזותית בלבד)') },
  common: { order: 12, label: L('Общие зоны и балкон', 'Zajednički prostori i balkon', 'Common areas & balcony', 'שטחים משותפים ומרפסת') },
  documents: { order: 13, label: L('Документы', 'Dokumenta', 'Documents', 'מסמכים') },
};

export interface DraftItem {
  code: string;
  element: string;
  title: I18n;
  guidance: I18n;
  basis: ChecklistBasis;
}

const UNKNOWN = L(
  'В профиле не указано — спросите продавца и посмотрите сами. ',
  'Nije navedeno u profilu — pitajte prodavca i pogledajte sami. ',
  'Not stated in the profile — ask the seller and check yourself. ',
  'לא צוין בפרופיל — שאלו את המוכר ובדקו בעצמכם. ',
);
// The claimed value is user/listing data: in HE it is isolated with FSI…PDI so Latin/numbers keep their order.
const iso = (v: string | number) => `\u2068${v}\u2069`;
const claimedPrefix = (v: string, vHe: string = v): I18n =>
  L(`Заявлено: ${v}. Сверьте с тем, что видите. `, `Navedeno: ${v}. Uporedite sa onim što vidite. `, `Claimed: ${v}. Compare with what you see. `, `נטען: ${iso(vHe)}. השוו למה שאתם רואים. `);

const join = (a: I18n, b: I18n): I18n => L(a.ru + b.ru, a.sr + b.sr, a.en + b.en, a.he + b.he);

function withClaim(value: string | undefined, body: I18n): { guidance: I18n; basis: ChecklistBasis } {
  const pre = value ? claimedPrefix(value) : UNKNOWN;
  return { basis: value ? 'claimed' : 'unknown', guidance: join(pre, body) };
}

function item(code: string, element: string, title: I18n, guidance: I18n, basis: ChecklistBasis = 'general'): DraftItem {
  return { code, element, title, guidance, basis };
}

export function generateAdaptiveChecklist(profile: PropertyProfile): DraftItem[] {
  const isApartment = profile.type === 'apartment';
  const isHouse = profile.type === 'house';
  const out: DraftItem[] = [];
  const add = (d: DraftItem) => out.push(d);

  if (isHouse) {
    add(item('site-drainage', 'site',
      L('Водоотвод и уклон у стен', 'Odvod vode i nagib uz zidove', 'Water drainage and ground slope near walls', 'ניקוז מים ושיפוע הקרקע ליד הקירות'),
      L('Посмотрите, куда стекает вода от дома. Лужи у стен — повод задать вопрос специалисту.', 'Pogledajte kuda otiče voda od kuće. Bare uz zidove su razlog da pitate stručnjaka.', 'See where water flows away from the house. Puddles by the walls are a reason to ask a specialist.', 'בדקו לאן זורמים המים מהבית. שלוליות ליד הקירות הן סיבה לשאול איש מקצוע.')));
    add(item('site-plot', 'site',
      L('Границы участка и постройки', 'Granice placa i pomoćni objekti', 'Plot boundaries and outbuildings', 'גבולות המגרש ומבני עזר'),
      profile.plot_m2
        ? L(`Заявлено: участок ${profile.plot_m2} м². Сравните с оградой и постройками на месте.`, `Navedeno: plac ${profile.plot_m2} m². Uporedite sa ogradom i objektima na licu mesta.`, `Claimed: plot ${profile.plot_m2} m². Compare with fences and outbuildings on site.`, `נטען: מגרש של ${iso(profile.plot_m2)} מ״ר. השוו לגדר ולמבנים בשטח.`)
        : join(UNKNOWN, L('Уточните размер участка и границы по документам.', 'Proverite veličinu placa i granice prema dokumentima.', 'Check plot size and boundaries against documents.', 'בדקו את גודל המגרש ואת גבולותיו לפי המסמכים.')),
      profile.plot_m2 ? 'claimed' : 'unknown'));

    const f = withClaim(profile.foundation_type, L('Ищите видимые трещины и пятна у основания. Скрытое состояние этим осмотром не оценивается.', 'Tražite vidljive pukotine i mrlje pri osnovi. Skriveno stanje ovim pregledom nije obuhvaćeno.', 'Look for visible cracks and stains at the base. Hidden condition is not assessed by this walk-through.', 'חפשו סדקים וכתמים נראים בבסיס הקיר. מצב נסתר אינו נבדק בסיור הזה.'));
    add(item('found-cracks', 'foundation', L('Видимые трещины в цоколе', 'Vidljive pukotine na sokli', 'Visible cracks in the plinth', 'סדקים נראים בבסיס הקיר'), f.guidance, f.basis));
    add(item('found-damp', 'foundation',
      L('Сырость, высолы, подвал', 'Vlaga, izlučene soli, podrum', 'Dampness, salt marks, basement', 'רטיבות, כתמי מלח, מרתף'),
      L('Отметьте запах, пятна и белый налёт. Причину определит специалист.', 'Zabeležite miris, mrlje i beli trag. Uzrok utvrđuje stručnjak.', 'Note smell, stains and white deposits. A specialist determines the cause.', 'רשמו ריח, כתמים ומשקעים לבנים. את הסיבה יקבע איש מקצוע.')));
    add(item('walls-facade', 'walls', L('Фасад: отслоения и пятна', 'Fasada: ljuštenje i mrlje', 'Facade: peeling and stains', 'חזית: התקלפות וכתמים'),
      L('Осмотрите все стороны дома. Сфотографируйте то, что кажется странным.', 'Pregledajte sve strane kuće. Slikajte ono što deluje čudno.', 'Check every side of the house. Photograph anything that looks odd.', 'בדקו את כל צדי הבית. צלמו כל דבר שנראה מוזר.')));
    const r = withClaim(profile.roof_type, L('Осматривайте с земли и безопасных мест, на крышу не поднимайтесь.', 'Pregledajte sa zemlje i bezbednih mesta, ne penjite se na krov.', 'Inspect from the ground or safe spots; do not climb onto the roof.', 'בדקו מהקרקע או ממקומות בטוחים; אל תעלו על הגג.'));
    add(item('roof-cover', 'roof', L('Кровля: смещения и просадки', 'Krov: pomeranja i ulegnuća', 'Roof covering: shifted or sagging parts', 'כיסוי הגג: חלקים שזזו או שקעו'), r.guidance, r.basis));
    add(item('roof-drain', 'roof', L('Желоба и водостоки', 'Oluci i vertikale', 'Gutters and downpipes', 'מרזבים וצינורות ניקוז'),
      L('Проверьте, нет ли ржавчины, провисаний и сырых полос под ними.', 'Proverite ima li rđe, ulegnuća i vlažnih tragova ispod.', 'Check for rust, sagging and wet streaks beneath.', 'בדקו אם יש חלודה, שקיעה ופסים רטובים מתחתם.')));
    add(item('attic', 'roof', L('Чердак: следы протечек', 'Tavan: tragovi prokišnjavanja', 'Attic: signs of leaks', 'עליית גג: סימני דליפה'),
      L('Если доступ есть, посмотрите на пятна, плесень и свет сквозь кровлю. Нет доступа — отметьте «не применимо».', 'Ako ima pristupa, pogledajte mrlje, buđ i svetlo kroz krov. Bez pristupa označite „nije primenljivo“.', 'If accessible, look for stains, mould and daylight through the roof. No access — mark "not applicable".', 'אם יש גישה, חפשו כתמים, עובש ואור יום שחודר דרך הגג. אין גישה — סמנו „לא ניתן לבדוק”.')));
  }

  if (isHouse && profile.has_basement === true) {
    add(item('house-basement', 'foundation', L('Подвал: стены, пол, запах', 'Podrum: zidovi, pod, miris', 'Basement: walls, floor, smell', 'מרתף: קירות, רצפה, ריח'),
      L('Заявлено: подвал есть. Посмотрите на пятна, налёт и следы воды на полу. Причины не определяйте.', 'Navedeno: kuća ima podrum. Pogledajte mrlje, beli trag i tragove vode na podu. Ne utvrđujte uzrok.', 'Claimed: the house has a basement. Look for stains, white deposits and water marks on the floor. Do not judge causes.', 'נטען: יש בבית מרתף. חפשו כתמים, משקעים לבנים וסימני מים על הרצפה. אל תקבעו סיבות.'), 'claimed'));
  }
  if (isHouse || isApartment) {
    add(item('walls-cracks', 'walls', L('Трещины в стенах', 'Pukotine u zidovima', 'Cracks in walls', 'סדקים בקירות'),
      L('Отметьте место, длину и фото. Не делайте выводов о причине, это работа специалиста.', 'Zabeležite mesto, dužinu i fotografiju. Ne zaključujte o uzroku, to radi stručnjak.', 'Note location, length and a photo. Do not guess the cause; that is a specialist\'s job.', 'רשמו מיקום ואורך וצלמו. אל תנחשו את הסיבה; זו עבודה של איש מקצוע.')));
  }
  if (isApartment) {
    add(item('apt-common', 'common', L('Подъезд, лестница, лифт', 'Ulaz, stepenište, lift', 'Entrance, stairwell, lift', 'כניסה, חדר מדרגות, מעלית'),
      L('Посмотрите на общее состояние, освещение и запахи.', 'Pogledajte opšte stanje, osvetljenje i mirise.', 'Look at general condition, lighting and smells.', 'שימו לב למצב הכללי, לתאורה ולריחות.')));
    // Balcony: only when reported, or as an open question when unknown. Never when reported absent.
    if (profile.has_balcony !== false) {
      const b = profile.has_balcony ? { guidance: claimedPrefix('balcony / loggia', 'מרפסת / לוג׳יה'), basis: 'claimed' as const } : { guidance: UNKNOWN, basis: 'unknown' as const };
      const body = L('Видимые трещины, следы воды и состояние ограждения. Не нагружайте конструкцию.', 'Vidljive pukotine, tragovi vode i stanje ograde. Ne opterećujte konstrukciju.', 'Visible cracks, water marks and railing condition. Do not load the structure.', 'סדקים נראים, סימני מים ומצב המעקה. אל תעמיסו על המבנה.');
      add(item('apt-balcony', 'common', L('Балкон или лоджия', 'Balkon ili lođa', 'Balcony or loggia', 'מרפסת או לוג׳יה'), join(b.guidance, body), b.basis));
    }
    add(item('apt-building-services', 'common', L('Общие стояки и управление домом', 'Zajedničke vertikale i upravljanje zgradom', 'Shared risers and building management', 'צנרת משותפת וניהול הבניין'),
      L('Спросите, кто управляет домом, есть ли фонд ремонта и когда меняли общие трубы. Это вопросы, а не выводы.', 'Pitajte ko upravlja zgradom, postoji li fond za održavanje i kada su menjane zajedničke cevi. To su pitanja, ne zaključci.', 'Ask who manages the building, whether there is a repair fund and when shared pipes were replaced. These are questions, not conclusions.', 'שאלו מי מנהל את הבניין, אם יש קרן תיקונים ומתי הוחלפו הצינורות המשותפים. אלה שאלות, לא מסקנות.')));
    if (profile.has_elevator === true) {
      add(item('apt-elevator', 'common', L('Лифт: работает ли, есть ли отметка о проверке', 'Lift: da li radi, postoji li oznaka pregleda', 'Lift: does it run, is there an inspection label', 'מעלית: האם פועלת, האם יש תווית בדיקה'),
        L('Заявлено: лифт есть. Прокатитесь, посмотрите на табличку проверки. Техническое состояние оценивает специалист.', 'Navedeno: zgrada ima lift. Provozajte se i pogledajte oznaku pregleda. Tehničko stanje procenjuje stručnjak.', 'Claimed: the building has a lift. Ride it and look for an inspection label. A specialist assesses its technical state.', 'נטען: יש בבניין מעלית. נסעו בה וחפשו תווית בדיקה. את המצב הטכני מעריך איש מקצוע.'), 'claimed'));
    }
    if (typeof profile.unit_floor === 'number' && typeof profile.building_floors === 'number' && profile.unit_floor === profile.building_floors) {
      add(item('apt-top-floor', 'roof', L('Последний этаж: потолок под крышей дома', 'Poslednji sprat: plafon ispod krova zgrade', 'Top floor: ceiling under the building roof', 'קומה עליונה: התקרה מתחת לגג הבניין'),
        L(`Заявлено: этаж ${profile.unit_floor} из ${profile.building_floors}. Осмотрите потолок и углы у наружных стен. Спросите, когда ремонтировали крышу дома.`, `Navedeno: sprat ${profile.unit_floor} od ${profile.building_floors}. Pregledajte plafon i uglove uz spoljne zidove. Pitajte kada je rađen krov zgrade.`, `Claimed: floor ${profile.unit_floor} of ${profile.building_floors}. Check the ceiling and corners by outer walls. Ask when the building roof was last repaired.`, `נטען: קומה ${iso(profile.unit_floor)} מתוך ${iso(profile.building_floors)}. בדקו את התקרה ואת הפינות ליד הקירות החיצוניים. שאלו מתי תוקן גג הבניין לאחרונה.`), 'claimed'));
    }
    if (typeof profile.unit_floor === 'number' && profile.unit_floor <= 1) {
      add(item('apt-low-floor', 'interior', L('Низкий этаж: сырость у пола и подвал', 'Nizak sprat: vlaga uz pod i podrum', 'Low floor: damp near the floor and basement', 'קומה נמוכה: רטיבות ליד הרצפה ומרתף'),
        L('Осмотрите низ стен и плинтусы. Если можно, загляните в подвал дома.', 'Pregledajte donji deo zidova i lajsne. Ako može, pogledajte podrum zgrade.', 'Check the lower walls and skirting. If possible, look at the building basement.', 'בדקו את החלק התחתון של הקירות ואת הפנלים. אם אפשר, הציצו למרתף הבניין.'), 'claimed'));
    }
  }

  add(item('win-doors', 'envelope', L('Окна и двери: открывание и уплотнения', 'Prozori i vrata: otvaranje i zaptivke', 'Windows and doors: opening and seals', 'חלונות ודלתות: פתיחה ואטמים'),
    L('Откройте и закройте несколько. Сквозняк и перекос стоит записать.', 'Otvorite i zatvorite nekoliko. Promaju i iskrivljenje vredi zabeležiti.', 'Open and close several. Draughts and misalignment are worth noting.', 'פתחו וסגרו כמה מהם. כדאי לרשום רוח פרצים ועקמת.')));

  if (isHouse && profile.floors >= 2) {
    add(item('stairs', 'stairs', L('Лестница между этажами', 'Stepenice između spratova', 'Stairs between floors', 'מדרגות בין הקומות'),
      L('Ступени, перила, скрипы. Лестница на втором этаже должна быть безопасной для вас.', 'Gazišta, ograda, škripanje. Stepenice moraju biti bezbedne za vas.', 'Steps, handrail, creaks. Use only what feels safe for you.', 'מדרגות, מעקה, חריקות. השתמשו רק במה שמרגיש לכם בטוח.')));
    add(item('slab', 'stairs', L('Перекрытие между этажами', 'Međuspratna tavanica', 'Floor slab between storeys', 'תקרה בין הקומות'),
      L('Ищите трещины на потолке первого этажа и заметный прогиб пола. Это наблюдение, не диагноз.', 'Tražite pukotine na plafonu prizemlja i vidljivo ulegnuće poda. To je zapažanje, ne dijagnoza.', 'Look for ceiling cracks on the ground floor and a visible floor dip. This is an observation, not a diagnosis.', 'חפשו סדקים בתקרת קומת הקרקע ושקיעה נראית של הרצפה. זו תצפית, לא אבחנה.')));
  }

  add(item('interior-moisture', 'interior', L('Потолки и углы: влага, плесень, запах', 'Plafoni i uglovi: vlaga, buđ, miris', 'Ceilings and corners: moisture, mould, smell', 'תקרות ופינות: לחות, עובש, ריח'),
    L('Пройдите все комнаты, особенно углы и места у труб. Скрытую влагу так не увидеть.', 'Obiđite sve prostorije, naročito uglove i mesta uz cevi. Skrivena vlaga se ovako ne vidi.', 'Walk every room, especially corners and spots near pipes. Hidden moisture will not show this way.', 'עברו בכל החדרים, במיוחד בפינות וליד צינורות. לחות נסתרת לא תיראה כך.')));
  if (profile.area_m2 >= 100) {
    add(item('rooms-walk', 'interior', L('Обход всех комнат', 'Obilazak svih prostorija', 'Walk-through of all rooms', 'סיור בכל החדרים'),
      profile.rooms
        ? L(`Заявлено: ${profile.rooms} комн., ${profile.area_m2} м². Пройдите каждую и сверьте количество.`, `Navedeno: ${profile.rooms} soba, ${profile.area_m2} m². Obiđite svaku i uporedite broj.`, `Claimed: ${profile.rooms} rooms, ${profile.area_m2} m². Visit each one and compare the count.`, `נטען: ${iso(profile.rooms)} חדרים, ${iso(profile.area_m2)} מ״ר. היכנסו לכל חדר והשוו את המספר.`)
        : L(`Площадь заявлена ${profile.area_m2} м², число комнат неизвестно. Запишите, сколько их на самом деле.`, `Površina navedena ${profile.area_m2} m², broj soba nepoznat. Zapišite koliko ih zaista ima.`, `Area claimed ${profile.area_m2} m², room count unknown. Write down how many there really are.`, `השטח הנטען ${iso(profile.area_m2)} מ״ר, מספר החדרים לא ידוע. רשמו כמה חדרים יש בפועל.`),
      profile.rooms ? 'claimed' : 'unknown'));
  }

  const h = withClaim(profile.heating, L('Посмотрите на источник тепла и документы на него. Не запускайте и не вскрывайте оборудование.', 'Pogledajte izvor toplote i dokumenta za njega. Ne pokrećite i ne otvarajte opremu.', 'Look at the heat source and its papers. Do not start or open the equipment.', 'הסתכלו על מקור החימום ועל המסמכים שלו. אל תפעילו ואל תפתחו את הציוד.'));
  add(item('heat-source', 'heating', L('Источник отопления', 'Izvor grejanja', 'Heat source', 'מקור החימום'), h.guidance, h.basis));
  add(item('heat-distribution', 'heating', L('Радиаторы и трубы: подтёки', 'Radijatori i cevi: curenje', 'Radiators and pipes: leaks', 'רדיאטורים וצינורות: נזילות'),
    L('Ищите следы воды, ржавчину и холодные радиаторы. Эффективность проверяет специалист.', 'Tražite tragove vode, rđu i hladne radijatore. Efikasnost proverava stručnjak.', 'Look for water marks, rust and cold radiators. A specialist checks efficiency.', 'חפשו סימני מים, חלודה ורדיאטורים קרים. את היעילות בודק איש מקצוע.')));
  if (!profile.heating || /gas|boiler|wood|solid|coal|pellet|kotao|drva|газ|котел/i.test(profile.heating)) {
    add(item('heat-flue', 'heating', L('Дымоход и вентиляция котла', 'Dimnjak i ventilacija kotla', 'Flue and boiler ventilation', 'ארובה ואוורור הדוד'),
      L('Только внешний вид. Запах газа — выйти и сообщить в аварийную службу.', 'Samo spoljašnji izgled. Miris gasa — izađite i pozovite hitnu službu.', 'Appearance only. If you smell gas, leave and call the emergency service.', 'מראה חיצוני בלבד. אם מריחים גז, צאו מהמקום והתקשרו לשירותי החירום.')));
  }

  const w = withClaim(profile.water_supply, L('Откройте кран, посмотрите на напор и цвет воды. Качество воды лабораторией не проверяется.', 'Otvorite slavinu, pogledajte pritisak i boju vode. Kvalitet vode ovde se ne ispituje.', 'Run a tap, check pressure and colour. Water quality is not tested here.', 'פתחו ברז, בדקו את הלחץ ואת הצבע. איכות המים לא נבדקת כאן.'));
  add(item('water-supply', 'water', L('Источник водоснабжения', 'Izvor vodosnabdevanja', 'Water source', 'מקור המים'), w.guidance, w.basis));
  add(item('water-leaks', 'water', L('Трубы, краны, подтёки', 'Cevi, slavine, curenje', 'Pipes, taps, leaks', 'צינורות, ברזים, נזילות'),
    L('Загляните под раковины и у стояков. Сырые пятна сфотографируйте.', 'Pogledajte ispod sudopera i uz vertikale. Vlažne mrlje slikajte.', 'Look under sinks and by risers. Photograph damp spots.', 'הציצו מתחת לכיורים וליד הצנרת האנכית. צלמו כתמים רטובים.')));

  const s = withClaim(profile.sewage, L('Узнайте у продавца, куда уходят стоки, и найдите люк или септик.', 'Pitajte prodavca kuda idu otpadne vode i pronađite šaht ili septičku jamu.', 'Ask the seller where waste goes and find the manhole or septic tank.', 'שאלו את המוכר לאן הולכים השפכים ומצאו את שוחת הביוב או את בור הספיגה.'));
  add(item('sewage-type', 'sewage', L('Тип канализации', 'Vrsta kanalizacije', 'Sewage type', 'סוג הביוב'), s.guidance, s.basis));
  if (isHouse && profile.sewage && /septic|septi|септик/i.test(profile.sewage)) {
    add(item('sewage-septic', 'sewage', L('Септик: где находится и когда чистили', 'Septička jama: gde je i kada je čišćena', 'Septic tank: where it is and when it was emptied', 'בור ספיגה: היכן הוא ומתי רוקן'),
      L('Заявлено: септик. Найдите крышку, не открывайте её. Спросите о чистке и о разрешении.', 'Navedeno: septička jama. Pronađite poklopac, ne otvarajte ga. Pitajte za pražnjenje i dozvolu.', 'Claimed: septic tank. Find the lid, do not open it. Ask about emptying and permits.', 'נטען: בור ספיגה. מצאו את המכסה ואל תפתחו אותו. שאלו על ריקון ועל היתרים.'), 'claimed'));
  }
  if (isHouse && profile.water_supply && /well|bunar|колод|скваж/i.test(profile.water_supply)) {
    add(item('water-well', 'water', L('Свой колодец: насос и анализ воды', 'Sopstveni bunar: pumpa i analiza vode', 'Own well: pump and water test', 'באר פרטית: משאבה ובדיקת מים'),
      L('Заявлено: свой колодец. Спросите, есть ли анализ воды. Без анализа качество воды неизвестно.', 'Navedeno: sopstveni bunar. Pitajte postoji li analiza vode. Bez analize kvalitet vode nije poznat.', 'Claimed: own well. Ask whether there is a water test. Without a test the water quality is unknown.', 'נטען: באר פרטית. שאלו אם יש בדיקת מים. בלי בדיקה איכות המים אינה ידועה.'), 'claimed'));
  }
  add(item('sewage-use', 'sewage', L('Сливы и запахи', 'Slivnici i mirisi', 'Drains and smells', 'ניקוזים וריחות'),
    L('Включите воду в ванной и на кухне. Медленный слив и запах запишите.', 'Pustite vodu u kupatilu i kuhinji. Sporo oticanje i miris zapišite.', 'Run water in the bathroom and kitchen. Note slow drains and odours.', 'הפעילו מים בחדר הרחצה ובמטבח. רשמו ניקוז איטי וריחות.')));

  const e = withClaim(profile.electricity, L('Только визуально. Щит не вскрывайте, ничего не включайте под нагрузкой.', 'Samo vizuelno. Ne otvarajte tablu i ne uključujte pod opterećenjem.', 'Visual only. Do not open the panel or load circuits.', 'בדיקה חזותית בלבד. אל תפתחו את הלוח ואל תעמיסו מעגלים.'));
  add(item('elec-panel', 'electrical', L('Электрощит: вид и маркировка', 'Električna tabla: izgled i oznake', 'Electrical panel: look and labels', 'לוח החשמל: מראה וסימונים'), e.guidance, e.basis));
  add(item('elec-sockets', 'electrical', L('Розетки и выключатели', 'Utičnice i prekidači', 'Sockets and switches', 'שקעים ומתגים'),
    L('Следы нагрева, треснувшие накладки, отсутствие заземления на вид — запишите.', 'Tragovi zagrevanja, napukli poklopci — zapišite.', 'Heat marks or cracked covers — write them down.', 'סימני התחממות או מכסים סדוקים — רשמו אותם.')));

  add(item('docs-area', 'documents', L('Площадь по документам', 'Površina prema dokumentima', 'Area per documents', 'השטח לפי המסמכים'),
    L(`Заявлено: ${profile.area_m2} м². Сверьте с выпиской из реестра недвижимости, расхождения не прячьте.`, `Navedeno: ${profile.area_m2} m². Uporedite sa listom nepokretnosti; neslaganja zabeležite.`, `Claimed: ${profile.area_m2} m². Compare with the property register extract; record any difference.`, `נטען: ${iso(profile.area_m2)} מ״ר. השוו לנסח ממרשם המקרקעין ורשמו כל הבדל.`), 'claimed'));
  add(item('docs-permits', 'documents', L('Разрешения и законность построек', 'Dozvole i legalnost objekata', 'Permits and legal status of buildings', 'היתרים ומעמד חוקי של המבנים'),
    profile.country.toLowerCase() === 'serbia'
      ? L('Для Сербии спросите про употребную дозволу и легализацию. Юридическую проверку выполняет юрист.', 'Pitajte za upotrebnu dozvolu i legalizaciju. Pravnu proveru radi advokat.', 'For Serbia ask about the use permit (upotrebna dozvola) and legalisation. A lawyer does the legal check.', 'בסרביה שאלו על היתר השימוש (upotrebna dozvola) ועל הסדרה חוקית. את הבדיקה המשפטית עושה עורך דין.')
      : L('Спросите про разрешение на строительство и ввод в эксплуатацию. Юридическую проверку выполняет юрист.', 'Pitajte za građevinsku i upotrebnu dozvolu. Pravnu proveru radi advokat.', 'Ask about the building and occupancy permits. A lawyer does the legal check.', 'שאלו על היתר הבנייה ועל טופס האכלוס. את הבדיקה המשפטית עושה עורך דין.')));
  add(item('docs-year', 'documents', L('Год постройки и ремонты', 'Godina gradnje i adaptacije', 'Year built and renovations', 'שנת הבנייה ושיפוצים'),
    profile.year_built_claimed
      ? L(`Заявлено: ${profile.year_built_claimed}. Спросите, что ремонтировали и есть ли бумаги.`, `Navedeno: ${profile.year_built_claimed}. Pitajte šta je adaptirano i ima li papira.`, `Claimed: ${profile.year_built_claimed}. Ask what was renovated and whether papers exist.`, `נטען: ${iso(profile.year_built_claimed)}. שאלו מה שופץ והאם יש מסמכים.`)
      : join(UNKNOWN, L('Узнайте год постройки.', 'Saznajte godinu gradnje.', 'Find out the year built.', 'בררו את שנת הבנייה.')),
    profile.year_built_claimed ? 'claimed' : 'unknown'));

  return out;
}

// --- Little Engineer phrases (friendly, a bit ironic, never a technical conclusion) ---
export const ENGINEER_PHRASES: Record<string, I18n[]> = {
  start: [
    L('Каска на месте. Идём смотреть дом, а не гадать по картинкам.', 'Kaciga na glavi. Idemo da vidimo kuću, ne da nagađamo po slikama.', 'Helmet on. Let us look at the house instead of guessing from pictures.', 'הקסדה על הראש. בואו נראה את הבית במקום לנחש לפי תמונות.'),
  ],
  resume: [
    L('С возвращением. Я ничего не потерял, даже карандаш.', 'Dobrodošli nazad. Ništa nisam izgubio, čak ni olovku.', 'Welcome back. I lost nothing, not even my pencil.', 'ברוכים השבים. לא איבדתי כלום, אפילו לא את העיפרון.'),
  ],
  ok: [
    L('Записал: замечаний нет. Но я всё равно осторожен.', 'Zapisano: bez primedbi. Ipak ostajem oprezan.', 'Noted: nothing seen. I stay cautious anyway.', 'נרשם: לא נראתה בעיה. אני בכל זאת נשאר זהיר.'),
    L('Выглядит спокойно. Скрытое я, увы, не вижу.', 'Deluje mirno. Skriveno, nažalost, ne vidim.', 'Looks calm. What is hidden I cannot see, sadly.', 'נראה רגוע. מה שנסתר אני לא רואה, לצערי.'),
  ],
  attention: [
    L('Запомнил. Это повод показать специалисту, а не повод паниковать.', 'Zapamćeno. Razlog da pokažete stručnjaku, ne da paničite.', 'Noted. A reason to show a specialist, not to panic.', 'נרשם. סיבה להראות לאיש מקצוע, לא סיבה להיבהל.'),
    L('Сфотографируйте это. Диагноз пока не ставлю, я только в каске.', 'Slikajte to. Dijagnozu ne postavljam, samo sam u kacigi.', 'Take a photo. I do not diagnose; I only wear the helmet.', 'צלמו את זה. אני לא מאבחן; אני רק חובש קסדה.'),
  ],
  not_applicable: [
    L('Не применимо — понял. Нет доступа тоже честный ответ.', 'Nije primenljivo — razumem. Nema pristupa je takođe iskren odgovor.', 'Not applicable — got it. No access is an honest answer too.', 'לא ניתן לבדוק — הבנתי. גם „אין גישה” היא תשובה כנה.'),
  ],
  not_checked: [
    L('Вернул в «не проверено». Бывает.', 'Vraćeno na „nije provereno“. Dešava se.', 'Back to "not checked". It happens.', 'הוחזר ל„לא נבדק”. קורה.'),
  ],
  comment: [
    L('Комментарий сохранён. Записи лучше памяти.', 'Komentar sačuvan. Beleške su bolje od pamćenja.', 'Comment saved. Notes beat memory.', 'ההערה נשמרה. רישום עדיף על זיכרון.'),
  ],
  question: [
    L('Вопрос записан. Лучше спросить сейчас, чем гадать потом.', 'Pitanje je zapisano. Bolje pitati sada nego nagađati kasnije.', 'Question noted. Better to ask now than to guess later.', 'השאלה נרשמה. עדיף לשאול עכשיו מאשר לנחש אחר כך.'),
  ],
  answer: [
    L('Ответ записан как слова продавца. Верить на слово я не умею, только записывать.', 'Odgovor je zapisan kao reči prodavca. Ne umem da verujem na reč, samo beležim.', 'Answer saved as the seller\'s words. I cannot take anyone at their word, I only take notes.', 'התשובה נשמרה כדברי המוכר. אני לא יודע להאמין על המילה, רק לרשום.'),
  ],
  photo: [
    L('Фото сохранено. Я смотрю на него, но диагнозов не ставлю.', 'Fotografija je sačuvana. Gledam je, ali ne postavljam dijagnoze.', 'Photo saved. I am looking at it, but I do not diagnose.', 'התמונה נשמרה. אני מסתכל עליה, אבל לא מאבחן.'),
  ],
  photo_deleted: [
    L('Фото удалено. Ошибки бывают у всех, даже у инженеров.', 'Fotografija je obrisana. Greše svi, čak i inženjeri.', 'Photo deleted. Everyone slips, even engineers.', 'התמונה נמחקה. כולם טועים, גם מהנדסים.'),
  ],
  done: [
    L('Все пункты пройдены. Теперь вопросы продавцу и эксперту, я не заменяю инженера.', 'Sve stavke su prođene. Sad pitanja za prodavca i stručnjaka; ja ne menjam inženjera.', 'Every item done. Next: seller questions and a real expert. I do not replace an engineer.', 'כל הפריטים נבדקו. עכשיו שאלות למוכר ולמומחה אמיתי. אני לא מחליף מהנדס.'),
  ],
};
