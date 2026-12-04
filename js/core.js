/* ==========================================================
   PADDOCK — core: config, cache, helpers, shared chrome, search
   Loaded on every page before api.js and the page script.
   ========================================================== */

const CURRENT_SEASON = new Date().getFullYear();
const FIRST_SEASON = 1950;
const API_BASE_URL = "https://api.jolpi.ca/ergast/f1";

/* ---------- tiny DOM helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const qs = name => new URLSearchParams(location.search).get(name);

function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function setQuery(params) {
    const url = new URL(location.href);
    Object.entries(params).forEach(([k, v]) => (v == null || v === "") ? url.searchParams.delete(k) : url.searchParams.set(k, v));
    history.replaceState(null, "", url);
}

/* ---------- formatting ---------- */
function parseDate(d, t) {
    if (!d) return null;
    const date = new Date(t ? `${d}T${t}` : `${d}T00:00:00`);
    return isNaN(date) ? null : date;
}
function fmtDate(d, opts = { day: "numeric", month: "short", year: "numeric" }) {
    const date = parseDate(d);
    return date ? date.toLocaleDateString("en-GB", opts) : "—";
}
function fmtDateTime(d, t) {
    const date = parseDate(d, t);
    if (!date) return "—";
    return date.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
const fullName = d => d ? `${d.givenName} ${d.familyName}` : "—";
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const fmtNum = v => num(v).toLocaleString("en-GB", { maximumFractionDigits: 1 });
const posClass = p => (p >= 1 && p <= 3) ? `p${p}` : "";

/* ---------- team colours ---------- */
const TEAM_COLORS = [
    [/red.?bull/i, "#3671c6"], [/ferrari/i, "#e8002d"], [/mercedes/i, "#27f4d2"], [/mclaren/i, "#ff8000"],
    [/aston/i, "#229971"], [/alpine|renault/i, "#ff87bc"], [/williams/i, "#64c4ff"], [/haas/i, "#b6babd"],
    [/audi|sauber|kick/i, "#52e252"], [/cadillac/i, "#d6b56d"], [/racing.?bulls|alphatauri|toro|\brb\b/i, "#6692ff"],
    [/lotus/i, "#ffd700"], [/brabham/i, "#2e8b57"], [/tyrrell/i, "#1d4ed8"], [/benetton/i, "#7ad0ff"],
    [/jordan/i, "#f2d300"], [/brawn/i, "#d6e600"], [/force.?india|racing.?point/i, "#f596c8"]
];
function teamColor(nameOrId) {
    const s = String(nameOrId || "");
    for (const [re, c] of TEAM_COLORS) if (re.test(s)) return c;
    let h = 0;
    for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return `hsl(${h} 55% 58%)`;
}

/* ---------- cache + throttled fetch (Jolpica allows ~4 req/s burst) ---------- */
const LS_PREFIX = "paddock:v2:";
const mem = new Map();
let chain = Promise.resolve();
let lastCall = 0;

function lsGet(key, ttl) {
    try {
        const raw = JSON.parse(localStorage.getItem(LS_PREFIX + key));
        if (raw && Date.now() - raw.t < ttl) return raw.d;
    } catch (e) { /* storage unavailable */ }
    return null;
}
function lsSet(key, data) {
    try { localStorage.setItem(LS_PREFIX + key, JSON.stringify({ t: Date.now(), d: data })); }
    catch (e) {
        try { Object.keys(localStorage).filter(k => k.startsWith(LS_PREFIX)).forEach(k => localStorage.removeItem(k)); } catch (_) { /* ignore */ }
    }
}
function queue(task) {
    const run = chain.then(async () => {
        const wait = Math.max(0, lastCall + 340 - Date.now());
        if (wait) await sleep(wait);
        lastCall = Date.now();
        return task();
    });
    chain = run.catch(() => { });
    return run;
}

/** Returns MRData (or null on failure). endpoint e.g. "2024/driverstandings" or "drivers?limit=100". */
function fetchF1Data(endpoint, { ttl, persist = true } = {}) {
    const isLive = new RegExp(`^(${CURRENT_SEASON}|current|last)(/|\\?|$)`).test(endpoint);
    const life = ttl ?? (isLive ? 20 * 60e3 : 14 * 864e5);
    if (mem.has(endpoint)) return mem.get(endpoint);

    const promise = (async () => {
        const cached = persist ? lsGet(endpoint, life) : null;
        if (cached) return cached;

        const [path, query] = endpoint.split("?");
        const url = `${API_BASE_URL}/${path}.json${query ? "?" + query : ""}`;

        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                const res = await queue(() => fetch(url));
                if (res.status === 429) { await sleep(1200 * attempt); continue; }
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const json = await res.json();
                if (persist) lsSet(endpoint, json.MRData);
                return json.MRData;
            } catch (err) {
                if (attempt === 3) { console.error("F1 API request failed:", endpoint, err); return null; }
                await sleep(500 * attempt);
            }
        }
        return null;
    })();

    mem.set(endpoint, promise);
    promise.then(v => { if (!v) mem.delete(endpoint); });
    return promise;
}

