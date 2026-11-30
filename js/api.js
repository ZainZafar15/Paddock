/* ==========================================================
   PADDOCK — data layer (Jolpica F1 API, Ergast-compatible)
   Every getter resolves to data, or null when the request failed.
   Empty arrays mean "the request worked, there is nothing there".

   Jolpica rules this file respects:
   - Standings endpoints REQUIRE a season (no all-time standings).
   - Page size is capped at 100.
   - Career totals are therefore built from per-season standings
     (see "History index" below) and cached in the browser.
   Requires core.js.
   ========================================================== */

/* ----- schedule, standings, results (all season-based) ----- */
async function getRaceCalendar(season) {
    const d = await fetchF1Data(`${season}?limit=100`);
    return d ? (d.RaceTable?.Races || []) : null;
}
async function getDriverStandings(season, opts) {
    const d = await fetchF1Data(`${season}/driverstandings?limit=100`, opts);
    return d ? (d.StandingsTable?.StandingsLists?.[0]?.DriverStandings || []) : null;
}
async function getConstructorStandings(season, opts) {
    const d = await fetchF1Data(`${season}/constructorstandings?limit=100`, opts);
    return d ? (d.StandingsTable?.StandingsLists?.[0]?.ConstructorStandings || []) : null;
}
async function getLatestRaceResults(season) {
    const d = await fetchF1Data(`${season}/last/results?limit=100`);
    return d ? (d.RaceTable?.Races?.[0] || null) : null;
}
async function getRaceResults(season, round) {
    const d = await fetchF1Data(`${season}/${round}/results?limit=100`);
    return d ? (d.RaceTable?.Races?.[0] || { Results: [] }) : null;
}
async function getQualifying(season, round) {
    const d = await fetchF1Data(`${season}/${round}/qualifying?limit=100`);
    return d ? (d.RaceTable?.Races?.[0] || { QualifyingResults: [] }) : null;
}
async function getSprint(season, round) {
    const d = await fetchF1Data(`${season}/${round}/sprint?limit=100`);
    return d ? (d.RaceTable?.Races?.[0] || { SprintResults: [] }) : null;
}

/* ----- circuits ----- */
async function getCircuits() {
    const list = await fetchAllPages("circuits", d => d.CircuitTable?.Circuits || []);
    return list;
}
async function getCircuitInfo(id) {
    const d = await fetchF1Data(`circuits/${id}`);
    return d?.CircuitTable?.Circuits?.[0] || null;
}
async function getCircuitWinners(id) {
    const d = await fetchF1Data(`circuits/${id}/results/1?limit=100`);
    return d ? (d.RaceTable?.Races || []) : null;
}

async function getTotal(endpoint) {
    const d = await fetchF1Data(`${endpoint}?limit=1`);
    return d ? num(d.total) : null;
}
/** Season of the last race a driver / constructor entered (best effort, 2 requests). */
async function getLastSeasonOf(kind, id) {
    const base = `${kind}/${encodeURIComponent(id)}/results`;
    const total = await getTotal(base);
    if (!total) return null;
    const d = await fetchF1Data(`${base}?limit=1&offset=${total - 1}`);
    return num(d?.RaceTable?.Races?.[0]?.season) || null;
}

/* ----- season helpers ----- */
async function seasonComplete(season) {
    if (season < CURRENT_SEASON) return true;
    const races = await getRaceCalendar(season);
    if (!races || !races.length) return false;
    const last = races[races.length - 1];
    const end = parseDate(last.date, last.time || "23:59:59Z") || parseDate(last.date);
    return !!end && end < new Date();
}

/* ==========================================================
   History index
   Career totals (titles, wins, points, seasons) are summed from
   each season's standings. Built once in the browser (about 30 s
   for drivers, 25 s for teams), then kept in localStorage.
   Rows are stored compactly:
     drivers: [id, given, family, position, points, wins, teamId, teamName]
     teams:   [id, name, position, points, wins]
   ========================================================== */
