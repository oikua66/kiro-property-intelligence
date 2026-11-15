// Adaptive checklist rules v0.1 (deterministic, no AI). RU / SR (Latin) / EN.
// Wording is preliminary: visual observation and recommended follow-up only.
// Unknown characteristics are never invented: they are marked basis='unknown'.
import type { ChecklistBasis, I18n, PropertyProfile } from './types';

const L = (ru: string, sr: string, en: string): I18n => ({ ru, sr, en });

export const RULES_VERSION = 'adaptive-v0.1';

export const ELEMENTS: Record<string, { order: number; label: I18n }> = {
  site: { order: 1, label: L('Участок', 'Placa i okolina', 'Plot & surroundings') },
  foundation: { order: 2, label: L('Фундамент и цоколь', 'Temelj i sokla', 'Foundation & plinth') },
  walls: { order: 3, label: L('Стены и фасад', 'Zidovi i fasada', 'Walls & facade') },
  roof: { order: 4, label: L('Крыша и чердак', 'Krov i tavan', 'Roof & attic') },
  envelope: { order: 5, label: L('Окна и двери', 'Prozori i vrata', 'Windows & doors') },
  stairs: { order: 6, label: L('Лестница и перекрытия', 'Stepenice i međuspratna konstrukcija', 'Stairs & floor slab') },
  interior: { order: 7, label: L('Помещения', 'Prostorije', 'Rooms') },
  heating: { order: 8, label: L('Отопление', 'Grejanje', 'Heating') },
  water: { order: 9, label: L('Водоснабжение', 'Vodosnabdevanje', 'Water supply') },
  sewage: { order: 10, label: L('Канализация', 'Kanalizacija', 'Sewage') },
  electrical: { order: 11, label: L('Электрика (визуально)', 'Elektrika (vizuelno)', 'Electrics (visual only)') },
  common: { order: 12, label: L('Общие зоны и балкон', 'Zajednički prostori i balkon', 'Common areas & balcony') },
  documents: { order: 13, label: L('Документы', 'Dokumenta', 'Documents') },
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
);
const claimedPrefix = (v: string): I18n =>
  L(`Заявлено: ${v}. Сверьте с тем, что видите. `, `Navedeno: ${v}. Uporedite sa onim što vidite. `, `Claimed: ${v}. Compare with what you see. `);

