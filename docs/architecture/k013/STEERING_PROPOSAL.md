# K-013 — изменения `.kiro/steering`

## 1. Внесено сейчас (совместимо с v0.2 и заданием K-013)

| Файл | Изменение | Основание |
|---|---|---|
| `development-pipeline.md` | раздел «Approved architecture» (v0.2 действует, v0.3 PROPOSED); Document Conformity Gate; цепочка `Architecture conformity -> UML impact -> Kiro Spec -> Implementation -> Tests (+ UML reconciliation) -> Evidence -> MASTER acceptance`; раздел Evidence | задание K-013 §4, §6; v0.3 07 (адаптация к v0.2 разрешена самим 07: «Вплоть до утверждения v0.3 этот блок адаптируется к утверждённому v0.2») |
| `architecture.md` | ссылка на v0.2/v0.3; сохранение Vercel+Neon+OVH S3; roadmap не удалять без решения | v0.2 03; задание K-013 §3 |
| `contracts.md` | сущности v0.3 — не контракты до утверждения и миграции | v0.2 03 «reconcile … before any migration»; 09 §I |
| `safety.md` | статусы фактов; только синтетические данные; нет токенов в браузере; нет записей в Production из тестов; не заявлять непроверенное | v0.2 README, 02, 03, 05, R07 |

Ни одна прежняя строка не удалена и не переписана. Спорные строки (`Kiro orchestrates the system`, `M12 settlement is synthetic`) оставлены — [C-07](CONTRADICTIONS.md#c-07), [C-06](CONTRADICTIONS.md#c-06).

## 2. Применить только после утверждения v0.3 владельцем

Текст готов; вносится отдельной задачей с записью утверждения (дата, хэш пакета) в `docs/architecture/README.md`.

### `development-pipeline.md`
- Заменить «In force: v0.2» на «In force: v0.3 (hash …), v0.2 archived».
- Гейт читает README → 01–07 v0.3 и реестр ADR (07 «Невариативный пролог»).
- Вынести раздел Evidence в новый `.kiro/steering/evidence-policy.md` (07 «Обязательные предотвращающие меры»).

### `architecture.md`
- «Users sign in with a normal account; no technical tokens on any screen. Authorization is checked server-side per operation: session → account/workspace → case → asset/report» (v0.3 01 §3, 03).
- «Prepared apartment/house materials enter through the normal intake; no separate demo API» (09 A11) — после решения [C-02](CONTRADICTIONS.md#c-02).
- «Three searches are separate: Buyer Property Discovery, Private Portfolio Search, Agency Intelligence Search» (01 §5).
- «Judging deployment: fixed SHA, own Neon data, S3 prefix, IAM, AI budget; a normal push never updates it» (02, 03).
- Строка про Kiro — по решению [C-07](CONTRADICTIONS.md#c-07).

### `contracts.md`
- Новые контракты с версиями: `Account v0.1`, `Portfolio v0.1`, `AccessGrant v0.1`, `MaterialIngestion v0.1` (документы отдельно от фото-evidence, 03 «Intake»), `AIAnalysisRecord v0.1` (без сырых ПД и полных промптов, 03 «AI-анализ» п.5).
- «Ownership lives outside M0; M0 v0.1 stays frozen» — после решения [C-08](CONTRADICTIONS.md#c-08).

### `safety.md`
- «Before any external AI call: minimize and pseudonymize; never send full originals; pseudonymized data is still personal data; never claim full anonymization» (06 §4).
- «No real client documents before the privacy gate: isolation, notice, retention, deletion» (09 E11, 06 §9).
- «Report reuse or sale only with recorded rights; existence of another client's report is not disclosed» (01 §6).
- «M11: preliminary legal screening only; never “clean title”» (06 §8) — дополняет существующую строку.
- Строка M12 — по решению [C-06](CONTRADICTIONS.md#c-06).

### Новый `privacy.md` (по 06)
Категории данных, правовое основание, процессоры, сроки — только ссылкой на утверждённую retention matrix; без выдуманных сроков (06 §5).