const HIST = {
    drivers: {
        first: 1950, key: "hist:v1:drivers", get: getDriverStandings,
        pack: r => { const c = r.Constructors?.slice(-1)[0] || {}; return [r.Driver.driverId, r.Driver.givenName, r.Driver.familyName, r.position, r.points, r.wins, c.constructorId || "", c.name || ""]; },
        unpack: r => ({ id: r[0], name: `${r[1]} ${r[2]}`, pos: r[3], pts: num(r[4]), wins: num(r[5]), tid: r[6], tname: r[7] })
    },
    teams: {
        first: 1958, key: "hist:v1:teams", get: getConstructorStandings,
        pack: r => [r.Constructor.constructorId, r.Constructor.name, r.position, r.points, r.wins],
        unpack: r => ({ id: r[0], name: r[1], pos: r[2], pts: num(r[3]), wins: num(r[4]) })
    }
};
const histStored = kind => lsGet(HIST[kind].key, 14 * 864e5) || {};
function histReady(kind) {
    const store = histStored(kind);
    for (let y = HIST[kind].first; y < CURRENT_SEASON; y++) if (!store[y]) return false;
    return true;
}
async function histBuild(kind, onProgress) {
    const h = HIST[kind], store = histStored(kind);
    const todo = [];
    for (let y = h.first; y < CURRENT_SEASON; y++) if (!store[y]) todo.push(y);
    const total = CURRENT_SEASON - h.first;
    let done = 0;
    for (const y of todo) {
        const list = await h.get(y, { persist: false });
        if (list === null) { lsSet(h.key, store); return false; }
        store[y] = list.map(h.pack);
        done++;
        if (done % 5 === 0) lsSet(h.key, store);
        onProgress && onProgress((total - todo.length + done) / total);
    }
    lsSet(h.key, store);
    return true;
}
/** { year: [rows] } including the current season (always fresh, small). */
async function histAll(kind) {
    const h = HIST[kind], years = { ...histStored(kind) };
    const cur = await h.get(CURRENT_SEASON);
    if (cur && cur.length) years[CURRENT_SEASON] = cur.map(h.pack);
    return years;
}
/** Season-by-season record for one driver or team, with totals. */
async function histCareer(kind, id) {
    const h = HIST[kind], years = await histAll(kind), curDone = await seasonComplete(CURRENT_SEASON);
    const seasons = [];
    Object.keys(years).map(Number).sort((a, b) => a - b).forEach(y => {
        const row = years[y].find(r => r[0] === id);
        if (row) seasons.push({ season: y, ...h.unpack(row) });
    });
    const titles = seasons.filter(s => s.pos === "1" && (s.season < CURRENT_SEASON || curDone)).map(s => s.season);
    return { seasons, titles, wins: seasons.reduce((t, s) => t + s.wins, 0), points: seasons.reduce((t, s) => t + s.pts, 0) };
}
/** Champion of every completed season. */
async function histChampions(kind) {
    const h = HIST[kind], years = await histAll(kind), curDone = await seasonComplete(CURRENT_SEASON);
    const pos = kind === "drivers" ? 3 : 2;
    return Object.keys(years).map(Number).sort((a, b) => a - b)
        .filter(y => y < CURRENT_SEASON || curDone)
        .map(y => { const r = years[y].find(x => x[pos] === "1"); return r && { season: y, ...h.unpack(r) }; }).filter(Boolean);
}
/** All-time leaderboard: titles, wins, points, seasons per driver / team. */
async function histLeaders(kind) {
    const h = HIST[kind], years = await histAll(kind), curDone = await seasonComplete(CURRENT_SEASON);
    const m = {};
    Object.keys(years).map(Number).forEach(y => years[y].forEach(r => {
        const u = h.unpack(r), e = m[u.id] = m[u.id] || { id: u.id, name: u.name, titles: 0, wins: 0, points: 0, seasons: 0 };
        e.wins += u.wins; e.points += u.pts; e.seasons++;
        e.name = u.name;
        if (u.pos === "1" && (y < CURRENT_SEASON || curDone)) e.titles++;
    }));
    return Object.values(m);
}

/**
 * Shows a one-click "load history" panel until the index exists, then calls render().
 * kinds: ["drivers"], ["teams"] or both.
 */
function withHistory(box, kinds, render, { title = "Load career history", text = "" } = {}) {
    if (kinds.every(histReady)) { render(); return; }
    const secs = kinds.length * 28;
    box.innerHTML = `<div class="state" style="text-align:left"><h3>${esc(title)}</h3>
        <p>${esc(text || "This data source has no all-time standings, so Paddock adds up every season's standings in your browser.")} It takes about ${secs} seconds the first time and is saved on this device for two weeks.</p>
        <button class="btn primary" data-load>Load history</button></div>`;
    $("[data-load]", box).addEventListener("click", async () => {
        box.innerHTML = `<div class="state" style="text-align:left"><h3 data-step>Loading…</h3><div class="progress"><s data-bar></s></div><p>Keep this tab open.</p></div>`;
        for (let i = 0; i < kinds.length; i++) {
            $("[data-step]", box).textContent = `Loading ${kinds[i] === "drivers" ? "driver" : "team"} standings, season by season…`;
            const ok = await histBuild(kinds[i], f => { $("[data-bar]", box).style.width = ((i + f) / kinds.length * 100) + "%"; });
            if (!ok) { box.innerHTML = errorState("The data source stopped responding part-way. Progress is saved, so retrying continues where it stopped."); onRetry(box, () => withHistory(box, kinds, render, { title, text })); return; }
        }
        render();
    });
}