/** Fetch every page of a list endpoint (limit 100 per page). */
async function fetchAllPages(endpoint, pick, onProgress) {
    const first = await fetchF1Data(`${endpoint}?limit=100&offset=0`, { persist: false });
    if (!first) return null;
    const total = num(first.total);
    let items = [...pick(first)];
    for (let offset = 100; offset < total; offset += 100) {
        const page = await fetchF1Data(`${endpoint}?limit=100&offset=${offset}`, { persist: false });
        if (!page) return null;
        items = items.concat(pick(page));
        onProgress && onProgress(Math.min(1, offset / total));
    }
    return items;
}

/* ---------- Wikipedia summaries (photos + bios; optional) ---------- */
async function wikiSummary(url) {
    if (!url) return null;
    const title = url.split("/wiki/")[1];
    if (!title) return null;
    const key = `wiki:${title}`;
    const cached = lsGet(key, 30 * 864e5);
    if (cached) return cached;
    try {
        const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`);
        if (!res.ok) return null;
        const j = await res.json();
        const data = { extract: j.extract || "", image: j.thumbnail?.source || "", page: j.content_urls?.desktop?.page || url };
        lsSet(key, data);
        return data;
    } catch (e) { return null; }
}

/* ---------- shared UI renderers ---------- */
const skeleton = (n = 5, cls = "skel-row") => Array.from({ length: n }, () => `<div class="skel ${cls}"></div>`).join("");

function errorState(message, retryLabel = "Try again") {
    return `<div class="state" role="alert"><h3>Couldn't load this data</h3><p>${esc(message)}</p><button class="btn ghost sm" data-retry>${esc(retryLabel)}</button></div>`;
}
function emptyState(title, text = "") {
    return `<div class="state"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}</div>`;
}
/** Attach retry handler to any [data-retry] button inside container. */
function onRetry(container, fn) {
    container.querySelectorAll("[data-retry]").forEach(b => b.addEventListener("click", fn));
}
function setStatus(el, kind, text) {
    if (!el) return;
    el.className = `status-line ${kind === "ok" ? "" : kind}`;
    el.textContent = text;
}

function fillSeasonSelect(select, { from = CURRENT_SEASON, to = FIRST_SEASON, selected, seasons } = {}) {
    const list = seasons || Array.from({ length: from - to + 1 }, (_, i) => from - i);
    select.innerHTML = list.map(y => `<option value="${y}">${y}</option>`).join("");
    if (selected != null) select.value = String(selected);
}

function animateBars(root = document) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
        root.querySelectorAll("[data-w]").forEach(el => { el.style.width = el.dataset.w + "%"; });
    }));
}

