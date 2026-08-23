# Internship Application Tracker

A privacy-conscious Chrome extension for collecting internship and research opportunities from job pages. It gives you an editable preview first, so extraction never silently creates an application record.

## Current features

- Manual **Track Current Application** action for the open tab
- Generic extraction from structured JobPosting JSON-LD and common page markup
- Initial adapters for Microsoft Careers, Greenhouse, Lever, Ashby, and Workday
- Editable fields matching the future Google Sheet schema
- Local-only pending records with a warning for likely duplicates
- No OAuth, Google Sheets access, or network transmission in this release

## Architecture

The popup injects a content script into the user-selected active tab. The script identifies the ATS, combines an ATS-specific adapter with generic page extraction, and returns a normalized `JobApplication` for review. Extraction prefers job-specific adapter data over page-wide generic fallbacks, and rejects headings such as “Jobs”. The service worker validates and stores approved local records. See [architecture documentation](docs/architecture.md).

## Develop

```sh
npm install
npm run check
```

`npm run dev` rebuilds the extension while you work. Tests use synthetic DOM fixtures; no real job applications are needed.

## Load in Chrome

1. Run `npm run build`.
2. Open `chrome://extensions`, turn on **Developer mode**, and choose **Load unpacked**.
3. Select this repository's `dist` folder.
4. Open a public job page, click the extension, choose **Track Current Application**, review the fields, and save the local record.

If you make source changes, rebuild and click Chrome's reload icon for the extension.

## Permissions and privacy

The extension requests `activeTab`, `scripting`, and `storage` only. It can read a page only after you invoke it on that tab. Until Stage 2, application data stays in Chrome extension storage and is not sent anywhere. Do not put personal configuration, tokens, or spreadsheet IDs in the repository.

## Roadmap

Stage 2 will add secure Google authentication, configurable private-sheet integration, header-name mapping, and Sheets-side duplicate checks. Later stages cover high-confidence submission detection, deeper ATS support, and polish. See [the development plan](docs/development-plan.md).

## Screenshots

Demo screenshot placeholder — add a scrubbed image once the popup visual design is finalized.
