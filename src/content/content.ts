import { extractApplication } from "../extractors";

chrome.runtime.onMessage.addListener((message: { type?: string }, _sender, sendResponse) => {
  if (message.type !== "TRACK_CURRENT_APPLICATION") return;
  try {
    sendResponse({ ok: true, result: extractApplication({ document, url: window.location.href, now: new Date() }) });
  } catch (error) {
    sendResponse({ ok: false, error: error instanceof Error ? error.message : "Could not read this page." });
  }
});
