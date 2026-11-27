# Your Little Engineer — K-040: public content package
**MASTER handoff · 27 November 2026 · Kiroween edition**

## Implementation instructions (internal; do not publish this section)

After K-039, integrate the copy below into the existing application. No changes to engineering workflow, data model, infrastructure, authentication, payments or design system. No new dependencies. Use existing mascot and localization system.

- Add the short introduction on the start page, above the existing two entry buttons. Keep the buttons prominent on mobile.
- Add a compact footer to public/application screens without obstructing navigation.
- Add informational pages for Terms of Service, Privacy Policy, Business Model & Roadmap. Use existing navigation and simple reusable text-page styling, including RTL for Hebrew. The contact link is mailto:consulting@koretskiy.com.
- Use the text for the selected locale: EN, RU, SR Latin, SR Cyrillic, HE. English is default. Do not translate the brand names, email, legal registration name or company identifiers. Add the common legal identity block to Terms and Privacy in all languages. Display the common provider reference links in Privacy.
- The Kiroween/free competition edition labels are conditional on DEMO_MODE_ENABLED. The commercial model is a roadmap, not an offer or a checkout. Do not implement payments, subscriptions or an agency portal now.
- No new consent checkboxes. Do not claim compliance certification, confirmed DPA, guaranteed deletion, exact retention periods or disabled provider data collection without evidence.
- The legal copy here is a draft for owner approval, not confirmation of O6/O7 closure. Before public release of the legal policy, owner must confirm applicable processing bases, actual retention/deletion procedure and provider account settings/transfer safeguards; use provider documentation, not assumptions. If these facts cannot yet be confirmed, do not present the draft as a final verified policy.
- Keep links to public pages usable without login; return to the previous application screen without losing the current case. No new legal gate within the property workflow.
- Publish to Production after owner approval of legal copy; check start page, footer and navigation in EN and HE, and all locale labels. Don't run AI merely to check static pages.

## Common legal identity block — use unchanged on Terms and Privacy

OLEKSANDR KORETSKIY PR AGENCIJA ZA TEHNIČKI KONSALTING FUTOG  
Dr. Milana Kostića 4A, 21410 Futog, Novi Sad, Serbia  
MB: 68055407 · PIB: 115052587  
consulting@koretskiy.com

Concept: Koretskiy Consulting · Development: Just2Digi

## Common provider reference links — Privacy

- OpenAI — https://openai.com/business-data/
- Kiro / AWS — https://kiro.dev/docs/cli/privacy-and-security/data-protection/
- Vercel — https://vercel.com/legal
- Neon — https://neon.com/security
- OVHcloud — https://www.ovhcloud.com/en/personal-data-protection/legal-privacy-security/
- Contabo — https://docs.contabo.com/docs/dpa/dpa/
- Serbian Commissioner for Information of Public Importance and Personal Data Protection — https://poverenik.rs/

# EN — English

## Home

**Buy a property with an engineer by your side.**

Meet Your Little Engineer — your personal AI-powered engineering assistant when choosing a house or apartment.

Send me a property listing, photos or documents. I'll help you understand what you're buying, spot potential risks, prepare questions for the seller and guide you through an inspection. My specialist team can perform engineering calculations when the necessary data is available.

At the end, you'll receive a clear report with findings and recommended next steps.

- Understand the property before your visit.
- Know what to ask and what to check.
- Avoid unnecessary preliminary expert trips and focus professional inspections where they matter.

**Try a ready example** · **Check my own property**

Competition edition: free to use during Kiroween. A prepared fictional example lets you explore the complete workflow without entering all the data yourself.

Small print: Preliminary engineering assistance, not a substitute for an on-site professional inspection or legal advice.

## Footer

Concept by Koretskiy Consulting · Developed by Just2Digi  
consulting@koretskiy.com  
Terms of Service · Privacy Policy · Business Model & Roadmap · Contact  
© 2026 Koretskiy Consulting.  
Kiroween 2026 Edition · Built with Kiro [competition only]

## Terms of Service

**Your Little Engineer** — Draft, 27 November 2026

### About the service
The service helps potential buyers review property materials, identify possible engineering risks, prepare inspections and obtain preliminary recommendations. The operator is identified below. The competition edition is free; future paid services will have separate terms.

### Engineering limitations
AI-assisted assessments are informational and may be incomplete or inaccurate. They are not certified surveys, valuations, engineering certifications or legal opinions. Verify important findings with qualified professionals before purchase, repair or renovation. Do not undertake dangerous electrical, structural or other work based solely on the application.

