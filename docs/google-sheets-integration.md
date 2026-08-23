# Google Sheets integration setup

Stage 2 uses Chrome's native Identity API and the Google Sheets REST API. The spreadsheet stays private: never enable “Anyone with the link can edit.”

## Google Cloud and OAuth setup

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create or select a project for this extension.
2. Open **APIs & Services → Library**, search for **Google Sheets API**, and enable it. The extension does not need the Google Drive API.
3. Open **Google Auth Platform** (some consoles still label this **OAuth consent screen**). Configure Branding with an app name, support email, and developer contact.
4. Configure the Audience. For personal development, choose **External**, keep the app in testing, and add your Google account under **Test users**. A Google Workspace project may use **Internal** when appropriate.
5. Under Data Access/scopes, add `https://www.googleapis.com/auth/spreadsheets`.
6. Build once with `npm run build`, load `dist` from `chrome://extensions`, and copy the extension ID shown on its card. Keep using this same unpacked-extension entry and folder so the ID remains stable.
7. In Google Auth Platform, open **Clients → Create client**. Choose **Chrome Extension**, enter the extension ID, and create the client.
8. Copy `oauth.config.example.json` to `oauth.local.json` and replace the placeholder with the Chrome extension OAuth client ID:

   ```json
   {
     "clientId": "123456789-example.apps.googleusercontent.com"
   }
   ```

9. Run `npm run build` again and click **Reload** on the existing extension card. Inspect `dist/manifest.json` to confirm the build inserted the `oauth2` block.
10. Open the extension's **Details → Extension options**, click **Connect Google Account**, and approve Google Sheets access.

The normal build validates `oauth.local.json` before replacing `dist`. If the local OAuth configuration is incomplete, the last working build remains intact. To deliberately rebuild a non-connected extension while resolving OAuth setup, run `npm run build -- --without-oauth`; this omits the manifest OAuth block and therefore cannot connect to Google Sheets.

Chrome's [`identity.getAuthToken`](https://developer.chrome.com/docs/extensions/reference/api/identity) obtains and caches short-lived access tokens. The project never writes tokens to `chrome.storage`, files, logs, or source control. A rejected/expired token is removed from Chrome's cache and requested again. **Disconnect** clears Chrome's cached authorization state.

## OAuth scope

The only OAuth scope is:

`https://www.googleapis.com/auth/spreadsheets`

It permits reading and writing Google Sheets. This is the minimum practical scope for appending to an existing spreadsheet selected by ID. `drive.file` is insufficient for an arbitrary pre-existing sheet unless the extension also implements a Google file-selection/creation flow. No email, profile, Google Drive, or Gmail scope is requested.

## Configure the tracker

1. Keep the spreadsheet private and share it only with the Google account you connect.
2. Copy the spreadsheet ID from the URL between `/d/` and `/edit`. The options page also accepts the full Sheets URL.
3. Enter the sheet/tab name. It defaults to `Internship Tracker`.
4. Ensure one row within the first 50 rows contains all required headers:
   `Role`, `Company`, `Industry`, `Location`, `Apply Date`, `Open Date`, `Deadline`, `Status`, `Job URL`, and `Notes`.
5. Click **Save Settings**, then **Test Connection**. The test verifies OAuth, spreadsheet access, tab existence, and all required headers.

Headers may be reordered and may contain extra whitespace. They are matched by normalized header name, not by fixed column letter. Missing headers stop synchronization with an actionable error. The extension appends through the Sheets [`values.append`](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append) endpoint using raw values and does not touch dashboard/count cells. Raw input keeps extracted page text from being interpreted as a spreadsheet formula; dates are written consistently as `YYYY-MM-DD` text.

## Private versus repository configuration

- Committed/public: source code, the OAuth placeholder example, permissions, scope name, and setup documentation.
- Local/private: `oauth.local.json`, spreadsheet ID/tab settings, Google authorization state, and application sync records.
- Never commit: client configuration for your personal extension, access tokens, spreadsheet IDs, or application data.

The OAuth client ID is not a client secret, and Chrome extension clients do not use a client secret. This project still keeps the ID in the ignored local file to avoid publishing user-specific configuration.

## First real synchronization test

1. Complete **Test Connection** successfully in Settings.
2. Open a job page and click the extension.
3. Choose **Track Current Application** and verify every field.
4. Click **Add to Tracker** and approve Google access if prompted.
5. Wait for the success message, then verify exactly one new row in `Internship Tracker`.
6. Try the same job again to confirm the duplicate warning appears. Do not choose **Add Anyway** unless you intentionally want another row.

If authentication, access, or the network fails, the reviewed application is retained in local extension storage with `pending`, `failed`, or `synced` state. Open **Google Sheets settings** to retry pending/failed records. This is intentionally a simple recovery queue, not an automatic background sync engine.

## Chrome permissions

- `activeTab`: read only the page where the user explicitly invokes tracking.
- `scripting`: inject the extraction content script into that active tab.
- `storage`: save local settings and sync/retry records.
- `identity`: request and clear Google OAuth access through Chrome.
- `https://sheets.googleapis.com/*`: call only the Google Sheets API from extension pages/service worker.

The extension does not request `<all_urls>`, persistent job-site host access, `identity.email`, or Google Drive access.