/* Timing-tower rows (used on dashboard, drivers, teams) */
function driverRows(list, { limit, season } = {}) {
    const rows = limit ? list.slice(0, limit) : list;
    const max = Math.max(1, ...rows.map(r => num(r.points)));
    return rows.map((r, i) => {
        const team = r.Constructors?.[0];
        const color = teamColor(team?.constructorId || team?.name);
        const pos = num(r.position) || i + 1;
        const href = `driver.html?id=${encodeURIComponent(r.Driver.driverId)}&season=${season || CURRENT_SEASON}`;
        return `<a class="tw-row" style="--c:${color}" href="${href}">
            <span class="pos ${posClass(pos)}">${pos}</span>
            <span class="who"><b>${esc(fullName(r.Driver))}</b><i>${esc(team?.name || "—")} · ${num(r.wins)} ${num(r.wins) === 1 ? "win" : "wins"}</i></span>
            <span class="bar"><s data-w="${(num(r.points) / max * 100).toFixed(1)}"></s></span>
            <span class="pts"><b>${fmtNum(r.points)}</b><small>pts</small></span></a>`;
    }).join("");
}
function teamRows(list, { limit, season } = {}) {
    const rows = limit ? list.slice(0, limit) : list;
    const max = Math.max(1, ...rows.map(r => num(r.points)));
    return rows.map((r, i) => {
        const c = r.Constructor;
        const pos = num(r.position) || i + 1;
        const href = `team.html?id=${encodeURIComponent(c.constructorId)}&season=${season || CURRENT_SEASON}`;
        return `<a class="tw-row" style="--c:${teamColor(c.constructorId || c.name)}" href="${href}">
            <span class="pos ${posClass(pos)}">${pos}</span>
            <span class="who"><b>${esc(c.name)}</b><i>${esc(c.nationality || "")} · ${num(r.wins)} ${num(r.wins) === 1 ? "win" : "wins"}</i></span>
            <span class="bar"><s data-w="${(num(r.points) / max * 100).toFixed(1)}"></s></span>
            <span class="pts"><b>${fmtNum(r.points)}</b><small>pts</small></span></a>`;
    }).join("");
}

function raceStatus(race) {
    const start = parseDate(race.date, race.time || "00:00:00Z") || parseDate(race.date);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const day = parseDate(race.date);
    if (day && day.getTime() === today.getTime()) return "live";
    return start && start < new Date() ? "done" : "upcoming";
}
function racePill(status, isNext) {
    if (status === "live") return `<span class="pill live">Race day</span>`;
    if (status === "done") return `<span class="pill done">Completed</span>`;
    return `<span class="pill ${isNext ? "gold" : ""}">${isNext ? "Next race" : "Upcoming"}</span>`;
}
function raceCard(race, { next = false } = {}) {
    const s = raceStatus(race);
    return `<a class="card race-card ${next ? "next" : ""} ${s === "done" ? "past" : ""}" href="race.html?season=${race.season}&round=${race.round}">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span class="muted" style="font-size:13.5px">Round ${race.round}</span>${racePill(s, next)}</div>
        <h3>${esc(race.raceName)}</h3><p>${esc(race.Circuit.circuitName)}</p>
        <div class="foot-row"><span>${esc(race.Circuit.Location.country)}</span><strong>${fmtDate(race.date, { day: "numeric", month: "short" })}</strong></div></a>`;
}

/* ---------- Site chrome: header, footer, search ---------- */
const NAV = [
    ["index.html", "Dashboard", "home"], ["drivers.html", "Drivers", "drivers"], ["constructors.html", "Teams", "teams"],
    ["calendar.html", "Calendar", "calendar"], ["results.html", "Results", "results"], ["circuits.html", "Circuits", "circuits"],
    ["stats.html", "Stats", "stats"], ["compare.html", "Compare", "compare"]
];