### Materials and acceptable use
Use public listings and materials you are entitled to provide. Do not submit unlawfully obtained materials, unnecessary sensitive personal information or confidential information you are not authorised to share. Respect website access restrictions and third-party rights. Do not misuse the service or attempt to access another user's case.

### Demonstration
The prepared example and its inspection measurements are fictional. Calculations using these values illustrate the service's capabilities; they are not measurements of an actual property.

### Availability, rights and liability
The competition service is experimental and may be changed or interrupted. Original branding and characters are protected by applicable intellectual property rights; published source code is governed by its applicable licence. Third-party materials remain subject to their own rights. To the extent permitted by law, the operator is not liable for losses resulting from reliance on unverified AI recommendations. Nothing excludes non-waivable legal rights.

### Operator and contact
[Insert common legal identity block.]

## Privacy Policy

**Your Little Engineer** — Draft, 27 November 2026

### Controller and contact
[Insert common legal identity block.]

### Information and purpose
We process information needed to provide the requested property assessment: listing URLs and descriptions, photos and documents, inspection notes, measurements, questions and answers, generated reports, session/security records and account information where applicable. Information is used to perform assessments, support inspections, provide results, maintain security and handle requests.

### Legal bases
The applicable legal bases must be established for each processing purpose under Serbian data protection law and other applicable legislation. Proposed bases for confirmation include providing the requested service, legitimate interests in security and service operation where appropriate, and compliance with legal obligations.

### Technology providers
OpenAI supports AI analysis and translation; Kiro/AWS supports specialist agents; Vercel hosts the application; Neon provides database and authentication services; OVHcloud stores files; Contabo hosts runtime infrastructure. Relevant information may be sent to these services to perform the requested functions. Processing may take place outside Serbia. Kiro documents US storage for free and individual accounts and potential content use for service improvement depending on account settings. See provider documentation below. Actual account settings, applicable contracts and international transfer safeguards must be confirmed before this policy is finalised.

### Minimisation and storage
The service uses private storage and case-level access controls. Unnecessary identifying information is minimised where supported by the workflow. Avoid uploading sensitive or confidential documents unless appropriately authorised and necessary. Retention must be limited to the purposes of assessment, legitimate operational needs and applicable legal obligations. Actual storage periods and deletion arrangements remain to be confirmed. Do not assume that closing the browser deletes the case.

### Rights
Subject to applicable law, you may request access, correction, deletion, restriction, portability or object to processing, and complain to the competent data protection authority. Send requests to consulting@koretskiy.com. Requests are handled in accordance with applicable law. The current edition does not offer a self-service deletion function.

### Demonstration
The prepared example contains fictional information. Additional materials submitted during any session are subject to the same data-handling rules.

[Insert common provider reference links.]

## Business Model & Roadmap

**Affordable preliminary engineering expertise for property buyers.**

Your Little Engineer makes it easier to identify technical risks before committing to a purchase, prepare evidence for specialists and avoid unnecessary preliminary expert trips. It can reduce travel, consultation time and repeated visits; it does not replace a certified inspection when one is needed.

### Planned commercial services
- Pay per property: free initial screening followed by a paid inspection-assistance package, specialist assessments, calculations and final report.
- Subscription: for active buyers, investors and professionals assessing multiple properties.
- Agency packages: assessments for multiple properties, structured reports and remote inspection assistance.

### Development roadmap
Trusted representatives conducting remote inspections; a network of qualified engineers; estimated renovation costs; assessment history and report updates; reuse of reports subject to permissions and privacy requirements; dedicated agency workspaces; international expansion.

The competition edition is free. Commercial packages and prices will be announced separately; these features are planned, not an existing paid offer.

# RU — Русский

## Главная

**Покупай недвижимость с инженером рядом.**

Маленький инженер — твой персональный AI-помощник при выборе дома или квартиры.

Пришли ссылку на объявление, фотографии или документы. Я помогу разобраться в объекте, заметить возможные риски, подготовить вопросы продавцу и провести осмотр. Моя команда специалистов выполнит инженерные расчёты, если есть необходимые данные.

В конце ты получишь понятный отчёт с выводами и планом дальнейших действий.

- Разберись в объекте до визита.
- Узнай, что спросить и что проверить.
- Избегай лишних предварительных выездов экспертов и привлекай специалистов там, где это действительно необходимо.

**Попробовать на готовом примере** · **Проверить свой объект**

Конкурсная версия бесплатна на период Kiroween. Подготовленный вымышленный пример позволяет познакомиться со всем процессом без ручного ввода всех данных.

Мелкий текст: предварительная инженерная помощь не заменяет очное профессиональное обследование или юридическую консультацию.

