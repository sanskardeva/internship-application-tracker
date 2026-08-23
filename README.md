# Internship Application Tracker

A privacy-conscious Chrome extension for collecting internship and research opportunities from job pages. It gives you an editable preview first, so extraction never silently creates an application record.

## Current features

- Manual **Track Current Application** action for the open tab
- Generic extraction from structured JobPosting JSON-LD and common page markup
- Initial adapters for Microsoft Careers, Greenhouse, Lever, Ashby, and Workday
- Editable fields matching the future Google Sheet schema
- Private Google Sheets synchronization with explicit Google account connection
- Header-driven row mapping, duplicate warnings, and local retry records for failed syncs
- Configurable spreadsheet ID and tab name through the extension options page

## Architecture

The popup injects a content script into the user-selected active tab. The script identifies the ATS, combines an ATS-specific adapter with generic page extraction, and returns a normalized `JobApplication` for review. Extraction prefers job-specific adapter data over page-wide generic fallbacks and rejects headings such as “Jobs”. After review, the service worker validates the application, checks the configured Sheet for duplicates, and appends through the Google Sheets API. See [architecture documentation](docs/architecture.md).

## Develop

```sh
npm install
npm run build
npm run check
```

`npm run dev` rebuilds the extension while you work. Tests use synthetic DOM fixtures; no real job applications are needed.

## Load in Chrome

1. Run `npm run build`.
2. Open `chrome://extensions`, turn on **Developer mode**, and choose **Load unpacked**.
3. Select this repository's `dist` folder.
4. Follow the [Google Sheets setup guide](docs/google-sheets-integration.md), rebuild, and reload the extension.
5. Open a public job page, click the extension, choose **Track Current Application**, review the fields, and select **Add to Tracker**.

If you make source changes, rebuild and click Chrome's reload icon for the extension.

## Permissions and privacy

The extension requests `activeTab`, `scripting`, `storage`, and `identity`, plus access only to `https://sheets.googleapis.com/*`. It can read a job page only after you invoke it on that tab. Google access uses Chrome Identity and the Sheets-only OAuth scope; tokens are cached by Chrome and never stored by this project. Failed sync records stay locally so applications are not silently lost. Do not put OAuth configuration, tokens, spreadsheet IDs, or application data in the repository.

## Roadmap

Stage 2 provides secure Google authentication, configurable private-sheet integration, header-name mapping, and Sheets-side duplicate checks. Later stages cover high-confidence submission detection, deeper ATS support, and polish. See [the development plan](docs/development-plan.md).

## Screenshots

Demo screenshot placeholder — add a scrubbed image once the popup visual design is finalized.
