// Listen for SPA navigation (YouTube, Twitter, etc.)
chrome.webNavigation.onHistoryStateUpdated.addListener(({ tabId, frameId }) => {
	if (frameId === 0) {
		chrome.tabs.sendMessage(tabId, { action: "check_blocking" }).catch(() => {});
	}
});

chrome.runtime.onMessage.addListener((req, sender) => {
	if (req.action === "close_tab" && sender.tab) {
		chrome.tabs.remove(sender.tab.id);
	}
});