## Футер

Концепция — Koretskiy Consulting · Разработка — Just2Digi  
consulting@koretskiy.com  
Условия использования · Политика конфиденциальности · Бизнес-модель и развитие · Контакты  
© 2026 Koretskiy Consulting.  
Конкурсная версия Kiroween 2026 · Создано с Kiro [только конкурс]

## Условия использования

**Your Little Engineer** — проект от 27 ноября 2026 г.

### О сервисе
Сервис помогает покупателям изучать материалы, выявлять возможные инженерные риски, готовить осмотр и получать предварительные рекомендации. Оператор указан ниже. Конкурсная версия бесплатна; будущие платные услуги будут регулироваться отдельными условиями.

### Ограничения
Оценки AI имеют информационный характер, могут быть неполными или ошибочными и не являются сертифицированным обследованием, оценкой стоимости, инженерным сертификатом или юридическим заключением. Важные выводы проверяйте с квалифицированными специалистами до покупки или ремонта. Не выполняйте опасные работы только на основании рекомендаций приложения.

### Материалы и использование
Предоставляйте публичные объявления и материалы, которые вправе использовать. Не загружайте незаконно полученные сведения, ненужные чувствительные персональные данные или конфиденциальные материалы без разрешения. Соблюдайте ограничения доступа сайтов и права третьих лиц. Не пытайтесь получить доступ к чужим объектам в сервисе.

### Демонстрация
Подготовленный пример и его измерения вымышлены. Расчёты на этих данных демонстрируют возможности сервиса, а не реальные измерения.

### Доступность и ответственность
Конкурсный сервис экспериментальный и может изменяться или временно не работать. Брендинг и персонажи защищаются применимыми правами; опубликованный код регулирует его лицензия. Права на сторонние материалы сохраняются. В пределах, разрешённых законом, оператор не отвечает за потери вследствие использования непроверенных AI-рекомендаций. Неотчуждаемые законные права сохраняются.

### Оператор и контакты
[Вставить общий юридический блок.]

## Политика конфиденциальности

**Your Little Engineer** — проект от 27 ноября 2026 г.

### Оператор
[Вставить общий юридический блок.]

### Данные и цели
Обрабатываются необходимые для оценки сведения: ссылки и описания объявлений, фотографии, документы, заметки и измерения осмотра, вопросы и ответы, отчёты, технические сведения о сессиях и безопасности, а при наличии аккаунта — данные аккаунта. Цели: оценка объекта, сопровождение осмотра, предоставление результата, безопасность и обработка обращений.

### Правовые основания
Основания по каждой цели определяются согласно сербскому законодательству и иным применимым требованиям. Предлагаемые основания, подлежащие подтверждению: предоставление запрошенной услуги, обоснованные законные интересы в обеспечении безопасности и работы сервиса, исполнение юридических обязанностей.

### Поставщики
OpenAI — анализ и перевод; Kiro/AWS — специалисты; Vercel — хостинг; Neon — база и авторизация; OVHcloud — файлы; Contabo — серверная среда. Необходимые данные могут передаваться этим сервисам и обрабатываться за пределами Сербии. Kiro указывает на хранение содержимого бесплатных и индивидуальных аккаунтов в США и возможность использования для улучшения сервиса в зависимости от настроек. Фактические настройки аккаунтов, договоры и гарантии трансграничной передачи необходимо подтвердить до утверждения политики.

### Минимизация и хранение
Используются приватное хранилище и разграничение доступа по объектам. Избыточные идентифицирующие сведения минимизируются там, где это поддерживается процессом. Не загружайте чувствительные или конфиденциальные материалы без необходимости и полномочий. Хранение ограничивается целями оценки, обоснованными операционными потребностями и применимыми правовыми обязанностями. Фактические сроки и порядок удаления подлежат подтверждению. Закрытие браузера не означает удаления объекта.

### Права
В соответствии с применимым законодательством можно запросить доступ, исправление, удаление, ограничение, переносимость данных или возразить против обработки, а также обратиться в компетентный орган. Запросы: consulting@koretskiy.com. Обращения рассматриваются согласно закону. Самостоятельное удаление через интерфейс в текущей версии не предусмотрено.

### Демо
Подготовленный пример вымышленный. Дополнительные материалы пользователя в любой сессии обрабатываются по тем же правилам.

[Вставить общие ссылки поставщиков.]

## Бизнес-модель и развитие

**Доступная предварительная инженерная экспертиза для покупателей.**