function buildChrome() {
    const page = document.body.dataset.page || "";
    const header = document.createElement("header");
    header.className = "navbar";
    header.innerHTML = `
        <div class="wrap">
            <a class="logo" href="index.html" aria-label="Paddock home">PADDOCK<span>.</span></a>
            <nav class="nav-links" id="site-nav" aria-label="Main">
                ${NAV.map(([href, label, key]) => `<a href="${href}" ${key === page ? 'class="active" aria-current="page"' : ""}>${label}</a>`).join("")}
            </nav>
            <div class="nav-tools">
                <button class="search-btn" id="open-search" aria-label="Search drivers, teams and circuits">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
                    <span>Search</span><kbd>/</kbd>
                </button>
                <button class="theme-btn" id="theme-toggle" type="button" aria-label="Switch to light theme" title="Switch theme">
                    <span id="theme-icon" aria-hidden="true">☀</span>
                </button>
                <button class="install-btn" id="install-btn" type="button" hidden>
                    <span aria-hidden="true">↓</span> Install App
                </button>
                <button class="menu-btn" id="menu-btn" aria-label="Menu" aria-expanded="false" aria-controls="site-nav"><span></span></button>
            </div>
        </div>`;
    const skip = Object.assign(document.createElement("a"), { className: "skip", href: "#main", textContent: "Skip to content" });
    document.body.prepend(header);
    document.body.prepend(skip);
    const main = $("main"); if (main) main.id = "main";

    const footer = document.createElement("footer");
    footer.innerHTML = `
    <div class="wrap">
        <div class="foot">
            <div><a class="logo" href="index.html">PADDOCK<span>.</span></a>
                <p style="margin-top:12px;max-width:44ch">Formula 1 standings, results and history in one fast, free place. No accounts, no ads.</p></div>
            <div><h4>Explore</h4><ul>${NAV.slice(0, 4).map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></div>
            <div><h4>More</h4><ul>${NAV.slice(4).map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul></div>
        </div>
        <div class="foot-bottom">
            <p>© ${new Date().getFullYear()} Paddock. Built by <a href="https://github.com/ZainZafar15" target="_blank" rel="noopener">Zain Zafar</a></p>
            <div class="socials">
                <a href="https://github.com/ZainZafar15" target="_blank" rel="noopener" aria-label="GitHub"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg></a>
                <a href="https://www.linkedin.com/in/s-m-zain-zafar-991289313/" target="_blank" rel="noopener" aria-label="LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg></a>
            </div>
        </div>
        <p class="foot-legal">Data from the <a href="https://github.com/jolpica/jolpica-f1" target="_blank" rel="noopener" style="text-decoration:underline">Jolpica F1 API</a>; photos and summaries from Wikipedia. Paddock is an unofficial fan project and is not associated with Formula 1, the FIA or any team. F1, Formula 1 and related marks belong to their respective owners.</p>
    </div>`;
    document.body.appendChild(footer);

    const nav = $("#site-nav"), btn = $("#menu-btn");
    const closeMenu = () => { nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); document.body.style.overflow = ""; };
    btn.addEventListener("click", () => {
        const open = nav.classList.toggle("open");
        btn.setAttribute("aria-expanded", String(open));
        document.body.style.overflow = open ? "hidden" : "";
    });
    window.addEventListener("resize", () => { if (innerWidth > 960) closeMenu(); });
    nav.addEventListener("click", e => { if (e.target.closest("a")) closeMenu(); });

    initTheme();
    initSearch();
    initPWAInstall();
}

function initTheme() {
    const toggle = document.querySelector("#theme-toggle");
    const icon = document.querySelector("#theme-icon");

    if (!toggle || !icon) return;

    const savedTheme = localStorage.getItem("paddock-theme");
    const theme = savedTheme === "light" ? "light" : "dark";

    document.documentElement.dataset.theme = theme;
    updateThemeButton();

    toggle.addEventListener("click", () => {
        const currentTheme = document.documentElement.dataset.theme;
        const newTheme = currentTheme === "dark" ? "light" : "dark";

        document.documentElement.dataset.theme = newTheme;
        localStorage.setItem("paddock-theme", newTheme);

        updateThemeButton();
    });

    function updateThemeButton() {
        const isDark = document.documentElement.dataset.theme === "dark";

        icon.textContent = isDark ? "☀" : "☾";
        toggle.setAttribute(
            "aria-label",
            isDark ? "Switch to light theme" : "Switch to dark theme"
        );
        toggle.setAttribute(
            "title",
            isDark ? "Switch to light theme" : "Switch to dark theme"
        );
    }
}

