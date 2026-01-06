// This script runs in the main page context to intercept fetch/XHR
// It is injected by content.js

(function() {
    const XHR = XMLHttpRequest.prototype;
    const open = XHR.open;
    const send = XHR.send;
    const originalFetch = window.fetch;

    // Hook fetch
    window.fetch = async function(...args) {
        const response = await originalFetch.apply(this, args);
        
        const url = response.url;
        if (!url) return response;

        // Check for interesting URLs
        // We removed .json check to avoid false positives and focused on specific domains/paths
        if (url.includes('player/wbi/v2') || url.includes('player/v2') || url.includes('aisubtitle.hdslb.com')) {
             try {
                 const clone = response.clone();
                 clone.json().then(data => {
                     // Log for debugging
                     console.log('[BiliSubGet] Intercepted Fetch:', url);
                     window.postMessage({ 
                         type: 'BILI_SUB_INTERCEPT', 
                         payload: { url: url, data: data } 
                     }, '*');
                 }).catch(err => {
                     console.log('[BiliSubGet] Fetch clone error:', err);
                 });
             } catch (e) {
                 console.log('[BiliSubGet] Fetch processing error:', e);
             }
        }

        return response;
    };

    // Hook XHR (Just in case Bilibili falls back to XHR)
    XHR.open = function(method, url) {
        this._url = url;
        return open.apply(this, arguments);
    };

    XHR.send = function(postData) {
        this.addEventListener('load', function() {
            const url = this._url;
            if (url && (url.includes('player/wbi/v2') || url.includes('player/v2') || url.includes('aisubtitle.hdslb.com'))) {
                try {
                    console.log('[BiliSubGet] Intercepted XHR:', url);
                    const data = JSON.parse(this.responseText);
                    window.postMessage({ 
                        type: 'BILI_SUB_INTERCEPT', 
                        payload: { url: url, data: data } 
                    }, '*');
                } catch (e) {
                    console.log('[BiliSubGet] XHR parse error:', e);
                }
            }
        });
        return send.apply(this, arguments);
    };

    console.log('[BiliSubGet] Network interceptor injected.');

})();
