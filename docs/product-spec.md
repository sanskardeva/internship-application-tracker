# Product specification

## Current scope — Stages 0–1

Internship Application Tracker is a Chrome extension that lets a candidate review job details from the open page and save a local pending record. Each record follows the future Google Sheet schema: Role, Company, Industry, Location, Apply Date, Open Date, Deadline, Status, Job URL, and Notes.

The user opens a job page, clicks **Track Current Application**, reviews the editable preview, and saves it locally. The extension fills only values observed in page markup; uncertain fields remain blank. The default status is **Applied**.

## Explicitly out of scope

This version does not access Google, Google Sheets, email, or external services. It does not detect successful application submission automatically. It does not claim that locally saved entries were submitted to a job board.

## Privacy posture

Only the current tab is read after a user clicks the tracker, using Chrome's `activeTab` permission. Saved pending records stay in Chrome extension local storage. No application data leaves the browser in this release.