Инженер помогает выявить риски до покупки, собрать сведения для специалистов и сократить ненужные предварительные выезды. Экономятся время, поездки и повторные консультации, но не отменяется необходимое сертифицированное обследование.

### Планируемые услуги
- Разовая оплата: бесплатный первичный скрининг, платный пакет сопровождения осмотра, заключений специалистов, расчётов и итогового отчёта.
- Подписка: для активных покупателей, инвесторов и профессионалов, оценивающих несколько объектов.
- Пакеты для агентств: оценка нескольких объектов, структурированные отчёты, дистанционный осмотр.

### Развитие
Доверенный дистанционный осмотр; сеть квалифицированных инженеров; ориентировочные расходы на ремонт; история оценок и актуализация отчётов; повторное использование отчётов с соблюдением прав и приватности; кабинеты агентств; международное расширение.

Конкурсная версия бесплатна. Коммерческие пакеты и цены будут объявлены отдельно; это планы, а не действующее платное предложение.

# SR Latin — Srpski

## Početna

**Kupuj nekretninu uz inženjera na svojoj strani.**

Your Little Engineer je tvoj lični AI pomoćnik pri izboru kuće ili stana.

Pošalji mi oglas, fotografije ili dokumente. Pomoći ću ti da razumeš nekretninu, uočiš moguće rizike, pripremiš pitanja za prodavca i obaviš pregled. Moj tim stručnjaka može da izvrši inženjerske proračune kada su dostupni potrebni podaci.

Na kraju dobijaš jasan izveštaj sa nalazima i preporučenim narednim koracima.

- Upoznaj nekretninu pre posete.
- Saznaj šta da pitaš i proveriš.
- Izbegni nepotrebne preliminarne izlaske stručnjaka na teren.

**Isprobaj gotov primer** · **Proveri svoju nekretninu**

Takmičarska verzija je besplatna tokom takmičenja Kiroween. Pripremljeni izmišljeni primer omogućava ti da isprobaš ceo postupak bez ručnog unošenja svih podataka.

Preliminarna inženjerska pomoć ne zamenjuje stručni pregled na licu mesta niti pravni savet.

## Podnožje

Koncept — Koretskiy Consulting · Razvoj — Just2Digi  
consulting@koretskiy.com  
Uslovi korišćenja · Politika privatnosti · Poslovni model i razvoj · Kontakt  
© 2026 Koretskiy Consulting.  
Kiroween 2026 · Izrađeno uz Kiro [samo takmičenje]

## Uslovi korišćenja

**Your Little Engineer** — nacrt, 27. novembar 2026.

### O usluzi
Usluga pomaže kupcima da razmotre materijale o nekretnini, prepoznaju moguće tehničke rizike, pripreme pregled i dobiju preliminarne preporuke. Operator je naveden ispod. Takmičarska verzija je besplatna; buduće plaćene usluge imaće posebne uslove.

### Ograničenja
AI procene su informativne i mogu biti nepotpune ili netačne. One nisu sertifikovani stručni pregled, procena tržišne vrednosti, inženjerski sertifikat niti pravno mišljenje. Važne nalaze proveri sa kvalifikovanim stručnjacima pre kupovine ili renoviranja. Ne obavljaj opasne radove samo na osnovu preporuka aplikacije.

### Materijali i korišćenje
Koristi javne oglase i materijale koje imaš pravo da dostaviš. Ne dostavljaj nezakonito pribavljene materijale, nepotrebne osetljive lične podatke ili poverljive informacije bez ovlašćenja. Poštuj ograničenja pristupa sajtovima i prava trećih lica. Ne pokušavaj da pristupiš tuđim predmetima.

### Demonstracija
Pripremljeni primer i njegova merenja su izmišljeni. Proračuni na tim podacima prikazuju mogućnosti usluge, a ne stvarna merenja.

### Dostupnost i odgovornost
Takmičarska usluga je eksperimentalna i može biti promenjena ili privremeno nedostupna. Brend i originalni likovi zaštićeni su primenljivim pravima; objavljeni izvorni kod podleže svojoj licenci. Prava trećih lica na materijale ostaju na snazi. U meri dozvoljenoj zakonom, operator ne odgovara za gubitke nastale oslanjanjem na neproverene AI preporuke. Zakonska prava koja se ne mogu isključiti ostaju na snazi.

### Operator i kontakt
[Insert common legal identity block.]

## Politika privatnosti

**Your Little Engineer** — nacrt, 27. novembar 2026.

### Rukovalac i kontakt
[Insert common legal identity block.]

