# Multilingual Steering (permanent)

Owner order 2026-11-24 (K-021 rework). Mandatory for every component of the application and every AI call (prompts state the
output language explicitly, give an example in that language, and forbid untranslated values), now and later.

1. Everything the user reads is in the session language (RU, SR Latin, SR Cyrillic, EN, HE): interface texts, the
   engineer's lines, AI results, characteristic names AND values, material and document names, photo captions.
   Example (RU): «Centralno grejanje» → «Центральное отопление»; «PVC stolarija» → «Пластиковые окна»;
   «Listing text» → «Текст объявления»; «Seller message» → «Сообщение продавца».
2. Original documents and quotes are kept unchanged in the data (evidence) and shown only where the original itself is
   meant (e.g. a document viewer). They never replace the localized user-facing text.
3. No internal ids, model names, statuses, English templates or raw database values on user screens.
4. Hebrew is right-to-left; Serbian Cyrillic is the session's script choice.
