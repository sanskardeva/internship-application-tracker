# Internship Application Tracker — development notes

- Keep the Chrome extension Manifest V3-compatible and framework-free unless a change clearly justifies otherwise.
- Treat the Google Sheet headers as an external schema; map by header name, never by column position.
- Never commit OAuth credentials, tokens, spreadsheet IDs, personal application data, or local settings.
- Keep ATS adapters independent of Chrome APIs and Google Sheets so they remain unit-testable.
- Run `npm run check` before handing off implementation work. Put design detail in `docs/`.
