# Architecture

```text
Popup → current-tab content script → ATS detector → adapter + generic extractor
      ← normalized JobApplication ← editable review form
      → service worker → local pending records (Chrome storage)
```

`src/extractors` is deliberately independent of Chrome APIs. The ATS detector identifies Microsoft Careers, Greenhouse, Lever, Ashby, Workday, or falls back to a generic extractor. ATS adapters only extract page fields; they do not save data or communicate with an API.

Extraction prefers a site adapter's selected-job detail data, then JobPosting JSON-LD, job-specific metadata, scoped generic DOM fields, and finally a meaningful document title. Generic titles such as “Jobs” and “Careers” are rejected rather than recorded. An adapter can produce a canonical per-job URL when a listing SPA has a stable job identifier.

`src/core` owns the normalized `JobApplication` model, cleanup, validation, and conservative duplicate heuristics. The service worker is the persistence boundary. Today it saves reviewed records locally; in Stage 2 the same boundary will host the Google Sheets integration.

The sheet schema will be external. A later Sheets adapter must read the configured tab's header row and create a header-name-to-column mapping before reading or appending values.
