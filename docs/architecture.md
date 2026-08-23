# Architecture

```text
Popup → current-tab content script → ATS detector → adapter + generic extractor
      ← normalized JobApplication ← editable review form
      → service worker → local pending record → duplicate check → Google Sheets
                                             ↘ failed/pending retry state
```

`src/extractors` is deliberately independent of Chrome APIs. The ATS detector identifies Microsoft Careers, Greenhouse, Lever, Ashby, Workday, or falls back to a generic extractor. ATS adapters only extract page fields; they do not save data or communicate with an API.

Extraction prefers a site adapter's selected-job detail data, then JobPosting JSON-LD, job-specific metadata, scoped generic DOM fields, and finally a meaningful document title. Generic titles such as “Jobs” and “Careers” are rejected rather than recorded. An adapter can produce a canonical per-job URL when a listing SPA has a stable job identifier.

`src/core` owns the normalized `JobApplication` model, cleanup, validation, and conservative duplicate heuristics. `src/sheets` owns the testable REST client, header discovery, row serialization, and tracker workflow. The service worker is the persistence and authentication boundary: it records reviewed applications locally before network work, uses Chrome Identity to authorize the Sheets client, and marks records synced or failed.

The Sheet schema is external. The tracker reads up to the first 50 rows, locates all ten required headers by normalized name, and builds an absolute header-to-column map. Row serialization is relative to the discovered table span, so columns may be reordered without corrupting data. A stable normalized job URL is the strongest duplicate signal; matching company/role within 30 days is a secondary warning.
