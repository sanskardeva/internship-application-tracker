# Product specification

## Current scope — Stages 0–2

Internship Application Tracker is a Chrome extension that lets a candidate review job details from the open page and append the reviewed application to a configured private Google Sheet. Each record follows the Sheet schema: Role, Company, Industry, Location, Apply Date, Open Date, Deadline, Status, Job URL, and Notes.

The user opens a job page, clicks **Track Current Application**, reviews the editable preview, and selects **Add to Tracker**. The extension fills only values observed in page markup; uncertain fields remain blank. The default status is **Applied**. A local sync record protects the reviewed application until Google Sheets accepts it.

## Explicitly out of scope

This version does not access email or detect successful application submission automatically. It does not claim that tracked entries were submitted to a job board.

## Privacy posture

Only the current tab is read after a user clicks the tracker, using Chrome's `activeTab` permission. The user explicitly connects Google and configures a private spreadsheet. Application data is sent only to the Google Sheets API and retained locally for sync recovery. OAuth tokens remain in Chrome Identity's cache rather than extension storage.
