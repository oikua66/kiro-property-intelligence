# K-013 — влияние v0.3 на UML

## Действующие диаграммы (`docs/architecture/uml/*.puml`)

В K-013 не изменены: код не менялся, а действующие диаграммы описывают код. Ниже — что изменится, когда части v0.3 будут утверждены **и реализованы**.

| Диаграмма | Сейчас (`be93778`) | После утверждения и реализации v0.3 | Черновик |
|---|---|---|---|
| component | `/api/case` с публичным `demo`; case-token auth; DeterministicAnalysisProvider; M1 legacy | Auth/Authorization, Portfolio, Material ingestion, Privacy processing, реальный AIAnalysisProvider, три поиска, ReportRights, judging deployment; судьба `demo` — [C-02](CONTRADICTIONS.md#c-02) | [component-v0.3](../uml/proposed-v0.3/component-v0.3.puml) |
| domain | 18 таблиц миграций; `access_hash` в `inspection_cases` | Account, AuthSession, Portfolio, PortfolioEntry, AccessGrant, SourceMaterial, AIAnalysisRecord, privacy-записи; roadmap: Organization, AgencyWorkspace, DelegatedAccess, RedistributableReport, ReportLicense, SpecialistDirectory, M11 | [domain-v0.3](../uml/proposed-v0.3/domain-v0.3.puml) |
| sequence-intake-to-report | шаг 1 — публичный demo без токена | шаг 0 — вход и портфель; загрузка → privacy → AI; проверка владельца на каждом вызове | [sequence-v0.3-account-to-report](../uml/proposed-v0.3/sequence-v0.3-account-to-report.puml), [sequence-v0.3-search-and-reuse](../uml/proposed-v0.3/sequence-v0.3-search-and-reuse.puml) |
| state-case | создание через profile/intake/`?action=demo` | создание из портфеля; возможен перевод `reported`/`closed` при версиях отчёта | — (нет решения по версиям, 09 P16) |
| state-evidence | фото: pending/stored/deleted | отдельный жизненный цикл для originals и документов (03 «Приватные файлы»); удаление с учётом retention | — (нужен контракт ingestion) |
| — (новая) | — | аккаунт, делегат, повторное использование отчёта | [state-v0.3-access-and-reuse](../uml/proposed-v0.3/state-v0.3-access-and-reuse.puml) |

## Охват темы задания §5

| Тема | Черновик |
|---|---|
| Пользователь и регистрация | domain, component, sequence account, state |
| Клиентский портфель | domain, component, sequence account |
| Организация и агентство | domain, component, sequence search |
| Объект недвижимости и обследование | domain (существующие таблицы под `<<implemented>>`) |
| Права доступа | domain AccessGrant/DelegatedAccess, state |
| Обработка ПД | domain privacy-пакет, component Privacy, sequence account |
| AI-анализ | component AI, sequence account, domain AIAnalysisRecord |
| Поиск объектов и повторное использование отчётов | sequence search-and-reuse, state RedistributableReport |

Ограничение: PlantUML не отрисован (на этом Mac нет Java). Проверка — `scripts/uml-check.ts` (`checkProposedUml`).
