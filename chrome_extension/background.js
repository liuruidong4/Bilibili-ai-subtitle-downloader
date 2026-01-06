// Background script to manage state
// Using chrome.storage.local to persist data across service worker wakes/sleeps
// Service workers are ephemeral, so global variables like 'tabSubtitles' will be lost.

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    // Content script asking for its own Tab ID
    if (request.type === 'GET_TAB_ID') {
        if (sender.tab && sender.tab.id) {
            sendResponse({ tabId: sender.tab.id });
        } else {
            sendResponse({ tabId: null });
        }
        return false;
    }
    
    if (request.type === 'UPDATE_BADGE') {
        if (request.tabId) {
            chrome.action.setBadgeText({ text: String(request.count), tabId: request.tabId });
        }
        return false;
    }

    if (request.type === 'GET_SUBTITLES') {
        const tabId = request.tabId;
        // console.log(`[Background] Popup requested subtitles for tab ${tabId}`);
        chrome.storage.local.get([String(tabId)], (result) => {
            // Check for error in case of async issues
            if (chrome.runtime.lastError) {
                console.error("Storage read error:", chrome.runtime.lastError);
                sendResponse({ subtitles: [] });
                return;
            }
            const data = result[String(tabId)] || { subtitles: [] };
            // console.log(`[Background] Returning ${data.subtitles.length} subtitles`);
            sendResponse(data);
        });
        return true; // Keep channel open for async response
    }
});

// Clean up when tab closed
chrome.tabs.onRemoved.addListener((tabId) => {
    chrome.storage.local.remove(String(tabId));
});
