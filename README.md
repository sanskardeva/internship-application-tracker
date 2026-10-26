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

## Load in Microsoft Edge

1. Follow the [Google Sheets setup guide](docs/google-sheets-integration.md) to configure an Edge **Web application** OAuth client and the ignored `oauth.local.json` file. An existing client can be reused.
2. Run `npm install` and `npm run build` from the repository folder.
3. Open `edge://extensions`, turn on **Developer mode**, and choose **Load unpacked**.
4. Select this repository's `dist` folder.
5. Open **Details → Extension options**. Under **Google connection setup**, copy the redirect URI and add it to the OAuth client's **Authorized redirect URIs** if it is not already registered. Keep older URIs for older installations that still use them.
6. Enter the spreadsheet URL and tab name (`Internship Tracker` by default), then click **Connect Google Account**. Select the account with access to the tracker. A successful connection reports the discovered header row.
7. Open a job posting, choose **Track Current Application**, review the fields, and select **Add to Tracker**.

After source changes, rebuild, click **Reload** on the extension card, and reopen the popup or settings page.

## Install on another machine without building

A portable build includes the extension's OAuth client ID and stable development identity. Each browser profile signs into Google and saves its own spreadsheet destination; tokens, spreadsheet settings, and application records are not transferred.

On a configured development machine with dependencies installed and a valid `edgeClientId` in `oauth.local.json`, run:

```sh
npm run package:edge
```

This requires the `zip` utility and creates `internship-tracker-edge.zip` in the repository folder. It also prints the redirect URI, which needs to be registered once for that OAuth client. The source manifest's public key keeps the development ID consistent across machines.

On the destination machine:

1. Copy the ZIP and extract it into a permanent folder.
2. Open `edge://extensions`, enable **Developer mode**, and choose **Load unpacked**.
3. Select the extracted folder containing `manifest.json`.
4. Open **Details → Extension options**, enter the spreadsheet URL and tab name, and click **Connect Google Account**.

The destination machine does not need Node/npm, a local OAuth configuration file, or a new OAuth client. Google Cloud testing restrictions still apply to the account being used.

The ZIP, `dist`, and `oauth.local.json` are excluded from Git. Cloning the GitHub repository retrieves the source and these instructions, not a configured portable build. Transfer the ZIP separately, or use the development setup above to build from a clone.

Portable builds are snapshots. To update one, generate a new ZIP and replace the contents of the same extracted folder, then click **Reload** in Edge. Keeping the same folder and extension identity preserves that installation's local settings. See the [setup guide](docs/google-sheets-integration.md#portable-edge-development-build) for migration details when replacing an older extension identity.

## Load in Chrome

1. Run `npm run build`.
2. Open `chrome://extensions`, turn on **Developer mode**, and choose **Load unpacked**.
3. Select this repository's `dist` folder.
4. Follow the [Google Sheets setup guide](docs/google-sheets-integration.md), rebuild, and reload the extension.
5. Open a public job page, click the extension, choose **Track Current Application**, review the fields, and select **Add to Tracker**.

If you make source changes, rebuild and click Chrome's reload icon for the extension.

## Permissions and privacy

The extension requests `activeTab`, `scripting`, `storage`, and `identity`, plus access only to `https://sheets.googleapis.com/*`. It can read a job page only after you invoke it on that tab. Chrome uses native Identity tokens while Edge uses a validated browser OAuth callback; tokens are never stored by this project. Failed sync records stay locally so applications are not silently lost. Do not put OAuth configuration, tokens, spreadsheet IDs, or application data in the repository.

## Roadmap

Stage 2 provides secure Google authentication, configurable private-sheet integration, header-name mapping, and Sheets-side duplicate checks. Later stages cover high-confidence submission detection, deeper ATS support, and polish. See [the development plan](docs/development-plan.md).

## Screenshots

Demo screenshot placeholder — add a scrubbed image once the popup visual design is finalized.
