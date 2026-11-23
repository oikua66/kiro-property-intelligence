# 03 — Целевая техническая архитектура (не утверждённый проект)

## Контуры

```text
Браузер [EN/RU/SR/HE RTL]
  -> Vercel Web + server API
       -> AuthSession / Account / Authorization (не технические токены на UI)
       -> Portfolio / PropertyIdentity / PrivateInspectionCase / Permission
       -> MaterialIngestion / PrivacyProcessing / PrimarySourceDiscovery
       -> IntakeService / PropertyTypeClassifier / ChecklistPlanner
       -> AIAnalysisProvider / AssessmentService / QuestionSuggestion / TranslationProvider
       -> EvidenceStorage / ReportService / Export
  -> Neon PostgreSQL (structured, ownership, citations, versions, audit)
  -> OVHcloud S3 private (originals, evidence, generated reports)
  -> AI provider server-side via approved data-minimized adapter
  -> Optional Contabo/Coolify worker ONLY upon measured need
```

Kiro CLI/Crew только в разработке, не runtime. J2IAM — авторизация инфраструктурных агентов, **не** вход конечного пользователя и не загрузка его файлов. Сохранить существующие `EvidenceStorage`, M0 property record, InspectionCase, service ports, K-009 Intake, K-010 Report, UML K-011; их адаптация не должна разрушать проверенный контракт.

## Сущности и права

```text
Account 1--* Portfolio 1--* PortfolioEntry
Account 1--* AuthSession
PortfolioEntry *--1 PropertyIdentity
PropertyIdentity 1--* PropertySource
PropertyIdentity 1--* InspectionCase [each has its own owning workspace]
InspectionCase 1--* VisitSession 1--* ChecklistItem 1--* Observation
Observation 1--* EvidenceAsset
InspectionCase 1--* SellerQuestion 1--* SellerAnswer
SellerQuestion/Answer 1--* TranslationRecord
InspectionCase 1--* ReportVersion 1--* ReportSection
Organization 1--* OrganizationMembership [B2B roadmap]
Organization 1--* AgencyWorkspace [B2B roadmap]
InspectionCase 1--* DelegatedAccess [roadmap]
PropertyIdentity 1--* RedistributableReport [permissioned roadmap]
SpecialistDirectory [roadmap]
ProcessingActivity, ConsentOrOtherLegalBasis, AuditEvent, DataDeletionRequest
```

Не навязывать концептуальные таблицы в Neon без reconciliation и отдельного разрешения миграции. **Запрет переносить данные одного пользователя в каталог агентства только из-за совпадения адреса**. Авторизация не должна зависеть только от знания UUID или секретного query-token. Доступ к объекту проверяется на сервере по session → account/workspace → case → asset/report, с тестами двух разных пользователей.

## Регистрация и сессии

Обычная signup/signin/recovery, подтверждение email и устойчивые сессии. Провайдер и способ входа ещё не утверждены: сравнить существующий Neon-стек и варианты, выбрать по критериям безопасности, удобства, стоимости и независимости. Не хранить пароли вручную без обоснованного решения; использовать признанный парольный или passwordless протокол с защитой от enumeration, CSRF, session fixation и brute force. Приватные сессионные cookies с HttpOnly/Secure/SameSite там, где подходит. `CASE_API_TOKEN` и административные ключи не вводятся клиентом. Invite-токены для будущего делегата — отдельные, ограниченные по правам и срокам.

## Intake и поддержка документов

Обычный путь для квартиры, дома и произвольных материалов. Источник может быть объявлением, URL, текстом, PDF, изображением, письмом; каждый формат имеет статус `supported/tested/unsupported`. Для PDF и документов нужен отдельный storage/validation контракт, а не расширение regex для фото. Ограничение MIME/сигнатуры, размера, malware-scan либо карантин, защита от SSRF при URL, metadata EXIF, сканирование PII, источник, автор и лицензия. Не копировать чужие изображения без прав. Primary Source Discovery: внешние источники используются при фактическом разрешённом доступе, отсутствие доступа честно объясняется.