### Podaci i svrhe
Obrađujemo podatke potrebne za traženu procenu: linkove i opise oglasa, fotografije, dokumente, beleške i merenja, pitanja i odgovore, izveštaje, podatke o sesiji i bezbednosti i, kada postoji nalog, podatke naloga. Svrhe su procena nekretnine, podrška pregledu, dostavljanje rezultata, bezbednost i odgovaranje na zahteve.

### Pravni osnov
Pravni osnov za svaku svrhu određuje se prema propisima Srbije i drugim primenljivim propisima. Predloženi osnovi za potvrdu uključuju pružanje tražene usluge, opravdane legitimne interese za bezbednost i rad usluge i ispunjavanje zakonskih obaveza.

### Tehnološki pružaoci usluga
OpenAI pruža analizu i prevod; Kiro/AWS podržava specijalizovane agente; Vercel pruža hosting; Neon bazu i autentifikaciju; OVHcloud skladištenje fajlova; Contabo serversku infrastrukturu. Potrebni podaci mogu biti prosleđeni ovim uslugama i obrađivani van Srbije. Kiro navodi čuvanje sadržaja besplatnih i individualnih naloga u SAD i moguću upotrebu za unapređenje usluge zavisno od podešavanja. Stvarna podešavanja, ugovori i zaštitne mere međunarodnog prenosa moraju se potvrditi pre usvajanja politike.

### Minimizacija i čuvanje
Koriste se privatno skladištenje i kontrole pristupa po predmetu. Nepotrebni identifikacioni podaci se minimizuju gde proces to omogućava. Ne dostavljaj nepotrebne ili neovlašćene osetljive i poverljive informacije. Čuvanje je ograničeno svrhama procene, opravdanim operativnim potrebama i zakonskim obavezama. Stvarni rokovi i postupak brisanja treba da se potvrde. Zatvaranje pregledača ne znači brisanje predmeta.

### Prava
U skladu sa zakonom, možeš tražiti pristup, ispravku, brisanje, ograničenje, prenosivost podataka ili uložiti prigovor, kao i podneti pritužbu nadležnom organu. Zahtevi: consulting@koretskiy.com. Zahtevi se razmatraju prema primenljivim propisima. Trenutna verzija ne omogućava samostalno brisanje kroz interfejs.

### Demonstracija
Pripremljeni primer je izmišljen. Dodatni materijali korisnika u bilo kojoj sesiji podležu istim pravilima.

[Insert common provider reference links.]

## Poslovni model i razvoj

**Pristupačna preliminarna inženjerska ekspertiza za kupce nekretnina.**

Pomoćnik olakšava prepoznavanje tehničkih rizika, pripremu podataka za stručnjake i izbegavanje nepotrebnih preliminarnih izlazaka na teren. Može smanjiti vreme, troškove putovanja i ponovljene konsultacije, ali ne zamenjuje neophodan sertifikovani pregled.

### Planirane usluge
- Plaćanje po nekretnini: besplatna početna procena, zatim plaćeni paket podrške pregledu, stručnih mišljenja, proračuna i završnog izveštaja.
- Pretplata: za aktivne kupce, investitore i profesionalce koji procenjuju više nekretnina.
- Paketi za agencije: procene više nekretnina, strukturisani izveštaji i daljinska podrška pregledu.

### Dalji razvoj
Daljinski pregled preko poverljivog predstavnika; mreža kvalifikovanih inženjera; procena troškova renoviranja; istorija procena i ažuriranje izveštaja; ponovna upotreba izveštaja uz poštovanje prava i privatnosti; radni prostori za agencije; širenje na međunarodna tržišta.

Takmičarska verzija je besplatna. Komercijalni paketi i cene biće objavljeni posebno; ovo su planovi, a ne postojeća plaćena ponuda.

# SR Cyrillic — Српски

## Почетна

**Купуј некретнину уз инжењера на својој страни.**

Your Little Engineer је твој лични AI помоћник при избору куће или стана.

Пошаљи ми оглас, фотографије или документе. Помоћи ћу ти да разумеш некретнину, уочиш могуће ризике, припремиш питања за продавца и обавиш преглед. Мој тим стручњака може да изврши инжењерске прорачуне када су доступни потребни подаци.

На крају добијаш јасан извештај са налазима и препорученим наредним корацима.

- Упознај некретнину пре посете.
- Сазнај шта да питаш и провериш.
- Избегни непотребне прелиминарне изласке стручњака на терен.

**Испробај готов пример** · **Провери своју некретнину**

Такмичарска верзија је бесплатна током такмичења Kiroween. Припремљени измишљени пример омогућава ти да испробаш цео поступак без ручног уношења свих података.

