# 10 — Глоссарий и карта модулей M0–M12

> **Статус: APPROVED — v0.3 rev2, решение владельца 2026-11-21 (K-018); rev1 утверждена 2026-11-19 (K-015), хранится в `../v0.3-rev1/`. Единственная действующая архитектура; v0.2 — архив. Изменения rev2 помечены `rev2`.** Пометки `PROPOSED`, «предложение», «на утверждение» в тексте ниже — история согласования; утверждены этим решением. Открытые вопросы, закрытые решениями Q1–Q8, — см. [APPROVAL.md](APPROVAL.md).

Новый раздел rev1. Основание: `[MST K-014 §6, C-11]`; определения собраны из rev0 01–07 и v0.2, без новых требований.

## 1. Глоссарий

| Термин | Определение | Источник | Реализация `[FACT]` |
|---|---|---|---|
| **User** | человек, работающий с продуктом: покупатель, делегат, сотрудник агентства, оператор | rev0 01 §2 | — |
| **Account** | зарегистрированная учётная запись User: email, вход, восстановление, сессии; не содержит технических токенов | rev0 01 §3, 03 | нет |
| **Organization** | агентство или компания с сотрудниками (Membership) и ролями; своё рабочее пространство | rev0 01 §2, 03 (B2B roadmap) | нет |
| **Client Portfolio** | приватный набор объектов, дел и отчётов одного Account (или рабочего пространства) | rev0 01 §3, 03 `Portfolio`, `PortfolioEntry` | нет |
| **Property** | идентичность объекта недвижимости и его источники, без сведений о клиентах; запись M0 Property Record v0.1 | v0.2 03 `PropertyIdentity`; rev0 03 | `properties` + `property_sources` (одна запись на дело) |
| **Inspection Case** | частное дело клиента по одному Property: визиты, чек-лист, наблюдения, evidence, вопросы, версии отчёта | v0.2 03; rev0 03 | `inspection_cases` и связанные таблицы |
| **Evidence** | материал-доказательство дела: фото (сейчас), позже оригиналы и документы по отдельному контракту; хранится приватно в OVH S3, метаданные в Neon | v0.2 03; rev0 03 «Приватные файлы» | `inspection_evidence`, только изображения |
| **Report** | протокол обследования по сохранённым данным дела (HTML + PDF), различает observed / reported / inferred / unknown / not_checked; версии с журналом изменений | v0.2 01 п.8–10; rev0 01 §4 п.8–9 | `modules/report`, без хранения версий |
| **Redistributable Report** | отдельная отредактированная версия Report, которую разрешено передавать или продавать при записанных правах; не раскрывает частное досье | v0.2 01 Private vs reusable; rev0 01 §6 | нет |
| **AI Analysis** | серверная обработка минимизированных материалов заменяемым `AIAnalysisProvider`: факты с цитатами, тип, противоречия, предложения; не диагноз | rev0 03 «AI-анализ» | только детерминированный провайдер |
| **Legal Screening** | M11 Preliminary Legal Review: сверка правовых утверждений и документов, список вопросов юристу/нотариусу; не правовое заключение | rev0 01 §7, 06 §1B, §8 | нет |

Связанные термины: **Seller claim** — утверждение продавца, не проверенный факт (v0.2 01). **Delegated Access** — ограниченный отзываемый доступ к одному делу (roadmap). **Judging deployment** — фиксированная судейская среда (rev0 02, 03); *(rev2)* исключена: жюри пользуется Production. **Development / Production** *(rev2)* — стандартные окружения с CI/CD, разделёнными правами, базами, хранилищами и секретами.

## 2. Карта модулей M0–M12

`[REPO]` Номера M0–M12 — из исходного плана (`README.md`, `docs/architecture.md`, specs `m1…m9`, `p0`). Сервисы v0.3 номеров не имеют; соответствие ниже. Номера для новых сервисов — решение владельца.

| Модуль | Исходное назначение | Текущий сервис / код `[FACT]` | Будущая функция (v0.3) | Статус |
|---|---|---|---|---|
| M0 | Property Record v0.1 (frozen) | `contracts/property-record.schema.json`, `properties.current_record` | Property; владение — вне M0 | implemented |
| M1 | Search & Selection | `modules/search` (PlusHouse, REMAX, DIM.RIA), `/api/search`; исключение России | Buyer Property Discovery, MarketSourceAdapter | legacy |
| M2 | Intake / Normalization | `modules/normalizer` (P0), `modules/property-intake` IntakeService, PropertyTypeClassifier | Material ingestion, Privacy processing, AI Analysis | partial (детерминированно) |
| M3 | Storage / Property Memory | `modules/storage` (Neon; Supabase — legacy) | Property, история объекта | implemented |
| M4 | Language / Localization | UI ru/sr/en; `modules/inspection-case/translation` (OpenAI выкл.) | EN/HE-RTL/RU/SR, TranslationProvider | partial |
| M5 | Field Inspection | `modules/inspection` (P0), `modules/inspection-case` (чек-лист, сессии) | Inspection Case | implemented |
| M6 | Visual Inspection | `modules/inspection-case/evidence` (фото); `visual_observations` без кода | Evidence, оригиналы | partial |
| M7 | Preliminary Property Assessment | `modules/report/build.ts` (детерминированное сопоставление) | AssessmentService | partial |
| M8 | Indicative Cost Estimator | `renovation_estimates` без кода | условные диапазоны расходов | planned |
| M9 | HTML Renderer | `modules/renderer` (P0), `modules/report` HTML/PDF | Report, версии | implemented |
| M10 | Watch / Change Detector | нет | мониторинг изменений (rev0 01 §8) | roadmap |
| M11 | Preliminary Legal Review | нет | Legal Screening | roadmap |
| M12 | Cross-Border Agent Cooperation & Synthetic Settlement | нет | взаимодействие агентов; без платежей в конкурсе | roadmap |
| — | (нет номера) | — | Account/Auth, Client Portfolio, Organization/Agency Portal, ReportRightsService, Reusable Property Intelligence, Specialist Directory | planned / roadmap |
