# Google Sheets integration setup

Stage 2 uses the browser Identity API and the Google Sheets REST API. The spreadsheet stays private: never enable “Anyone with the link can edit.” Chrome uses its native token API; Microsoft Edge uses the browser's OAuth web-auth callback flow.

## Google Cloud and OAuth setup

### Portable Edge development build

The source manifest includes a public development key so unpacked builds use a consistent extension ID across machines and paths. The key is public identification material; no private key is included. Store distribution may assign a different identity.

For a configured portable build, set the existing Edge Web application client ID in the ignored `oauth.local.json`, then run `npm run package:edge` (requires the `zip` utility). This builds `dist` and creates the ignored `internship-tracker-edge.zip`, printing the stable redirect URI. Register that URI under the existing Google OAuth client's **Authorized redirect URIs**, retaining older URIs while older installations are in use.

Extract the ZIP to a permanent folder on each machine and load that folder using **Load unpacked** in `edge://extensions`. The built files already contain the public OAuth client ID, so recipient machines do not need Node, `oauth.local.json`, or a rebuild. Each browser profile still signs into Google and saves its spreadsheet destination separately. The archive does not include saved browser settings, tokens, or application records. Keep the archive out of Git as a user-configured build.

Adding the manifest key changes the identity of older unpacked installations that did not use it. Load the new build as a separate installation and configure its destination again; settings and pending records stay with the old identity. Verify the new connection before removing the old installation. The current installation's exact redirect URI is also displayed under **Google connection setup** in extension options.

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create or select a project for this extension.
2. Open **APIs & Services → Library**, search for **Google Sheets API**, and enable it. The extension does not need the Google Drive API.
3. Open **Google Auth Platform** (some consoles still label this **OAuth consent screen**). Configure Branding with an app name, support email, and developer contact.
4. Configure the Audience. For personal development, choose **External**, keep the app in testing, and add your Google account under **Test users**. A Google Workspace project may use **Internal** when appropriate.
5. Under Data Access/scopes, add `https://www.googleapis.com/auth/spreadsheets`.
6. Create the OAuth client(s) for the browser(s) you will use:

   - **Chrome:** Load the unpacked build in `chrome://extensions`, copy its extension ID, then create a **Chrome Extension** OAuth client with that ID.
   - **Microsoft Edge:** Load the unpacked build in `edge://extensions`, copy its Edge extension ID, then create a separate **Web application** OAuth client. Add this exact Authorized redirect URI, replacing the placeholder with the Edge extension ID:

     ```text
     https://<EDGE_EXTENSION_ID>.chromiumapp.org/google-oauth
     ```

     This is the value returned by `chrome.identity.getRedirectURL("google-oauth")`; the scheme, host, path, and trailing-slash behavior must exactly match the Cloud Console entry.

7. Copy `oauth.config.example.json` to `oauth.local.json` and replace the placeholders for the browser clients you need:

   ```json
   {
     "chromeClientId": "123456789-chrome-client.apps.googleusercontent.com",
     "edgeClientId": "123456789-edge-client.apps.googleusercontent.com"
   }
   ```

   `clientId` remains accepted as a backwards-compatible alias for `chromeClientId`. Use a real client ID, not any `YOUR_...` placeholder. You may omit the client for a browser you do not use.

8. Run `npm run build` again and click **Reload** on the existing extension card. A Chrome build inserts its `oauth2` block into `dist/manifest.json`; the Edge web-flow client is compiled into the local build and is not a secret.
9. Open the extension's **Details → Extension options**, click **Connect Google Account**, and approve Google Sheets access.

The normal build validates `oauth.local.json` before replacing `dist`. If the local OAuth configuration is incomplete, the last working build remains intact. To deliberately rebuild a non-connected extension while resolving OAuth setup, run `npm run build -- --without-oauth`; this omits the manifest OAuth block and therefore cannot connect to Google Sheets.

On Chrome, [`identity.getAuthToken`](https://developer.chrome.com/docs/extensions/reference/api/identity) obtains and caches short-lived access tokens. On Edge, which [does not support `identity.getAuthToken`](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/api-support), the extension uses [`identity.launchWebAuthFlow`](https://developer.chrome.com/docs/extensions/reference/api/identity) and `getRedirectURL` to receive a short-lived Sheets token through its extension-specific callback. The Edge request includes a cryptographically generated state value; the response must match both that state and the exact extension callback origin/path before its bearer token is accepted. Edge tokens are held only in the active service-worker request and are never written to `chrome.storage`, files, logs, or source control. A web flow is repeated when Edge needs a new token. **Disconnect** clears Chrome's cached authorization state; there is no Edge token persistence to clear.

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

**Connect Google Account** saves the current destination and asks Google to show an account chooser on Edge. If a spreadsheet is selected, it also verifies the tab and headers before reporting a successful connection. Without a destination, the message confirms authorization only. Ordinary tracking requests do not force account selection; Google may authorize them without showing a window when an existing Google session and consent suffice. The Sheets client binds the default browser fetch function to its global receiver for compatibility with Edge service workers.

Headers may be reordered and may contain extra whitespace. They are matched by normalized header name, not by fixed column letter. Missing headers stop synchronization with an actionable error. The extension reads actual values and formulas within the tracker columns and writes to the first empty row after the headers using the Sheets `values.update` endpoint. Formatting alone does not make a row occupied, but formulas do. The write uses raw values and does not touch dashboard/count cells. Raw input keeps extracted page text from being interpreted as a spreadsheet formula; dates are written consistently as `YYYY-MM-DD` text. Row selection and writing are separate requests, so simultaneous edits to the same empty row can conflict.

## Private versus repository configuration

- Committed/public: source code, the OAuth placeholder example, permissions, scope name, and setup documentation.
- Local/private: `oauth.local.json`, spreadsheet ID/tab settings, Google authorization state, and application sync records.
- Never commit: client configuration for your personal extension, access tokens, spreadsheet IDs, or application data.

OAuth client IDs are not client secrets. Chrome extension clients do not use a client secret; the Edge web flow uses a public web client ID with an extension-specific redirect URI and does not send a client secret. This project still keeps IDs in the ignored local file to avoid publishing user-specific configuration.

## First real synchronization test

1. Complete **Test Connection** successfully in Settings.
2. Open a job page and click the extension.
3. Choose **Track Current Application** and verify every field.
4. Click **Add to Tracker** and approve Google access if prompted.
5. Wait for the success message, then verify exactly one new row in `Internship Tracker`.
6. Try the same job again to confirm the duplicate warning appears. Do not choose **Add Anyway** unless you intentionally want another row.

If authentication, access, or the network fails, the reviewed application is retained in local extension storage with `pending`, `failed`, or `synced` state. Open **Google Sheets settings** to retry pending/failed records. This is intentionally a simple recovery queue, not an automatic background sync engine.

## Browser permissions

- `activeTab`: read only the page where the user explicitly invokes tracking.
- `scripting`: inject the extraction content script into that active tab.
- `storage`: save local settings and sync/retry records.
- `identity`: request and clear Google OAuth access through Chrome or Edge.
- `https://sheets.googleapis.com/*`: call only the Google Sheets API from extension pages/service worker.

The extension does not request `<all_urls>`, persistent job-site host access, `identity.email`, or Google Drive access.