function withClaim(value: string | undefined, body: I18n): { guidance: I18n; basis: ChecklistBasis } {
  const pre = value ? claimedPrefix(value) : UNKNOWN;
  return {
    basis: value ? 'claimed' : 'unknown',
    guidance: L(pre.ru + body.ru, pre.sr + body.sr, pre.en + body.en),
  };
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
      L('Водоотвод и уклон у стен', 'Odvod vode i nagib uz zidove', 'Water drainage and ground slope near walls'),
      L('Посмотрите, куда стекает вода от дома. Лужи у стен — повод задать вопрос специалисту.', 'Pogledajte kuda otiče voda od kuće. Bare uz zidove su razlog da pitate stručnjaka.', 'See where water flows away from the house. Puddles by the walls are a reason to ask a specialist.')));
    add(item('site-plot', 'site',
      L('Границы участка и постройки', 'Granice placa i pomoćni objekti', 'Plot boundaries and outbuildings'),
      profile.plot_m2
        ? L(`Заявлено: участок ${profile.plot_m2} м². Сравните с оградой и постройками на месте.`, `Navedeno: plac ${profile.plot_m2} m². Uporedite sa ogradom i objektima na licu mesta.`, `Claimed: plot ${profile.plot_m2} m². Compare with fences and outbuildings on site.`)
        : L(UNKNOWN.ru + 'Уточните размер участка и границы по документам.', UNKNOWN.sr + 'Proverite veličinu placa i granice prema dokumentima.', UNKNOWN.en + 'Check plot size and boundaries against documents.'),
      profile.plot_m2 ? 'claimed' : 'unknown'));

    const f = withClaim(profile.foundation_type, L('Ищите видимые трещины и пятна у основания. Скрытое состояние этим осмотром не оценивается.', 'Tražite vidljive pukotine i mrlje pri osnovi. Skriveno stanje ovim pregledom nije obuhvaćeno.', 'Look for visible cracks and stains at the base. Hidden condition is not assessed by this walk-through.'));
    add(item('found-cracks', 'foundation', L('Видимые трещины в цоколе', 'Vidljive pukotine na sokli', 'Visible cracks in the plinth'), f.guidance, f.basis));
    add(item('found-damp', 'foundation',
      L('Сырость, высолы, подвал', 'Vlaga, izlučene soli, podrum', 'Dampness, salt marks, basement'),
      L('Отметьте запах, пятна и белый налёт. Причину определит специалист.', 'Zabeležite miris, mrlje i beli trag. Uzrok utvrđuje stručnjak.', 'Note smell, stains and white deposits. A specialist determines the cause.')));
    add(item('walls-facade', 'walls', L('Фасад: отслоения и пятна', 'Fasada: ljuštenje i mrlje', 'Facade: peeling and stains'),
      L('Осмотрите все стороны дома. Сфотографируйте то, что кажется странным.', 'Pregledajte sve strane kuće. Slikajte ono što deluje čudno.', 'Check every side of the house. Photograph anything that looks odd.')));
    const r = withClaim(profile.roof_type, L('Осматривайте с земли и безопасных мест, на крышу не поднимайтесь.', 'Pregledajte sa zemlje i bezbednih mesta, ne penjite se na krov.', 'Inspect from the ground or safe spots; do not climb onto the roof.'));
    add(item('roof-cover', 'roof', L('Кровля: смещения и просадки', 'Krov: pomeranja i ulegnuća', 'Roof covering: shifted or sagging parts'), r.guidance, r.basis));
    add(item('roof-drain', 'roof', L('Желоба и водостоки', 'Oluci i vertikale', 'Gutters and downpipes'),
      L('Проверьте, нет ли ржавчины, провисаний и сырых полос под ними.', 'Proverite ima li rđe, ulegnuća i vlažnih tragova ispod.', 'Check for rust, sagging and wet streaks beneath.')));
    add(item('attic', 'roof', L('Чердак: следы протечек', 'Tavan: tragovi prokišnjavanja', 'Attic: signs of leaks'),
      L('Если доступ есть, посмотрите на пятна, плесень и свет сквозь кровлю. Нет доступа — отметьте «не применимо».', 'Ako ima pristupa, pogledajte mrlje, buđ i svetlo kroz krov. Bez pristupa označite „nije primenljivo“.', 'If accessible, look for stains, mould and daylight through the roof. No access — mark "not applicable".')));
  }

  if (isHouse || isApartment) {
    add(item('walls-cracks', 'walls', L('Трещины в стенах', 'Pukotine u zidovima', 'Cracks in walls'),
      L('Отметьте место, длину и фото. Не делайте выводов о причине, это работа специалиста.', 'Zabeležite mesto, dužinu i fotografiju. Ne zaključujte o uzroku, to radi stručnjak.', 'Note location, length and a photo. Do not guess the cause; that is a specialist\'s job.')));
  }
  if (isApartment) {
    add(item('apt-common', 'common', L('Подъезд, лестница, лифт', 'Ulaz, stepenište, lift', 'Entrance, stairwell, lift'),
      L('Посмотрите на общее состояние, освещение и запахи.', 'Pogledajte opšte stanje, osvetljenje i mirise.', 'Look at general condition, lighting and smells.')));
    add(item('apt-balcony', 'common', L('Балкон или лоджия', 'Balkon ili lođa', 'Balcony or loggia'),
      L('Видимые трещины, следы воды и состояние ограждения. Не нагружайте конструкцию.', 'Vidljive pukotine, tragovi vode i stanje ograde. Ne opterećujte konstrukciju.', 'Visible cracks, water marks and railing condition. Do not load the structure.')));
  }

  add(item('win-doors', 'envelope', L('Окна и двери: открывание и уплотнения', 'Prozori i vrata: otvaranje i zaptivke', 'Windows and doors: opening and seals'),
    L('Откройте и закройте несколько. Сквозняк и перекос стоит записать.', 'Otvorite i zatvorite nekoliko. Promaju i iskrivljenje vredi zabeležiti.', 'Open and close several. Draughts and misalignment are worth noting.')));

  if (isHouse && profile.floors >= 2) {
    add(item('stairs', 'stairs', L('Лестница между этажами', 'Stepenice između spratova', 'Stairs between floors'),
      L('Ступени, перила, скрипы. Лестница на втором этаже должна быть безопасной для вас.', 'Gazišta, ograda, škripanje. Stepenice moraju biti bezbedne za vas.', 'Steps, handrail, creaks. Use only what feels safe for you.')));
    add(item('slab', 'stairs', L('Перекрытие между этажами', 'Međuspratna tavanica', 'Floor slab between storeys'),
      L('Ищите трещины на потолке первого этажа и заметный прогиб пола. Это наблюдение, не диагноз.', 'Tražite pukotine na plafonu prizemlja i vidljivo ulegnuće poda. To je zapažanje, ne dijagnoza.', 'Look for ceiling cracks on the ground floor and a visible floor dip. This is an observation, not a diagnosis.')));
  }

  add(item('interior-moisture', 'interior', L('Потолки и углы: влага, плесень, запах', 'Plafoni i uglovi: vlaga, buđ, miris', 'Ceilings and corners: moisture, mould, smell'),
    L('Пройдите все комнаты, особенно углы и места у труб. Скрытую влагу так не увидеть.', 'Obiđite sve prostorije, naročito uglove i mesta uz cevi. Skrivena vlaga se ovako ne vidi.', 'Walk every room, especially corners and spots near pipes. Hidden moisture will not show this way.')));
  if (profile.area_m2 >= 100) {
    add(item('rooms-walk', 'interior', L('Обход всех комнат', 'Obilazak svih prostorija', 'Walk-through of all rooms'),
      profile.rooms
        ? L(`Заявлено: ${profile.rooms} комн., ${profile.area_m2} м². Пройдите каждую и сверьте количество.`, `Navedeno: ${profile.rooms} soba, ${profile.area_m2} m². Obiđite svaku i uporedite broj.`, `Claimed: ${profile.rooms} rooms, ${profile.area_m2} m². Visit each one and compare the count.`)
        : L(`Площадь заявлена ${profile.area_m2} м², число комнат неизвестно. Запишите, сколько их на самом деле.`, `Površina navedena ${profile.area_m2} m², broj soba nepoznat. Zapišite koliko ih zaista ima.`, `Area claimed ${profile.area_m2} m², room count unknown. Write down how many there really are.`),
      profile.rooms ? 'claimed' : 'unknown'));
  }

  const h = withClaim(profile.heating, L('Посмотрите на источник тепла и документы на него. Не запускайте и не вскрывайте оборудование.', 'Pogledajte izvor toplote i dokumenta za njega. Ne pokrećite i ne otvarajte opremu.', 'Look at the heat source and its papers. Do not start or open the equipment.'));
  add(item('heat-source', 'heating', L('Источник отопления', 'Izvor grejanja', 'Heat source'), h.guidance, h.basis));
  add(item('heat-distribution', 'heating', L('Радиаторы и трубы: подтёки', 'Radijatori i cevi: curenje', 'Radiators and pipes: leaks'),
    L('Ищите следы воды, ржавчину и холодные радиаторы. Эффективность проверяет специалист.', 'Tražite tragove vode, rđu i hladne radijatore. Efikasnost proverava stručnjak.', 'Look for water marks, rust and cold radiators. A specialist checks efficiency.')));
  add(item('heat-flue', 'heating', L('Дымоход и вентиляция котла', 'Dimnjak i ventilacija kotla', 'Flue and boiler ventilation'),
    L('Только внешний вид. Запах газа — выйти и сообщить в аварийную службу.', 'Samo spoljašnji izgled. Miris gasa — izađite i pozovite hitnu službu.', 'Appearance only. If you smell gas, leave and call the emergency service.')));

  const w = withClaim(profile.water_supply, L('Откройте кран, посмотрите на напор и цвет воды. Качество воды лабораторией не проверяется.', 'Otvorite slavinu, pogledajte pritisak i boju vode. Kvalitet vode ovde se ne ispituje.', 'Run a tap, check pressure and colour. Water quality is not tested here.'));
  add(item('water-supply', 'water', L('Источник водоснабжения', 'Izvor vodosnabdevanja', 'Water source'), w.guidance, w.basis));
  add(item('water-leaks', 'water', L('Трубы, краны, подтёки', 'Cevi, slavine, curenje', 'Pipes, taps, leaks'),
    L('Загляните под раковины и у стояков. Сырые пятна сфотографируйте.', 'Pogledajte ispod sudopera i uz vertikale. Vlažne mrlje slikajte.', 'Look under sinks and by risers. Photograph damp spots.')));

  const s = withClaim(profile.sewage, L('Узнайте у продавца, куда уходят стоки, и найдите люк или септик.', 'Pitajte prodavca kuda idu otpadne vode i pronađite šaht ili septičku jamu.', 'Ask the seller where waste goes and find the manhole or septic tank.'));
  add(item('sewage-type', 'sewage', L('Тип канализации', 'Vrsta kanalizacije', 'Sewage type'), s.guidance, s.basis));
  add(item('sewage-use', 'sewage', L('Сливы и запахи', 'Slivnici i mirisi', 'Drains and smells'),
    L('Включите воду в ванной и на кухне. Медленный слив и запах запишите.', 'Pustite vodu u kupatilu i kuhinji. Sporo oticanje i miris zapišite.', 'Run water in the bathroom and kitchen. Note slow drains and odours.')));

  const e = withClaim(profile.electricity, L('Только визуально. Щит не вскрывайте, ничего не включайте под нагрузкой.', 'Samo vizuelno. Ne otvarajte tablu i ne uključujte pod opterećenjem.', 'Visual only. Do not open the panel or load circuits.'));
  add(item('elec-panel', 'electrical', L('Электрощит: вид и маркировка', 'Električna tabla: izgled i oznake', 'Electrical panel: look and labels'), e.guidance, e.basis));
  add(item('elec-sockets', 'electrical', L('Розетки и выключатели', 'Utičnice i prekidači', 'Sockets and switches'),
    L('Следы нагрева, треснувшие накладки, отсутствие заземления на вид — запишите.', 'Tragovi zagrevanja, napukli poklopci — zapišite.', 'Heat marks or cracked covers — write them down.')));

  add(item('docs-area', 'documents', L('Площадь по документам', 'Površina prema dokumentima', 'Area per documents'),
    L(`Заявлено: ${profile.area_m2} м². Сверьте с выпиской из реестра недвижимости, расхождения не прячьте.`, `Navedeno: ${profile.area_m2} m². Uporedite sa listom nepokretnosti; neslaganja zabeležite.`, `Claimed: ${profile.area_m2} m². Compare with the property register extract; record any difference.`), 'claimed'));
  add(item('docs-permits', 'documents', L('Разрешения и законность построек', 'Dozvole i legalnost objekata', 'Permits and legal status of buildings'),
    profile.country.toLowerCase() === 'serbia'
      ? L('Для Сербии спросите про употребную дозволу и легализацию. Юридическую проверку выполняет юрист.', 'Pitajte za upotrebnu dozvolu i legalizaciju. Pravnu proveru radi advokat.', 'For Serbia ask about the use permit (upotrebna dozvola) and legalisation. A lawyer does the legal check.')
      : L('Спросите про разрешение на строительство и ввод в эксплуатацию. Юридическую проверку выполняет юрист.', 'Pitajte za građevinsku i upotrebnu dozvolu. Pravnu proveru radi advokat.', 'Ask about the building and occupancy permits. A lawyer does the legal check.')));
  add(item('docs-year', 'documents', L('Год постройки и ремонты', 'Godina gradnje i adaptacije', 'Year built and renovations'),
    profile.year_built_claimed
      ? L(`Заявлено: ${profile.year_built_claimed}. Спросите, что ремонтировали и есть ли бумаги.`, `Navedeno: ${profile.year_built_claimed}. Pitajte šta je adaptirano i ima li papira.`, `Claimed: ${profile.year_built_claimed}. Ask what was renovated and whether papers exist.`)
      : L(UNKNOWN.ru + 'Узнайте год постройки.', UNKNOWN.sr + 'Saznajte godinu gradnje.', UNKNOWN.en + 'Find out the year built.'),
    profile.year_built_claimed ? 'claimed' : 'unknown'));

  return out;
}