Прелиминарна инжењерска помоћ не замењује стручни преглед на лицу места нити правни савет.

## Подножје

Концепт — Koretskiy Consulting · Развој — Just2Digi  
consulting@koretskiy.com  
Услови коришћења · Политика приватности · Пословни модел и развој · Контакт  
© 2026 Koretskiy Consulting.  
Kiroween 2026 · Израђено уз Kiro [samo takmičenje]

## Услови коришћења

**Your Little Engineer** — нацрт, 27. новембар 2026.

### О услузи
Услуга помаже купцима да размотре материјале о некретнини, препознају могуће техничке ризике, припреме преглед и добију прелиминарне препоруке. Оператор је наведен испод. Такмичарска верзија је бесплатна; будуће плаћене услуге имаће посебне услове.

### Ограничења
AI процене су информативне и могу бити непотпуне или нетачне. Оне нису сертификовани стручни преглед, процена тржишне вредности, инжењерски сертификат нити правно мишљење. Важне налазе провери са квалификованим стручњацима пре куповине или реновирања. Не обављај опасне радове само на основу препорука апликације.

### Материјали и коришћење
Користи јавне огласе и материјале које имаш право да доставиш. Не достављај незаконито прибављене материјале, непотребне осетљиве личне податке или поверљиве информације без овлашћења. Поштуј ограничења приступа сајтовима и права трећих лица. Не покушавај да приступиш туђим предметима.

### Демонстрација
Припремљени пример и његова мерења су измишљени. Прорачуни на тим подацима приказују могућности услуге, а не стварна мерења.

### Доступност и одговорност
Такмичарска услуга је експериментална и може бити промењена или привремено недоступна. Бренд и оригинални ликови заштићени су применљивим правима; објављени изворни код подлеже својој лиценци. Права трећих лица на материјале остају на снази. У мери дозвољеној законом, оператор не одговара за губитке настале ослањањем на непроверене AI препоруке. Законска права која се не могу искључити остају на снази.

### Оператор и контакт
[Insert common legal identity block.]

## Политика приватности

**Your Little Engineer** — нацрт, 27. новембар 2026.

### Руковалац и контакт
[Insert common legal identity block.]

### Подаци и сврхе
Обрађујемо податке потребне за тражену процену: линкове и описе огласа, фотографије, документе, белешке и мерења, питања и одговоре, извештаје, податке о сесији и безбедности и, када постоји налог, податке налога. Сврхе су процена некретнине, подршка прегледу, достављање резултата, безбедност и одговарање на захтеве.

### Правни основ
Правни основ за сваку сврху одређује се према прописима Србије и другим применљивим прописима. Предложени основи за потврду укључују пружање тражене услуге, оправдане легитимне интересе за безбедност и рад услуге и испуњавање законских обавеза.

### Технолошки пружаоци услуга
OpenAI пружа анализу и превод; Kiro/AWS подржава специјализоване агенте; Vercel пружа хостинг; Neon базу и аутентификацију; OVHcloud складиштење фајлова; Contabo серверску инфраструктуру. Потребни подаци могу бити прослеђени овим услугама и обрађивани ван Србије. Kiro наводи чување садржаја бесплатних и индивидуалних налога у САД и могућу употребу за унапређење услуге зависно од подешавања. Стварна подешавања, уговори и заштитне мере међународног преноса морају се потврдити пре усвајања политике.

### Минимизација и чување
Користе се приватно складиштење и контроле приступа по предмету. Непотребни идентификациони подаци се минимизују где процес то омогућава. Не достављај непотребне или неовлашћене осетљиве и поверљиве информације. Чување је ограничено сврхама процене, оправданим оперативним потребама и законским обавезама. Стварни рокови и поступак брисања треба да се потврде. Затварање прегледача не значи брисање предмета.

### Права
У складу са законом, можеш тражити приступ, исправку, брисање, ограничење, преносивост података или уложити приговор, као и поднети притужбу надлежном органу. Захтеви: consulting@koretskiy.com. Захтеви се разматрају према применљивим прописима. Тренутна верзија не омогућава самостално брисање кроз интерфејс.

### Демонстрација
Припремљени пример је измишљен. Додатни материјали корисника у било којој сесији подлежу истим правилима.

[Insert common provider reference links.]

## Пословни модел и развој

**Приступачна прелиминарна инжењерска експертиза за купце некретнина.**

Помоћник олакшава препознавање техничких ризика, припрему података за стручњаке и избегавање непотребних прелиминарних излазака на терен. Може смањити време, трошкове путовања и поновљене консултације, али не замењује неопходан сертификовани преглед.