## AI-анализ и доказуемость

Провайдер server-side, заменяемый порт `AIAnalysisProvider`. Pipeline:

1. Детерминированное извлечение текста/метаданных, разбиение на источники, классификация типов чувствительных данных.
2. Минимизация и псевдонимизация данных, удаление необязательных идентификаторов перед запросом внешнего AI; запрет отправлять полный оригинал «на всякий случай».
3. Извлечение фактов с цитатой/ссылкой на источник, признаками `reported/observed/confirmed/inferred/unknown/not_checked`; классификация объекта, выявление противоречий.
4. AI предлагает направления осмотра, вопросы продавцу, предупреждения, специалиста; не выносит гарантированного диагноза.
5. Сохранение версии нормализованных фактов/модели/параметров обработки без сырых PII и полных prompt-логов; человек видит ограничения и может уточнять сведения.
6. ReportService собирает версионированный отчёт и PDF, где невозможно спутать источник, наблюдение, предположение и неустановленный факт.

Тесты на «не выдумывать дефекты», недостоверные источники, prompt injection в объявлениях и ошибочную редактировку данных. Лимиты времени/расходов AI — внутренний операционный контроль, не искусственный предел «5 дел» как бизнес-правило. Не заявлять вызовы реального AI, пока они не наблюдались на runtime.

## Приватные файлы

OVHcloud endpoint `https://s3.eu-west-par.io.cloud.ovh.net/`, region `eu-west-par`, bucket `just2digi-infrastructure`; префикс `kiro-property-intelligence/<environment>/...`. Отдельные сервисные IAM-учётные данные с минимальными правами на среду, шифрование при передаче и хранении; ни S3-креды, ни постоянные приватные URL клиенту. В Neon checksum/MIME/size/owner/source/lifecycle. Загрузка originals и evidence — разные контракты; доступ по авторизованному API или коротким presigned URL после серверной проверки прав; не рассчитывать только на ACL. Не удалять originals в рамках удаления производных файлов; orphan-sweep с dry-run, audit, ретенцией и контролем резервных копий.

## Поиск и B2B — архитектурно заложены

- **MarketSourceAdapter/M1** ищет актуальные объявления; права использования и действительность API перепроверяются, не обещать полноценный агрегатор сейчас.
- **PortfolioSearch** работает только в пределах владельца.
- **AgencyDiscovery** работает по отдельному разрешённому каталогу, не индексирует и не раскрывает приватные досье.
- **ReportRightsService** учитывает согласованные права на повторное использование, ограничения третьих лиц, версии редактирования, юридический статус и истечение актуальности. Агентство не может изменять независимые результаты.
- B2B identities, agency roles, delegated access, expert directory отмечаются `planned`, не «реализовано».

## Два deployment и сохранение разработки

**Judging:** фиксированный SHA, отдельный Vercel deployment и URL, отдельные данные Neon, S3-prefix и IAM, отдельные тестовые аккаунты и лимит расходов AI, стабильность до 29.01.2027. **Commercial/Development:** дальнейшие коммиты и релизы в отдельной среде, без автоматического изменения judging URL. Одно кодовое ядро. Не вводить второй репозиторий без отдельно подтверждённой необходимости. Требуется тест отсутствия связи между данными сред.

## Legal/Privacy boundary

См. `06_LEGAL_AND_PRIVACY.md`: согласованная цель обработки, правовое основание для каждой операции, минимизация при AI, сроки, удаление, права субъекта, реагирование на инциденты, юридический screening по недвижимости только как вспомогательная проверка, не заключение. Система не отправляет документы третьей стороне по умолчанию и не делает вывод «чистый титул» без достаточных реестровых данных.

## Что не следует считать сделанным

Наличие интерфейса, мок-теста, статического AI adapter или UML-диаграммы не подтверждает реальную регистрацию, действующий PII-фильтр, успешно обработанный произвольный PDF, реальные вызовы AI, подтверждённую запись в Neon/S3, фискализацию или судейское deployment.
