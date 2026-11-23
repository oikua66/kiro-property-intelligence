# K-013 — матрица соответствия v0.2 → v0.3

Источники: [v0.2](../v0.2/MANIFEST.md) (APPROVED), [v0.3](../v0.3-proposed/MANIFEST.md) (PROPOSED), `.kiro/steering/*`, `.kiro/specs/*`, `contracts/*.schema.json`, `docs/architecture/uml/*.puml`, код на `be93778`.
Статусы v0.3 взяты из `09_V02_V03_TRACEABILITY_FULL.md` и остаются **предложениями**.
«Код» — фактическое состояние ветки, а не цель. «Файлы репозитория» — что придётся менять после утверждения; в K-013 код не менялся.

## 1. Document Conformity Gate для самого K-013

| Требование задания K-013 | Документ / раздел | Действие | Итог |
|---|---|---|---|
| Только документы, без кода, миграций, deploy | v0.2 05 «Owner approvals»; v0.3 05 «Approval boundaries»; 09 §I | изменены только `docs/`, `.kiro/`, doc-проверки в `scripts/`+`tests/docs/`, указатель в `README.md` | OK |
| Перенести v0.3 в репозиторий | v0.3 08 «Процедура решения» п.3–4; 09 §J п.7 («после утверждения… обновление Git docs/architecture») | пакет положен как `PROPOSED`, без изменения файлов; v0.2 сохранён | OK, с оговоркой → [C-01](CONTRADICTIONS.md#c-01) |
| Сохранить v0.2 как архив | v0.2 README; 09 R01 | `docs/architecture/v0.2/` + SHA-256 + тест | OK |
| Статус v0.3 `PROPOSED` | v0.3 README п.1 | везде `PROPOSED`; тест запрещает «v0.3 approved» в steering | OK |
| Изменения steering | v0.3 07 «после утверждения»; задание K-013 §4 | сейчас — только правила, совместимые с v0.2 (гейт, evidence); правила v0.3 — в [STEERING_PROPOSAL.md](STEERING_PROPOSAL.md) | OK, см. [C-01](CONTRADICTIONS.md#c-01) |
| UML-проект без «реализовано» | steering `development-pipeline.md`; v0.3 03 «Что не следует считать сделанным» | `uml/proposed-v0.3/`, новые элементы `<<planned>>`/`<<roadmap>>`; checker | OK |
| Не удалять ранее согласованные функции | задание §0 п.5; 08 «Контроль полноты» | найдено 10 пунктов, которых нет в v0.3 и 09 → §4 | ПЕРЕДАНО ВЛАДЕЛЬЦУ |
| Противоречия не разрешать | задание §0 п.6 | 12 пунктов в [CONTRADICTIONS.md](CONTRADICTIONS.md) | ПЕРЕДАНО ВЛАДЕЛЬЦУ |
| Не создавать ветки / PR | задание §7 | работа в `feat/k-002-neon`, локальный коммит | OK |

## 2. Обязательные направления (задание K-013 §3)

| # | Направление | v0.2 (действует) | v0.3 (PROPOSED) | Код `be93778` | Файлы репозитория после утверждения | Итог проверки |
|---|---|---|---|---|---|---|
| 1 | Регистрация и изоляция портфелей | нет; «private dossier», изоляция сессий (05 Security) | 01 §3, 03 «Регистрация», 04 экр.2–3, 05 «Аккаунты»; 09 P03, P22, A12, E07 | нет аккаунтов; изоляция по case-токену | steering architecture/contracts/safety; новые контракты Account/Portfolio; UML domain, component, sequence; `modules/inspection-case/auth.ts`, все `api/*.ts` | есть, согласовано; провайдер не выбран (O1) |
| 2 | Невидимая серверная авторизация | «не использовать admin token в браузере после создания дела» (03 Security) | 01 §3, 03: технические токены скрыты, проверка session→account→case→asset | K-012b: поля токена нет; case-токен в `localStorage` (bearer) | `modules/inspection-case/{auth,http,ui}.ts`, `api/*` | есть; конфликт с K-012b → [C-02](CONTRADICTIONS.md#c-02) |
| 3 | Защита ПД и обезличивание | общие меры (03 Security) | 06 §3–5, 03 «AI-анализ» п.1–2; 09 A19, E11 | нет PII-фильтра; данные синтетические | новый `.kiro/steering` privacy-правила; UML component (PrivacyProcessing); тесты PII | есть; критерии O5 не определены |
| 4 | Legal & Compliance платформы | нет | 06 §1A, §2, §6, §9 | нет Terms/Privacy | `docs/legal/*` (будущее), README | есть; оператор/юрисдикция не определены (O6) |
| 5 | M11 Preliminary Legal Review | нет в v0.2; M11 «parked» в `docs/architecture.md`, `README.md`; steering safety | 01 §7, 06 §1B, §8 — roadmap | нет кода | steering safety (уже есть строка), UML component `<<roadmap>>` | есть, roadmap |
| 6 | Автоматическая классификация | 03 B `PropertyTypeClassifier` | 01 §4 п.3, п.6; 09 P10, A06 | `modules/property-intake/classify.ts` (детерминированно) | нет изменений до AI | есть; K-012b выбирает fixture вручную → [C-03](CONTRADICTIONS.md#c-03) |
| 7 | Подготовленные и свои материалы | 2 fixtures; своя загрузка — stretch | 01 §3, §8; 02; 09 P19, R05, A11 | 2 fixtures + вставка текста; загрузки документов нет | `modules/property-intake`, новый ingestion-контракт, UML | есть; объём к 4.12 → [C-04](CONTRADICTIONS.md#c-04) |
| 8 | Реальный AI-анализ | AI adapter; новые объявления — stretch | 03 «AI-анализ», 05 «ответ AI не совпадает с fixture»; 08 «Аналитика» | только `DeterministicAnalysisProvider`; OpenAI-перевод выключен | `modules/property-intake`, UML component, steering safety | есть; бюджет/модель O4 → [C-04](CONTRADICTIONS.md#c-04) |
| 9 | Поиск на рынке (Buyer Discovery) | M1 косвенно | 01 §5, 03 «Поиск и B2B»; 09 P21, O12 | `modules/search` (PlusHouse, REMAX, DIM.RIA), `/api/search` — legacy | UML component, steering architecture (уже «Search must not write…») | есть, roadmap; доступность API не проверена |
| 10 | Отдельный B2B-кабинет агентств | роль, roadmap | 01 §2, §5; 03; 04 roadmap; 09 P06, A20, D06 | нет | UML domain/component `<<roadmap>>` | есть, roadmap |
| 11 | Поиск ранее обследованных объектов | «скрывать наличие отчёта без прав» (03 Security) | 01 §5 Agency Intelligence Search, Private Portfolio Search; 03 AgencyDiscovery | нет | UML sequence search-reuse | есть, roadmap; см. [C-08](CONTRADICTIONS.md#c-08) |
| 12 | Передача/продажа отчётов при правах | 01 «Private vs reusable», resale | 01 §6; 03 ReportRightsService; 06 §6 п.8 | нет | UML domain/state reuse | есть, roadmap |
| 13 | Сеть внешних специалистов | roadmap | 01 §2; 03 SpecialistDirectory | нет | UML domain `<<roadmap>>` | есть, roadmap |
| 14 | Коммерческая модель (продажа результата) | один пакет на объект, без оплаты на хакатоне | 01 §1, §4 п.5; 09 P12, A22 | нет оплаты | steering safety (M12 строка) | есть; конфликт со steering → [C-06](CONTRADICTIONS.md#c-06) |
| 15 | Конкурсная версия и изоляция от коммерческой | нет | 02 «Независимый deployment», 03 «Два deployment»; 09 A21, E12, O8 | один Preview; Production не трогали | `vercel.json`, `modules/storage/endpoint-guard.ts`, INTEGRATION_READINESS #9, #11 | есть; детали O8 |
| 16 | Сохранение Neon, OVH S3, Vercel | Vercel + Neon + OVH S3 | 03 «Контуры», «Приватные файлы»; 05 «Минимизация лишней работы» | Neon dev, `S3EvidenceStorage` (не проверен live), Vercel Preview | без изменений | есть, согласовано |

## 3. Перенос v0.2 → v0.3 по ID (09) с файлами репозитория

Сокращения: **arch/contr/pipe/safe** = `.kiro/steering/{architecture,contracts,development-pipeline,safety}.md`; **UML-c/d/s** = component/domain/sequence; **—** = файлы репозитория не затронуты.

### A. Продукт (01)
| ID | v0.2 → v0.3 | Затрагиваемые файлы репозитория | Код сейчас |
|---|---|---|---|
| P01 | СОХРАНИТЬ | — | соответствует |
| P02 | СОХРАНИТЬ | safe (есть) | дисклеймеры в UI/PDF |
| P03 | УТОЧНИТЬ: аккаунт + портфель | arch, contr, UML-d, `modules/inspection-case/*` | нет аккаунта |
| P04 | ROADMAP делегат | UML-d `DelegatedAccess` | нет |
| P05 | СОХРАНИТЬ seller_claim | — | `modules/inspection-case/questions` |
| P06 | ROADMAP+УТОЧНИТЬ B2B | UML-d/c | нет |
| P07 | ROADMAP эксперты | UML-d | нет |
| P08 | СОХРАНИТЬ языки/RTL | — | ru/sr/en; HE частично |
| P09 | СОХРАНИТЬ+УТОЧНИТЬ форматы | новый ingestion-контракт, UML-c | текст + fixtures |
| P10 | СОХРАНИТЬ авто-тип | — | `classify.ts` |
| P11 | СОХРАНИТЬ «Что мы узнали» | — | `overview.ts` |
| P12 | УТОЧНИТЬ: услуга, не код | safe | нет оплаты |
| P13 | СОХРАНИТЬ адаптивный чек-лист | — | `checklist-rules.ts` |
| P14 | СОХРАНИТЬ фото/вопросы/перевод | safe (ПД в материалах) | есть |
| P15 | СОХРАНИТЬ протокол/расходы | safe (есть) | `modules/report`; расходов нет |
| P16 | СОХРАНИТЬ версии отчёта | UML-d `ReportVersion` | не хранится |
| P17 | СОХРАНИТЬ без платежей | safe → [C-06](CONTRADICTIONS.md#c-06) | нет оплаты |
| P18 | СОХРАНИТЬ+УТОЧНИТЬ разделение сущностей | contr, UML-d | досье и M3 раздельно |
| P19 | УТОЧНИТЬ: fixtures через общий intake | `modules/inspection-case/{http,ui,demo}.ts`, spec K-012b | отдельный demo-путь → [C-02](CONTRADICTIONS.md#c-02) |
| P20 | СОХРАНИТЬ не-цели | — | соответствует |
| P21 | ДОБАВИТЬ Buyer Discovery | arch, UML-c | legacy M1 |
| P22 | ДОБАВИТЬ жизненный цикл аккаунта | arch, contr, UML-d/s, дизайн | нет |

### B. Хакатон (02)
| ID | v0.2 → v0.3 | Затрагиваемые файлы репозитория | Код / состояние |
|---|---|---|---|
| H01 | СОХРАНИТЬ аудит происхождения | `.kiro/evidence/build-log.md` → [C-10](CONTRADICTIONS.md#c-10) | ранние записи 3–4.11 упоминают ChatGPT |
| H02 | СОХРАНИТЬ Kiro + `.kiro` | pipe, build-log, [EVIDENCE_AUDIT.md](EVIDENCE_AUDIT.md) | `.kiro/` есть |
| H03 | СОХРАНИТЬ публичный repo/лицензия/README | `README.md`, `LICENSE` | LICENSE нет, README устарел |
| H04 | УТОЧНИТЬ: регистрация допустима, judge accounts | INTEGRATION_READINESS #9 | нет аккаунтов |
| H05 | СОХРАНИТЬ видео | — | не начато |
| H06 | СОХРАНИТЬ+УТОЧНИТЬ фикс. deployment | `vercel.json`, endpoint-guard | один Preview |
| H07 | СОХРАНИТЬ соответствие заявлений | build-log | — |
| H08 | СОХРАНИТЬ права на материалы | `docs/design/` (не в git) | лицензия ассетов не решена |
| H09 | СОХРАНИТЬ Frankenstein | arch (есть) | — |
| H10 | СОХРАНИТЬ без оплаты | safe | — |

### C. Архитектура (03)
| ID | v0.2 → v0.3 | Затрагиваемые файлы репозитория | Код сейчас |
|---|---|---|---|
| A01 | СОХРАНИТЬ Vercel+Neon+S3+AI | UML-c | соответствует |
| A02 | СОХРАНИТЬ VPS по нужде | — | нет VPS |
| A03 | СОХРАНИТЬ J2IAM не для клиентов | — | соответствует |
| A04 | СОХРАНИТЬ M0/EvidenceStorage/InspectionCase | contr (есть M0 frozen) | соответствует |
| A05 | СОХРАНИТЬ intake + минимизация до AI | UML-c PrivacyProcessing | без PII-шага |
| A06 | СОХРАНИТЬ classifier/planner | — | есть |
| A07 | СОХРАНИТЬ InspectionCase + владелец | UML-d ownership | без владельца |
| A08 | СОХРАНИТЬ Question/Translation | — | ручные вопросы; перевод off |
| A09 | СОХРАНИТЬ AssessmentService | UML-c | partial |
| A10 | СОХРАНИТЬ ReportService + redacted | UML-d | без версий |
| A11 | ИЗМЕНИТЬ: убрать отдельный demo API | `modules/inspection-case/{http,demo,ui}.ts`, UML-c/s, spec K-012b | K-012b добавил demo API → [C-02](CONTRADICTIONS.md#c-02) |
| A12 | СОХРАНИТЬ+УТОЧНИТЬ модель + Account/Org | contr, UML-d | M3 + case-таблицы |
| A13 | ROADMAP Delegated/Redistributable/Specialist | UML-d | нет |
| A14 | СОХРАНИТЬ OVH S3 приватно | — | адаптер, не live |
| A15 | СОХРАНИТЬ отдельный контракт для PDF | contr | regex только изображения |
| A16 | ИЗМЕНИТЬ: account session вместо bearer | `auth.ts`, все `api/*`, UML-s | bearer case-токен |
| A17 | СОХРАНИТЬ+УТОЧНИТЬ лимиты (5/60 — не норма) | spec K-012b | 5/60 в коде → [C-05](CONTRADICTIONS.md#c-05) |
| A18 | СОХРАНИТЬ Kiro не runtime | arch → [C-07](CONTRADICTIONS.md#c-07) | соответствует |
| A19 | ДОБАВИТЬ privacy-модель | safe, новые docs | нет |
| A20 | ДОБАВИТЬ Agency/каталог | UML-d/c | нет |
| A21 | ДОБАВИТЬ разделение релизов | INTEGRATION_READINESS | нет |
| A22 | ДОБАВИТЬ тип услуги | README | — |

### D. Дизайн (04)
| ID | v0.2 → v0.3 | Затрагиваемые файлы | Состояние |
|---|---|---|---|
| D01 | СОХРАНИТЬ Field Notebook | `docs/design/` (не в git) | применён в K-010 |
| D02 | СОХРАНИТЬ + экраны аккаунта/privacy | дизайн-пакет | нет экранов |
| D03 | СОХРАНИТЬ статусы evidence | — | есть |
| D04 | СОХРАНИТЬ без fake checkout | — | соответствует |
| D05 | ИЗМЕНИТЬ: нет развилки «демо-объект» | `modules/inspection-case/ui.ts` | кнопки «демо-дом/квартира» → [C-03](CONTRADICTIONS.md#c-03) |
| D06 | ROADMAP agency UX | — | нет |
| D07 | ДОБАВИТЬ экраны аккаунта/privacy | дизайн-пакет | нет |

### E. Исполнение (05)
| ID | v0.2 → v0.3 | Затрагиваемые файлы | Состояние |
|---|---|---|---|
| E01 | СОХРАНИТЬ аудит | build-log | частично (K-007) |
| E02 | СОХРАНИТЬ утверждение дизайна | — | Field Notebook предварительно |
| E03 | УТОЧНИТЬ: квартира/дом — тестовые сценарии | specs, тесты | тесты по fixtures |
| E04 | СОХРАНИТЬ live S3/Neon/фото/PDF | INTEGRATION_READINESS #2–#5 | не выполнено |
| E05 | СОХРАНИТЬ подача; freeze 28.11 — предложение | — | не решено (O10) |
| E06 | ROADMAP Stage 5 | UML `<<roadmap>>` | — |
| E07 | СОХРАНИТЬ+УТОЧНИТЬ тесты двух аккаунтов | тесты | есть изоляция по токену дела |
| E08 | СОХРАНИТЬ одобрения | pipe, safe | соблюдается |
| E09 | СОХРАНИТЬ без лишних аудитов | — | соблюдается |
| E10 | ДОБАВИТЬ UML pipeline | pipe (есть с K-011) | действует |
| E11 | ДОБАВИТЬ privacy-gate | safe (см. STEERING_PROPOSAL) | — |
| E12 | ДОБАВИТЬ единая кодовая база, 2 deployment | INTEGRATION_READINESS | — |

### F. README v0.2
| ID | v0.2 → v0.3 | Затрагиваемые файлы | Состояние |
|---|---|---|---|
| R01 | СОХРАНИТЬ v0.2 неизменным | `docs/architecture/v0.2/` + тест хэшей | выполнено в K-013 |
| R02 | СОХРАНИТЬ порядок чтения | `docs/architecture/README.md` | выполнено |
| R03 | СОХРАНИТЬ Kiro не runtime | arch → [C-07](CONTRADICTIONS.md#c-07) | соответствует |
| R04 | СОХРАНИТЬ без платежей | safe → [C-06](CONTRADICTIONS.md#c-06) | соответствует |
| R05 | УТОЧНИТЬ fixtures через обычный путь | см. A11 | — |
| R06 | СОХРАНИТЬ OVH S3 вместо Blob | `modules/inspection-case/evidence/select.ts` | Blob ещё выбираемый (legacy) |
| R07 | СОХРАНИТЬ честный статус | README, build-log | README устарел |

## 4. Пропуски: что было согласовано, но не найдено в v0.3 и в матрице 09

Не исключать без решения владельца. Предложение: добавить строки в 09 или явно перенести в roadmap.

| # | Положение | Где было | Есть в v0.3? |
|---|---|---|---|
| G-01 | Голосовая заметка с транскрипцией (stretch) | v0.2 01 Journey 6, Prototype boundary | нет (есть только «нет записи бесед продавца») |
| G-02 | Лимит загрузки Vercel ~4 MB и перекомпрессия в браузере решаются отдельно; presigned PUT только после схемы токенов | v0.2 03 File storage | частично (presigned после проверки прав); лимит 4 MB не упомянут |
| G-03 | Vercel не зашивать в доменную логику | v0.2 03 Provider portability | нет явно |
| G-04 | Пять критериев судейства по 20 % и этап eligibility | v0.2 02 | нет |
| G-05 | Демо-данные сбрасываются без раскрытия чужих вводов | v0.2 03 G | нет (A11 меняет seeder) |
| G-06 | Splash не проигрывается при каждом визите | v0.2 04 | нет |
| G-07 | Состояния stale data / offline / interrupted network | v0.2 04 | частично («ошибка провайдера», «возобновление») |
| G-08 | M12 Cross-Border Agent Cooperation & Synthetic Settlement (parked) | `README.md`, `docs/architecture.md`, steering safety | нет → [C-06](CONTRADICTIONS.md#c-06) |
| G-09 | Россия исключена из адаптеров, fixtures и демо | `README.md`, build-log 03.11, `modules/search` | нет → [C-09](CONTRADICTIONS.md#c-09) |
| G-10 | M4 Localization, M6 Visual, M7 Assessment, M8 Cost, M10 Watch как модули | `README.md` | по смыслу есть (языки, фото, Assessment, расходы, мониторинг), номера модулей не связаны → [C-11](CONTRADICTIONS.md#c-11) |