// --- Little Engineer phrases (friendly, a bit ironic, never a technical conclusion) ---
export const ENGINEER_PHRASES: Record<string, I18n[]> = {
  start: [
    L('Каска на месте. Идём смотреть дом, а не гадать по картинкам.', 'Kaciga na glavi. Idemo da vidimo kuću, ne da nagađamo po slikama.', 'Helmet on. Let us look at the house instead of guessing from pictures.'),
  ],
  resume: [
    L('С возвращением. Я ничего не потерял, даже карандаш.', 'Dobrodošli nazad. Ništa nisam izgubio, čak ni olovku.', 'Welcome back. I lost nothing, not even my pencil.'),
  ],
  ok: [
    L('Записал: замечаний нет. Но я всё равно осторожен.', 'Zapisano: bez primedbi. Ipak ostajem oprezan.', 'Noted: nothing seen. I stay cautious anyway.'),
    L('Выглядит спокойно. Скрытое я, увы, не вижу.', 'Deluje mirno. Skriveno, nažalost, ne vidim.', 'Looks calm. What is hidden I cannot see, sadly.'),
  ],
  attention: [
    L('Запомнил. Это повод показать специалисту, а не повод паниковать.', 'Zapamćeno. Razlog da pokažete stručnjaku, ne da paničite.', 'Noted. A reason to show a specialist, not to panic.'),
    L('Сфотографируйте это. Диагноз пока не ставлю, я только в каске.', 'Slikajte to. Dijagnozu ne postavljam, samo sam u kacigi.', 'Take a photo. I do not diagnose; I only wear the helmet.'),
  ],
  not_applicable: [
    L('Не применимо — понял. Нет доступа тоже честный ответ.', 'Nije primenljivo — razumem. Nema pristupa je takođe iskren odgovor.', 'Not applicable — got it. No access is an honest answer too.'),
  ],
  not_checked: [
    L('Вернул в «не проверено». Бывает.', 'Vraćeno na „nije provereno“. Dešava se.', 'Back to "not checked". It happens.'),
  ],
  comment: [
    L('Комментарий сохранён. Записи лучше памяти.', 'Komentar sačuvan. Beleške su bolje od pamćenja.', 'Comment saved. Notes beat memory.'),
  ],
  question: [
    L('Вопрос записан. Лучше спросить сейчас, чем гадать потом.', 'Pitanje je zapisano. Bolje pitati sada nego nagađati kasnije.', 'Question noted. Better to ask now than to guess later.'),
  ],
  answer: [
    L('Ответ записан как слова продавца. Верить на слово я не умею, только записывать.', 'Odgovor je zapisan kao reči prodavca. Ne umem da verujem na reč, samo beležim.', 'Answer saved as the seller\'s words. I cannot take anyone at their word, I only take notes.'),
  ],
  photo: [
    L('Фото сохранено. Я смотрю на него, но диагнозов не ставлю.', 'Fotografija je sačuvana. Gledam je, ali ne postavljam dijagnoze.', 'Photo saved. I am looking at it, but I do not diagnose.'),
  ],
  photo_deleted: [
    L('Фото удалено. Ошибки бывают у всех, даже у инженеров.', 'Fotografija je obrisana. Greše svi, čak i inženjeri.', 'Photo deleted. Everyone slips, even engineers.'),
  ],
  done: [
    L('Все пункты пройдены. Теперь вопросы продавцу и эксперту, я не заменяю инженера.', 'Sve stavke su prođene. Sad pitanja za prodavca i stručnjaka; ja ne menjam inženjera.', 'Every item done. Next: seller questions and a real expert. I do not replace an engineer.'),
  ],
};
