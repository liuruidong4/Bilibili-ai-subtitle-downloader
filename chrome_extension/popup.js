document.addEventListener('DOMContentLoaded', async () => {
    const listEl = document.getElementById('list');
    const emptyEl = document.getElementById('empty');

    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Request data from background
    try {
        // Try direct storage read first - it's more reliable since background might have just written it
        readFromStorage(tab.id);
        
        // Also trigger a refresh message just in case
        chrome.runtime.sendMessage({ type: 'GET_SUBTITLES', tabId: tab.id }, (response) => {
            if (!chrome.runtime.lastError && response && response.subtitles) {
                 renderSubtitles(response.subtitles);
            }
        });
    } catch (e) {
        readFromStorage(tab.id);
    }

    function readFromStorage(tabId) {
        // Try Tab ID first
        chrome.storage.local.get([String(tabId)], (result) => {
            let data = result[String(tabId)];
            
            if (data && data.subtitles && data.subtitles.length > 0) {
                renderSubtitles(data.subtitles);
            } else {
                // If failed, try URL fallback (Background might have been dead when saving)
                if (tab.url) {
                    const pageUrl = tab.url.split('?')[0];
                    console.log("Trying fallback URL key:", pageUrl);
                    chrome.storage.local.get([pageUrl], (res2) => {
                        const data2 = res2[pageUrl] || { subtitles: [] };
                        renderSubtitles(data2.subtitles);
                    });
                } else {
                    renderSubtitles([]);
                }
            }
        });
    }

    function renderSubtitles(subtitles) {
        if (!subtitles || subtitles.length === 0) {
            emptyEl.style.display = 'block';
            emptyEl.innerText = "未检测到字幕。\n请尝试刷新页面或播放视频。";
            listEl.innerHTML = ''; // clear list
            return;
        }

        emptyEl.style.display = 'none';
        listEl.innerHTML = ''; // clear list
        
        subtitles.forEach(sub => {
            const item = document.createElement('div');
            item.className = 'sub-item';
            
            // Determine display name
            let displayName = sub.lang || '未知语言';
            let displayType = sub.type === 'AI' ? 'AI生成' : '官方/上传';
            
            item.innerHTML = `
                <div class="sub-info">
                    <span class="sub-lang">${displayName}</span>
                    <span class="sub-type">${displayType}</span>
                </div>
                <div class="btn-group">
                    <button class="btn-txt">TXT</button>
                    <button class="btn-srt">SRT</button>
                </div>
            `;
            
            // Add click handlers
            const btnTxt = item.querySelector('.btn-txt');
            const btnSrt = item.querySelector('.btn-srt');
            
            // Debug log
            console.log("Binding click handlers for:", displayName);
            
            btnTxt.onclick = (e) => {
                console.log("TXT clicked for", sub);
                downloadSubtitle(sub, 'txt');
            };
            btnSrt.onclick = (e) => {
                console.log("SRT clicked for", sub);
                downloadSubtitle(sub, 'srt');
            };
            
            listEl.appendChild(item);
        });
    }
});

async function downloadSubtitle(sub, format) {
    console.log("Starting download process...");
    let data = sub.contentCache;
    
    // If no cache, fetch it
    if (!data) {
        console.log("No cache, fetching from URL:", sub.url);
        try {
            const resp = await fetch(sub.url);
            data = await resp.json();
        } catch (e) {
            console.error("Download fetch error:", e);
            alert('下载失败: ' + e.message);
            return;
        }
    } else {
        console.log("Using cached content");
    }
    
    if (!data.body) {
        console.error("Invalid data structure:", data);
        alert('字幕数据格式错误');
        return;
    }
    
    console.log("Formatting content...");
    const content = format === 'txt' ? formatTxt(data.body) : formatSrt(data.body);
    const filename = `bili_subtitle_${Date.now()}.${format}`;
    
    console.log("Triggering download API for:", filename);
    // Download logic
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    
    try {
        chrome.downloads.download({
            url: url,
            filename: filename,
            saveAs: true
        }, (downloadId) => {
            if (chrome.runtime.lastError) {
                console.error("Chrome download error:", chrome.runtime.lastError);
                // Fallback to classic link click if chrome.downloads fails
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            } else {
                console.log("Download started, ID:", downloadId);
            }
        });
    } catch (e) {
        console.error("Chrome download exception:", e);
        // Fallback
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
}

function formatTxt(body) {
    return body.map(line => line.content).join('\n');
}

function formatSrt(body) {
    return body.map((line, index) => {
        const start = formatTime(line.from);
        const end = formatTime(line.to);
        return `${index + 1}\n${start} --> ${end}\n${line.content}\n`;
    }).join('\n');
}

function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const millis = Math.floor((seconds % 1) * 1000);
    
    return `${pad(hours)}:${pad(minutes)}:${pad(secs)},${pad(millis, 3)}`;
}

function pad(num, size = 2) {
    let s = num + "";
    while (s.length < size) s = "0" + s;
    return s;
}
