document.addEventListener("DOMContentLoaded", () => {
	loadSites();
	checkFocusMode();

	document.getElementById("addForm").addEventListener("submit", ev => {
		ev.preventDefault();
		addSite();
	});

	document.getElementById("focusBtn").addEventListener("click", async () => {
		// 60 minutes = 3,600,000 ms
		await chrome.storage.sync.set({
			focusUntil: Date.now() + 3600000
		});
		checkFocusMode();
	});

	document.getElementById("list").addEventListener("click", ev => {
		const btn = ev.target.closest(".remove-btn");
		if (btn && !btn.classList.contains("disabled")) {
			removeSite(btn.dataset.val, btn.dataset.type);
		}
	});

	for (const selectType of document.querySelectorAll(`input[name="type"]`)) {
		selectType.addEventListener("change", ev => {
			document.getElementById("input").placeholder = ev.target.value === "domain" ?
				"example.com" :
				"^https://.*(shorts|reel).*";
		});
	}

	document.getElementById("errorMsg").addEventListener("click", ev => {
		if (ev.target.classList.contains("close-btn")) {
			if (errorTimeout) clearTimeout(errorTimeout);
			document.getElementById("errorMsg").classList.remove("show");
		}
	});

	setInterval(checkFocusMode, 1000);
});

let errorTimeout = null;

async function loadSites() {
	const { blockedSites = [] } = await chrome.storage.sync.get(["blockedSites"]);

	document.getElementById("emptyState").classList.toggle("hidden", blockedSites.length > 0);

	const items = blockedSites.map(site => {
		const li = document.createElement("li");

		const icon = document.createElement("img");
		icon.className = "site-icon";
		if (site.type === "domain") {
			icon.crossOrigin = "anonymous";
			icon.src = chrome.runtime.getURL(`_favicon/?pageUrl=${encodeURIComponent("https://" + site.value)}&size=32`);
			(async () => {
				const req = await fetch(`https://icons.duckduckgo.com/ip3/${site.value}.ico`, { mode: "cors" });
				if (req.ok)
					icon.src = URL.createObjectURL(await req.blob());
			})();
		} else if (site.type === "regex") {
			icon.src = `data:image/svg+xml;charset=utf-8,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"%3E%3Crect width="40" height="40" rx="8" fill="%23fff3e0"/%3E%3Ctext x="50%25" y="55%25" dominant-baseline="middle" text-anchor="middle" font-family="monospace" font-weight="900" font-size="24" fill="%23ef6c00"%3E.*%3C/text%3E%3C/svg%3E`;
		}

		const text = document.createElement("span");
		text.className = "rule-value";
		text.textContent = site.value;
		text.title = site.value;

		const tag = document.createElement("span");
		tag.className = `tag ${site.type}`;
		tag.textContent = site.type;

		const btn = document.createElement("div");
		btn.className = "remove-btn";
		btn.textContent = "✕";
		btn.dataset.val = site.value;
		btn.dataset.type = site.type;

		li.append(icon, text, tag, btn);
		return li;
	});

	document.getElementById("list").replaceChildren(...items);

	// re-check focus mode to update button states based on new list items
	checkFocusMode();
}

async function addSite() {
	const input = document.getElementById("input");
	const type = document.querySelector(`input[name="type"]:checked`).value;

	let value = input.value.trim();
	if (!value) return;

	if (type === "domain") {
		value = value.replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0].toLowerCase();
		const isValidDomain = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/.test(value);
		if (!isValidDomain) return showError("Invalid domain (try pasting in a URL)");
	} else {
		try {
			new RegExp(value);
		} catch (e) {
			// Extract just the error description, removing prefixes and the pattern itself
			const cleanMsg = e.message.split(':').pop().trim().toLowerCase();
			return showError(`Invalid regex: ${cleanMsg}`);
		}
	}

	const { blockedSites = [] } = await chrome.storage.sync.get(["blockedSites"]);

	if (blockedSites.some(site => site.value === value && site.type === type)) {
		return showError("Rule already exists");
	}

	await chrome.storage.sync.set({
		blockedSites: [...blockedSites, { value, type }]
	});

	input.value = "";
	loadSites();
}

async function removeSite(val, type) {
	const { focusUntil = 0, blockedSites = [] } = await chrome.storage.sync.get(["focusUntil", "blockedSites"]);

	if (focusUntil > Date.now()) return;

	const newSites = blockedSites.filter(s => !(s.value === val && s.type === type));
	await chrome.storage.sync.set({ blockedSites: newSites });
	loadSites();
}

async function checkFocusMode() {
	const { focusUntil = 0 } = await chrome.storage.sync.get(["focusUntil"]);
	const remaining = focusUntil - Date.now();
	const active = remaining > 0;

	document.getElementById("focusBtn").disabled = active;
	document.getElementById("focusBtn").textContent = active ? "Focus Active" : "Focus Mode";

	// Format MM:SS
	const minutes = Math.floor(remaining / 60000);
	const seconds = Math.floor((remaining % 60000) / 1000);
	document.getElementById("timer").textContent = `${minutes}:${seconds.toString().padStart(2, "0")}`;
	document.getElementById("timer").classList.toggle("hidden", !active);

	for (const btn of document.querySelectorAll(".remove-btn")) {
		btn.classList.toggle("disabled", active);
	}
}

function showError(msg) {
	const errorElem = document.getElementById("errorMsg");

	// Clear any existing timeout
	if (errorTimeout) clearTimeout(errorTimeout);

	// Set content and show
	errorElem.textContent = "";
	errorElem.append(msg);
	const closeBtn = document.createElement("span");
	closeBtn.className = "close-btn";
	closeBtn.textContent = "✕";
	errorElem.append(closeBtn);
	errorElem.classList.add("show");

	// Auto-hide after 3 seconds
	errorTimeout = setTimeout(() => errorElem.classList.remove("show"), 3000);
}