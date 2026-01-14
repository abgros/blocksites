let blockedSites = [];

// 1. Load rules immediately
chrome.storage.sync.get(["blockedSites"], ({ blockedSites: sites = [] }) => {
	blockedSites = sites;
	checkBlocking();
});

// 2. Listen for rule updates to keep cache fresh
chrome.storage.onChanged.addListener((changes, area) => {
	if (area === "sync" && changes.blockedSites) {
		blockedSites = changes.blockedSites.newValue || [];
		checkBlocking();
	}
});

// 3. Listen for SPA navigation events
chrome.runtime.onMessage.addListener((req) => {
	if (req.action === "check_blocking") checkBlocking();
});

function checkBlocking() {
	const { href, hostname } = window.location;

	const match = blockedSites.find(site => {
		if (site.type === "regex") {
			try { return new RegExp(site.value).test(href); } catch { return false; }
		}
		return hostname === site.value || hostname.endsWith(`.${site.value}`);
	});

	if (match) {
		window.stop();
		document.documentElement.innerHTML = "";
		chrome.runtime.sendMessage({ action: "close_tab" });
	}
}