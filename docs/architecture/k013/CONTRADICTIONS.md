# K-013 — противоречия для решения владельца

Ни одно не разрешено самостоятельно. Код, steering и v0.2 оставлены как есть; ниже — факт, источники и варианты.
«Действует» = v0.2 или текущий steering. «Предложено» = v0.3 PROPOSED.

## C-01
**Когда обновлять репозиторий под v0.3.** 09 §J п.7 и 07 «Обязательные меры после утверждения»: docs/architecture, UML, steering — *после* утверждения. Задание K-013 §2, §4, §5: подготовить сейчас.
Сделано: пакет лежит как `PROPOSED`; в steering внесены только правила, совместимые с v0.2 (гейт соответствия, evidence); правила v0.3 — в [STEERING_PROPOSAL.md](STEERING_PROPOSAL.md); UML v0.3 — отдельные черновики.
Решение владельца: подтвердить такой порядок.

## C-02
**K-012b (`be93778`, local-only) против v0.3.** K-012b добавил публичный `POST /api/case?action=demo` и выдаёт bearer case-токен в `localStorage`.
- Действует v0.2: 03 G «Demo seeder… separate sessions per judge»; 03 Security «Do not reuse admin token in browser». K-012b этому соответствует.
- Предложено v0.3: 09 A11 «убрать обязательный отдельный Demo API», A16 «account session вместо bearer», §I «Не публиковать локальный K-012b как окончательный вход»; README «Не нужно создавать особую архитектуру DEMO».
Варианты: (а) держать K-012b как временный путь до аккаунтов, не пушить; (б) пушить для Preview с пометкой «временно»; (в) откатить. Код не менялся.

## C-03
**Кнопки «демо-дом / демо-квартира».** Тип объекта всё равно определяет `classify.ts`, но пользователь выбирает набор материалов на стартовом экране.
Предложено v0.3: 09 D05 «нет обязательной развилки», P19 «fixtures через общий intake».
Решение: допустимы ли кнопки-примеры до появления портфеля и загрузки.

## C-04
**Объём конкурсной версии.** v0.2: своя загрузка и извлечение новых объявлений — stretch; AI — через адаптер. v0.3: обязательны регистрация, свои документы, реальный AI, privacy-фильтр, отдельный judging deployment (01 §8, 05 S2–S4).
Сейчас 19.11; подача 04.12; freeze 28.11 только предложен (O10). Код: аккаунтов, загрузки документов, реального AI нет.
Решение: приоритет и что переносится в stretch, если не успевает (v0.2 05 Stage 3: «disclose and downgrade scope rather than fake»).

## C-05
**Лимиты 5 / 60 в K-012b.** Предложено v0.3 03: «лимиты AI — операционный контроль, не искусственный предел “5 дел” как бизнес-правило»; 09 A17: «5/60 не являются нормой v0.2».
Факт: в K-012b это защита от злоупотреблений публичного пути (`DEMO_CASES_PER_CLIENT_PER_HOUR`, `DEMO_CASES_PER_HOUR`), не тариф.
Решение: оставить как анти-абьюз, изменить значения или убрать вместе с demo-путём.

## C-06
**M12 и «синтетический settlement».** Действует steering `safety.md`: «M12 settlement is synthetic in MVP». `README.md`, `docs/architecture.md`: M12 Cross-Border Agent Cooperation & Synthetic Settlement (parked).
Действует v0.2 01: «No fees, checkout, payment test data or fake payment simulation in hackathon demo». v0.3 не упоминает M12 вовсе.
Решение: (а) M12 — roadmap, строку steering переписать «no payment simulation in the contest build»; (б) исключить M12 (нужен change request, 08).

## C-07
**«Kiro orchestrates the system».** Действует steering `architecture.md` и агент `.kiro/agents/coordinator.md` («orchestrate the end-to-end property workflow», P0 Search→…→Render).
Действует v0.2 README и 03: «Kiro is a development tool, not an application dependency»; steering `development-pipeline.md`: «The application runtime never depends on Kiro».
Код: runtime от Kiro не зависит. Формулировка steering двусмысленна.
Предложение: «Kiro orchestrates development, not the application runtime». Не изменено.

## C-08
**PropertyIdentity общий или в пространстве владельца.** v0.3 03: `PortfolioEntry *--1 PropertyIdentity`, `PropertyIdentity 1--* InspectionCase`; 01 §6: совпадение объектов не раскрывает чужое досье; запрет переносить данные в каталог по совпадению адреса.
Код: каждое дело создаёт свою строку `properties` (`NeonCaseRepository.insertCase`), сопоставления нет.
Решение: где живёт сопоставление объектов и кто его видит. Нужно до миграций Account/Portfolio.

## C-09
**Исключение России.** Действует: `README.md` «Russia is explicitly excluded from search adapters, fixtures and demos», build-log 03.11, тест в `modules/search`. Ни v0.2, ни v0.3 этого не содержат.
Решение: внести в v0.3 (Buyer Discovery) или считать правилом только legacy M1.

## C-10
**Доказательства Kiro для ранней работы.** build-log 03–04.11: «not a remote test performed by ChatGPT», «Kiro IDE agent execution itself is not remotely available through current connector; `.kiro` files are prepared for actual Kiro run». `README.md`: «Kiro Crew coordinates the workflow». 117 коммитов от 03.11.
Риск: правило 02 «существенное использование Kiro» и раскрытие происхождения кода. Подробно — [EVIDENCE_AUDIT.md](EVIDENCE_AUDIT.md).
Решение: формулировка раскрытия в Devpost и README.

## C-11
**Нумерация M0–M12 против сервисов v0.3.** `README.md`, steering, specs `m1…m9`, `p0` используют M-номера. v0.3 называет сервисы (IntakeService, AIAnalysisProvider, ReportService…) и только M1, M11.
Решение: таблица соответствия M-номеров и сервисов в v0.3 или отказ от M-номеров для новых задач.

## C-12
**Язык пакета.** v0.2 — английский; v0.3 — только русский. 02: все материалы подачи на английском; репозиторий будет публичным.
Решение: нужна ли английская версия v0.3 до утверждения или до публикации.