### Планиране услуге
- Плаћање по некретнини: бесплатна почетна процена, затим плаћени пакет подршке прегледу, стручних мишљења, прорачуна и завршног извештаја.
- Претплата: за активне купце, инвеститоре и професионалце који процењују више некретнина.
- Пакети за агенције: процене више некретнина, структурисани извештаји и даљинска подршка прегледу.

### Даљи развој
Даљински преглед преко поверљивог представника; мрежа квалификованих инжењера; процена трошкова реновирања; историја процена и ажурирање извештаја; поновна употреба извештаја уз поштовање права и приватности; радни простори за агенције; ширење на међународна тржишта.

Такмичарска верзија је бесплатна. Комерцијални пакети и цене биће објављени посебно; ово су планови, а не постојећа плаћена понуда.

# HE — עברית (RTL)

## דף הבית

**קונים נכס עם מהנדס לצידכם.**

Your Little Engineer הוא העוזר ההנדסי האישי שלכם, המבוסס על בינה מלאכותית, לבחירת בית או דירה.

שלחו לי מודעה, תמונות או מסמכים. אעזור לכם להבין את הנכס, לזהות סיכונים אפשריים, להכין שאלות למוכר ולערוך בדיקה. צוות המומחים שלי יכול לבצע חישובים הנדסיים כאשר הנתונים הדרושים זמינים.

בסיום תקבלו דוח ברור הכולל ממצאים והמלצות להמשך.

- הכירו את הנכס לפני הביקור.
- דעו מה לשאול ומה לבדוק.
- הימנעו מביקורים מקדימים מיותרים של מומחים.

**נסו דוגמה מוכנה** · **בדקו נכס משלכם**

מהדורת התחרות זמינה ללא תשלום במהלך Kiroween. הדוגמה הבדיונית המוכנה מאפשרת להתנסות בכל התהליך ללא הזנה ידנית של כל הנתונים.

סיוע הנדסי ראשוני אינו תחליף לבדיקה מקצועית באתר או לייעוץ משפטי.

## כותרת תחתונה

רעיון — Koretskiy Consulting · פיתוח — Just2Digi  
consulting@koretskiy.com  
תנאי שימוש · מדיניות פרטיות · מודל עסקי ותוכנית פיתוח · יצירת קשר  
© 2026 Koretskiy Consulting.  
מהדורת Kiroween 2026 · נוצר באמצעות Kiro [competition only]

## תנאי שימוש

**Your Little Engineer** — טיוטה, 27 בנובמבר 2026

### השירות
השירות מסייע לרוכשים פוטנציאליים לעיין בחומרי הנכס, לזהות סיכונים הנדסיים אפשריים, להתכונן לבדיקה ולקבל המלצות ראשוניות. פרטי המפעיל מפורטים להלן. מהדורת התחרות חינמית; שירותים מסחריים עתידיים יהיו כפופים לתנאים נפרדים.

### מגבלות
הערכות הבינה המלאכותית נועדו למידע בלבד ועלולות להיות חלקיות או שגויות. הן אינן בדיקה מקצועית מוסמכת, הערכת שווי, אישור הנדסי או חוות דעת משפטית. יש לאמת ממצאים חשובים עם אנשי מקצוע מוסמכים לפני רכישה או שיפוץ. אין לבצע עבודות מסוכנות על סמך המלצות היישום בלבד.

### חומרים ושימוש
השתמשו במודעות ציבוריות ובחומרים שאתם רשאים למסור. אין למסור חומרים שהושגו שלא כדין, מידע אישי רגיש שאינו נחוץ או מידע חסוי ללא הרשאה. יש לכבד מגבלות גישה לאתרים וזכויות צדדים שלישיים. אין לנסות לגשת לתיקי משתמשים אחרים.

### הדגמה
הדוגמה המוכנה והמדידות שלה בדיוניות. חישובים המבוססים עליהן מדגימים את יכולות השירות ואינם מדידות של נכס אמיתי.

### זמינות, זכויות ואחריות
השירות במסגרת התחרות הוא ניסיוני ועשוי להשתנות או להיות בלתי זמין זמנית. המותג והדמויות המקוריות מוגנים בזכויות החלות עליהם; קוד מקור שפורסם כפוף לרישיון שלו. זכויות צדדים שלישיים נשמרות. במידה שהחוק מתיר זאת, המפעיל אינו אחראי להפסדים עקב הסתמכות על המלצות בינה מלאכותית שלא אומתו. אין בתנאים כדי לגרוע מזכויות שלא ניתן לוותר עליהן לפי חוק.

