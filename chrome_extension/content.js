// This script runs in the isolated world
// It injects inject.js into the main world and listens for messages

// Inject the interceptor
const s = document.createElement('script');
s.src = chrome.runtime.getURL('inject.js');
s.onload = function() {
    this.remove();
};
(document.head || document.documentElement).appendChild(s);

// Listen for messages from the injected script
window.addEventListener('message', function(event) {
    if (event.source !== window) return;
    
    if (event.data.type && event.data.type === 'BILI_SUB_INTERCEPT') {
        const payload = event.data.payload;
        const { url, data } = payload;
        
        console.log('[BiliSubGet] Content script received data, saving directly to storage:', url);

        // FALLBACK STRATEGY:
        // If we can't get Tab ID (Background is dead), we use the URL as part of the key.
        // Or better yet, we just use a fixed key for the "current page" data since Popup will read from the same context?
        // NO, Popup runs in a separate context but shares storage.
        // We really need a key that Popup can guess.
        
        // Strategy: Use URL as key if Tab ID fails.
        // But Popup needs to know the URL to look up.
        // Actually, Popup can get the current Tab URL.
        
        getTabId().then(tabId => {
            if (tabId) {
                saveToStorage(String(tabId), url, data);
            } else {
                // Background is dead. Fallback to using URL as key.
                // We'll strip query params to make it cleaner/more stable? No, video ID is in URL.
                // Let's use window.location.href (the page URL) as the key.
                console.log('[BiliSubGet] Using Page URL as storage key fallback');
                const pageUrl = window.location.href.split('?')[0]; // simple base URL
                saveToStorage(pageUrl, url, data);
            }
        });
    }
});

let _tabIdCache = null;
function getTabId() {
    if (_tabIdCache) return Promise.resolve(_tabIdCache);
    return new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: 'GET_TAB_ID' }, (response) => {
            if (chrome.runtime.lastError || !response) {
                // Fallback: If background is dead, we might be stuck. 
                // But usually GET_TAB_ID is fast and simple.
                // If fails, we can try to use a dummy key or retry?
                console.log('[BiliSubGet] Failed to get Tab ID from background:', chrome.runtime.lastError);
                resolve(null);
            } else {
                _tabIdCache = response.tabId;
                resolve(response.tabId);
            }
        });
    });
}

function saveToStorage(tabId, url, data) {
    const key = String(tabId);
    chrome.storage.local.get([key], (result) => {
        let currentData = result[key] || { subtitles: [] };
        let updated = false;

        // Logic copied from background.js to run locally in content script
        
        // Case 1: Player V2
        if (url.includes('player/wbi/v2') || url.includes('player/v2')) {
            if (data && data.code === 0 && data.data && data.data.subtitle && data.data.subtitle.subtitles) {
                const subs = data.data.subtitle.subtitles;
                subs.forEach(sub => {
                    if (!sub.subtitle_url) return;
                    const exists = currentData.subtitles.some(s => s.url === sub.subtitle_url);
                    if (!exists) {
                        let subUrl = sub.subtitle_url;
                        if (subUrl.startsWith('//')) subUrl = 'https:' + subUrl;
                        currentData.subtitles.push({
                            lang: sub.lan_doc,
                            lang_code: sub.lan,
                            url: subUrl,
                            is_ai: sub.is_lock,
                            id: sub.id_str,
                            type: 'normal'
                        });
                        updated = true;
                    }
                });
            }
        }

        // Case 2: AI Subtitle or Content
        if (url.includes('aisubtitle.hdslb.com') || (data && data.body && Array.isArray(data.body) && data.body.length > 0 && data.body[0].content)) {
            let type = 'unknown';
            let lang = '未知';
            
            if (url.includes('aisubtitle')) {
                type = 'AI';
                lang = 'AI字幕 (自动捕获)';
            } else if (url.includes('.json')) {
                type = 'normal';
                if (data.lan_doc) lang = data.lan_doc;
                else lang = '已捕获字幕';
            }

            const existsIndex = currentData.subtitles.findIndex(s => s.url === url);
            if (existsIndex !== -1) {
                currentData.subtitles[existsIndex].contentCache = data;
                if (type === 'AI') {
                    currentData.subtitles[existsIndex].type = 'AI';
                    currentData.subtitles[existsIndex].lang = 'AI字幕 (自动捕获)';
                }
                updated = true;
            } else {
                currentData.subtitles.push({
                    lang: lang,
                    url: url,
                    type: type,
                    contentCache: data
                });
                updated = true;
            }
        }

        if (updated) {
            chrome.storage.local.set({ [key]: currentData }, () => {
                console.log(`[BiliSubGet] Saved ${currentData.subtitles.length} subtitles to storage for tab ${tabId}`);
                // Optional: Update badge via background (fire and forget)
                chrome.runtime.sendMessage({ type: 'UPDATE_BADGE', count: currentData.subtitles.length, tabId: tabId });
            });
        }
    });
}