/* search index: drivers, constructors and circuits, cached for 30 days */
let searchIndex = null;
async function loadSearchIndex() {
    if (searchIndex) return searchIndex;
    const cached = lsGet("search-index:v2", 30 * 864e5);
    if (cached) { searchIndex = cached; return searchIndex; }
    // page size is capped at 100 by the API, so walk the pages
    const [d, c, k] = [
        await fetchAllPages("drivers", x => x.DriverTable?.Drivers || []),
        await fetchAllPages("constructors", x => x.ConstructorTable?.Constructors || []),
        await fetchAllPages("circuits", x => x.CircuitTable?.Circuits || [])
    ];
    const index = [
        ...(d || []).map(x => ({ type: "Driver", name: fullName(x), sub: x.nationality, id: x.driverId, href: `driver.html?id=${encodeURIComponent(x.driverId)}` })),
        ...(c || []).map(x => ({ type: "Team", name: x.name, sub: x.nationality, id: x.constructorId, href: `team.html?id=${encodeURIComponent(x.constructorId)}` })),
        ...(k || []).map(x => ({ type: "Circuit", name: x.circuitName, sub: x.Location?.country, id: x.circuitId, href: `circuit.html?id=${encodeURIComponent(x.circuitId)}` }))
    ];
    index.forEach(i => { i.key = (i.name + " " + (i.sub || "")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); });
    searchIndex = index;
    if (d && c && k) lsSet("search-index:v2", index);   // only cache a complete index
    return searchIndex;
}
const normalise = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
function searchItems(index, q, types) {
    const words = normalise(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return index.filter(i => (!types || types.includes(i.type)) && words.every(w => i.key.includes(w)))
        .sort((a, b) => (normalise(a.name).startsWith(words[0]) ? 0 : 1) - (normalise(b.name).startsWith(words[0]) ? 0 : 1) || a.name.localeCompare(b.name))
        .slice(0, 12);
}

function initSearch() {
    const overlay = document.createElement("div");
    overlay.className = "search";
    overlay.innerHTML = `<div class="search-box" role="dialog" aria-modal="true" aria-label="Search">
        <input type="search" id="search-input" placeholder="Search drivers, teams or circuits" autocomplete="off" aria-label="Search">
        <ul class="search-list" id="search-list" role="listbox"></ul></div>`;
    document.body.appendChild(overlay);
    const input = $("#search-input"), list = $("#search-list");
    let results = [], active = 0, lastFocus = null;

    const hint = t => { list.innerHTML = `<li class="search-hint">${t}</li>`; };
    const paint = () => {
        list.innerHTML = results.map((r, i) => `<li role="option"><a href="${r.href}" aria-selected="${i === active}"><span>${esc(r.name)}<span class="sub">${esc(r.sub || "")}</span></span><small>${r.type}</small></a></li>`).join("");
        const a = list.querySelector('[aria-selected="true"]'); a && a.scrollIntoView({ block: "nearest" });
    };
    const open = async () => {
        lastFocus = document.activeElement;
        overlay.classList.add("open"); document.body.style.overflow = "hidden";
        input.value = ""; hint("Loading search index…"); input.focus();
        const idx = await loadSearchIndex();
        hint(idx.length ? "Type a name — try “Hamilton”, “Ferrari” or “Monza”." : "Search is unavailable right now (couldn't reach the data source).");
    };
    const close = () => { overlay.classList.remove("open"); document.body.style.overflow = ""; lastFocus && lastFocus.focus && lastFocus.focus(); };

    $("#open-search").addEventListener("click", open);
    overlay.addEventListener("mousedown", e => { if (e.target === overlay) close(); });
    input.addEventListener("input", async () => {
        const idx = await loadSearchIndex();
        results = searchItems(idx, input.value); active = 0;
        results.length ? paint() : hint(input.value.trim() ? "No matches. Check the spelling or try a surname." : "Type a name to search.");
    });
    input.addEventListener("keydown", e => {
        if (e.key === "ArrowDown") { e.preventDefault(); active = Math.min(results.length - 1, active + 1); paint(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); active = Math.max(0, active - 1); paint(); }
        else if (e.key === "Enter" && results[active]) location.href = results[active].href;
    });
    document.addEventListener("keydown", e => {
        const typing = /input|textarea|select/i.test(document.activeElement?.tagName || "");
        if (e.key === "/" && !typing && !overlay.classList.contains("open")) { e.preventDefault(); open(); }
        else if (e.key === "Escape" && overlay.classList.contains("open")) close();
    });
}

/** Reusable type-ahead picker (compare page). */
function createPicker(root, { types, placeholder, onPick }) {
    root.classList.add("picker");
    root.innerHTML = `<input class="field" type="text" placeholder="${esc(placeholder)}" autocomplete="off" aria-label="${esc(placeholder)}"><div class="menu"></div>`;
    const input = $("input", root), menu = $(".menu", root);
    let items = [], hl = 0;
    const paint = () => { menu.innerHTML = items.map((r, i) => `<button type="button" class="${i === hl ? "hl" : ""}" data-i="${i}">${esc(r.name)} <span class="muted">· ${esc(r.sub || "")}</span></button>`).join(""); menu.classList.toggle("open", items.length > 0); };
    const pick = i => { const it = items[i]; if (!it) return; input.value = it.name; menu.classList.remove("open"); onPick(it); };
    input.addEventListener("input", async () => { const idx = await loadSearchIndex(); items = searchItems(idx, input.value, types); hl = 0; paint(); });
    input.addEventListener("keydown", e => {
        if (e.key === "ArrowDown") { e.preventDefault(); hl = Math.min(items.length - 1, hl + 1); paint(); }
        else if (e.key === "ArrowUp") { e.preventDefault(); hl = Math.max(0, hl - 1); paint(); }
        else if (e.key === "Enter") { e.preventDefault(); pick(hl); }
        else if (e.key === "Escape") menu.classList.remove("open");
    });
    menu.addEventListener("mousedown", e => { const b = e.target.closest("button"); if (b) pick(Number(b.dataset.i)); });
    document.addEventListener("click", e => { if (!root.contains(e.target)) menu.classList.remove("open"); });
    return { set(name) { input.value = name; } };
}

/* ---------- PWA installation ---------- */
let deferredInstallPrompt = null;


function initPWAInstall() {
    const installBtn = document.querySelector("#install-btn");

    if (!installBtn) return;

    // Detect iPhone and iPad
    const isIOS =
        /iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    // Check whether Paddock is already installed
    const isInstalled =
        window.navigator.standalone === true ||
        window.matchMedia("(display-mode: standalone)").matches;

    if (isInstalled) return;

    // iPhone/iPad installation instructions
    if (isIOS) {
        installBtn.innerHTML = '<span aria-hidden="true">↓</span> Add to Home Screen';
        installBtn.hidden = false;

        installBtn.addEventListener("click", () => {
            alert(
                "To install Paddock on your iPhone:\n\n" +
                "1. Tap the Share button in Safari.\n" +
                "2. Select 'Add to Home Screen'.\n" +
                "3. Tap 'Add' to confirm.\n\n" +
                "Paddock will then appear on your Home Screen!"
            );
        });

        return;
    }

    // Android and desktop installation
    window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();
        deferredInstallPrompt = event;

        installBtn.hidden = false;
    });

    installBtn.addEventListener("click", async () => {
        if (!deferredInstallPrompt) return;

        deferredInstallPrompt.prompt();

        await deferredInstallPrompt.userChoice;

        deferredInstallPrompt = null;
        installBtn.hidden = true;
    });

    window.addEventListener("appinstalled", () => {
        deferredInstallPrompt = null;
        installBtn.hidden = true;
    });
}


function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.register("/service-worker.js")
        .then(registration => {
            console.log("Paddock Service Worker registered:", registration.scope);
        })
        .catch(error => {
            console.error("Paddock Service Worker registration failed:", error);
        });
}

document.addEventListener("DOMContentLoaded", () => {
    buildChrome();
    registerServiceWorker();
});