### מפעיל ויצירת קשר
[Insert common legal identity block.]

## מדיניות פרטיות

**Your Little Engineer** — טיוטה, 27 בנובמבר 2026

### בעל השליטה במידע ויצירת קשר
[Insert common legal identity block.]

### מידע ומטרות
אנו מעבדים מידע הדרוש להערכת הנכס המבוקשת: קישורים ותיאורי מודעות, תמונות, מסמכים, הערות ומדידות, שאלות ותשובות, דוחות, נתוני הפעלה ואבטחה ופרטי חשבון אם קיים. מטרות העיבוד הן הערכת הנכס, סיוע בבדיקה, מסירת תוצאות, אבטחה וטיפול בפניות.

### בסיס משפטי
הבסיס המשפטי לכל מטרת עיבוד ייקבע בהתאם לדין הסרבי ולדינים חלים אחרים. בסיסים מוצעים שיש לאמת כוללים מתן השירות המבוקש, אינטרסים לגיטימיים באבטחה ובהפעלת השירות ועמידה בחובות חוקיות.

### ספקי טכנולוגיה
OpenAI מסייעת בניתוח ובתרגום; Kiro/AWS מפעילה סוכנים מקצועיים; Vercel מספקת אירוח; Neon מספקת מסד נתונים והזדהות; OVHcloud מספקת אחסון קבצים; Contabo מספקת תשתית שרתים. מידע רלוונטי עשוי להיות מועבר לשירותים אלה ולעבור עיבוד מחוץ לסרביה. לפי תיעוד Kiro, תוכן של חשבונות חינמיים ופרטיים נשמר בארצות הברית ועשוי לשמש לשיפור השירות בהתאם להגדרות. יש לאמת את הגדרות החשבונות בפועל, ההסכמים ואמצעי ההגנה על העברות בינלאומיות לפני אישור המדיניות.

### צמצום מידע ושמירה
השירות משתמש באחסון פרטי ובהרשאות גישה לפי תיק. מידע מזהה שאינו נחוץ מצומצם במקומות שבהם התהליך מאפשר זאת. אין להעלות מידע רגיש או חסוי שאינו נחוץ או ללא הרשאה. שמירת המידע מוגבלת למטרות ההערכה, לצרכים תפעוליים מוצדקים ולחובות החוקיות החלות. יש לאמת את תקופות השמירה ואת נוהל המחיקה בפועל. סגירת הדפדפן אינה מוחקת את התיק.

### זכויות
בכפוף לדין החל, ניתן לבקש גישה, תיקון, מחיקה, הגבלת עיבוד, ניידות מידע או להתנגד לעיבוד, וכן להגיש תלונה לרשות המוסמכת. לפניות: consulting@koretskiy.com. הפניות מטופלות בהתאם לדין החל. בגרסה הנוכחית אין אפשרות למחיקה עצמאית דרך הממשק.

### הדגמה
הדוגמה המוכנה כוללת מידע בדיוני. חומרים נוספים שהמשתמש מספק בכל הפעלה כפופים לאותם כללי עיבוד.

[Insert common provider reference links.]

## מודל עסקי ותוכנית פיתוח

**מומחיות הנדסית ראשונית נגישה לרוכשי נכסים.**

העוזר מסייע לזהות סיכונים טכניים, לאסוף מידע למומחים ולהימנע מביקורים מקדימים מיותרים. כך ניתן לחסוך זמן, נסיעות וייעוץ חוזר, מבלי לוותר על בדיקה מקצועית מוסמכת כאשר היא נחוצה.

### שירותים מסחריים מתוכננים
- תשלום לפי נכס: סינון ראשוני בחינם, ולאחר מכן חבילת סיוע בתשלום הכוללת בדיקה, חוות דעת של מומחים, חישובים ודוח סופי.
- מנוי: לרוכשים פעילים, למשקיעים ולאנשי מקצוע הבוחנים מספר נכסים.
- חבילות לסוכנויות נדל״ן: הערכת מספר נכסים, דוחות מובנים וסיוע בבדיקות מרחוק.

### פיתוח עתידי
בדיקה מרחוק באמצעות נציג מהימן; רשת מהנדסים מוסמכים; אומדני עלויות שיפוץ; היסטוריית הערכות ועדכון דוחות; שימוש חוזר בדוחות בכפוף להרשאות ולפרטיות; סביבות עבודה לסוכנויות; התרחבות לשווקים בינלאומיים.

מהדורת התחרות חינמית. חבילות ומחירים מסחריים יפורסמו בנפרד. אלה תוכניות עתידיות ולא הצעה מסחרית קיימת.
