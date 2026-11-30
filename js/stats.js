/* PADDOCK — statistics (stats.html)
   Everything here is built from season standings, which the data source supports for every year. */
const sBody = $("#stats-body"), sTabs = $$(".tabs button");

const leaderList = (items, fmt = fmtNum) => {
    const max = Math.max(1, ...items.map(i => i.v));
    return `<ol class="rank-list">${items.map(i => `<li><span>${i.href ? `<a href="${i.href}">${esc(i.name)}</a>` : esc(i.name)}${i.sub ? ` <span class="muted" style="font-size:13px">${esc(i.sub)}</span>` : ""}</span><b>${fmt(i.v)}</b><div class="bar"><s data-w="${(i.v / max * 100).toFixed(1)}"></s></div></li>`).join("")}</ol>`;
};
const block = (title, inner) => `<div><h3 style="font-size:26px;text-transform:uppercase;margin-bottom:10px">${esc(title)}</h3>${inner}</div>`;
const dHref = (id, y) => `driver.html?id=${encodeURIComponent(id)}${y ? "&season=" + y : ""}`;
const tHref = (id, y) => `team.html?id=${encodeURIComponent(id)}${y ? "&season=" + y : ""}`;

/* ---------- Champions ---------- */
async function showChampions() {
    withHistory(sBody, ["drivers", "teams"], async () => {
        sBody.innerHTML = skeleton(8);
        const [dc, tc] = await Promise.all([histChampions("drivers"), histChampions("teams")]);
        const tally = list => { const m = {}; list.forEach(c => { m[c.id] = m[c.id] || { ...c, years: [] }; m[c.id].years.push(c.season); }); return Object.values(m).sort((a, b) => b.years.length - a.years.length || a.years[0] - b.years[0]); };
        const dt = tally(dc), tt = tally(tc);
        sBody.innerHTML = `<div class="grid cols-2">
            ${block("Drivers' champions", leaderList(dt.slice(0, 10).map(c => ({ name: c.name, v: c.years.length, sub: c.years.slice(-3).join(", "), href: dHref(c.id) })), String))}
            ${block("Constructors' champions", leaderList(tt.slice(0, 10).map(c => ({ name: c.name, v: c.years.length, sub: c.years.slice(-3).join(", "), href: tHref(c.id) })), String))}</div>
            <div class="sec-head" style="margin-top:56px"><h2>Every champion</h2></div>
            <div class="grid cols-2"><div class="tbl-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Season</th><th>Driver</th><th>Team</th></tr></thead><tbody>
            ${[...dc].reverse().map(c => `<tr><td><a href="drivers.html?season=${c.season}">${c.season}</a></td><td class="strong"><a href="${dHref(c.id, c.season)}">${esc(c.name)}</a></td><td><span class="team" style="--c:${teamColor(c.tid || c.tname)}">${esc(c.tname || "—")}</span></td></tr>`).join("")}</tbody></table></div>
            <div class="tbl-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Season</th><th>Constructor</th><th class="r">Pts</th></tr></thead><tbody>
            ${[...tc].reverse().map(c => `<tr><td><a href="constructors.html?season=${c.season}">${c.season}</a></td><td class="strong"><a class="team" style="--c:${teamColor(c.id)}" href="${tHref(c.id, c.season)}">${esc(c.name)}</a></td><td class="r">${fmtNum(c.pts)}</td></tr>`).join("")}</tbody></table></div></div>`;
        animateBars(sBody);
    }, { title: "Load champions", text: "Champions come from each season's final standings." });
}

/* ---------- All-time records ---------- */
async function showRecords() {
    withHistory(sBody, ["drivers", "teams"], async () => {
        sBody.innerHTML = skeleton(8);
        const [dl, tl] = await Promise.all([histLeaders("drivers"), histLeaders("teams")]);
        const top = (list, key, href, n = 10) => list.filter(x => x[key]).sort((a, b) => b[key] - a[key] || b.points - a.points).slice(0, n).map(x => ({ name: x.name, v: x[key], href: href(x.id) }));
        const draw = k => {
            const L = k === "d" ? dl : tl, h = k === "d" ? dHref : tHref;
            $("#rec-grid").innerHTML = `<div class="grid cols-3">${block(k === "d" ? "Most titles" : "Most titles", leaderList(top(L, "titles", h), String))}${block("Most wins", leaderList(top(L, "wins", h)))}${block("Most points", leaderList(top(L, "points", h)))}</div>`;
            animateBars($("#rec-grid"));
        };
        sBody.innerHTML = `<div class="tabs" id="rec-tabs"><button aria-selected="true" data-k="d">Drivers</button><button aria-selected="false" data-k="t">Teams</button></div><div id="rec-grid"></div>
            <p class="muted" style="font-size:13px;margin-top:24px;max-width:75ch">Totals add up every season's championship standings. Wins and points are as recorded each season, so points from different eras (different scoring systems) aren't directly comparable. Podium and pole totals aren't available for the full history from this data source, so they aren't shown.</p>`;
        draw("d");
        $$("#rec-tabs button").forEach(b => b.addEventListener("click", () => { $$("#rec-tabs button").forEach(x => x.setAttribute("aria-selected", String(x === b))); draw(b.dataset.k === "d" ? "d" : "t"); }));
    }, { title: "Calculate records", text: "Records are added up from every season's standings." });
}

/* ---------- Season records ---------- */
function showSeason() {
    sBody.innerHTML = `<div class="toolbar" style="margin-bottom:24px"><label for="rec-season">Season</label><select class="select" id="rec-season"></select></div><div id="season-rec"></div>`;
    const sel = $("#rec-season");
    fillSeasonSelect(sel, { selected: num(qs("season")) || CURRENT_SEASON });
    sel.addEventListener("change", () => loadSeason(num(sel.value)));
    loadSeason(num(sel.value));
}
async function loadSeason(season) {
    setQuery({ tab: "seasons", season: season === CURRENT_SEASON ? null : season });
    const box = $("#season-rec"); box.innerHTML = skeleton(5);
    const [ds, cs, cal] = await Promise.all([getDriverStandings(season), season >= 1958 ? getConstructorStandings(season) : Promise.resolve([]), getRaceCalendar(season)]);
    if (ds === null) { box.innerHTML = errorState("Season records couldn't be loaded."); onRetry(box, () => loadSeason(season)); return; }
    if (!ds.length) { box.innerHTML = emptyState(`No standings for ${season}`, "The season may not have started yet."); return; }
    const done = await seasonComplete(season);
    const champ = ds[0], winners = ds.filter(r => num(r.wins) > 0).sort((a, b) => num(b.wins) - num(a.wins) || num(b.points) - num(a.points));
    const tc = cs?.[0], topWin = winners[0];
    const tiles = [
        [done ? "Drivers' champion" : "Championship leader", champ.Driver.familyName, `${fmtNum(champ.points)} points`],
        tc && [done ? "Constructors' champion" : "Constructors' leader", tc.Constructor.name, `${fmtNum(tc.points)} points`],
        ["Races", cal?.length ?? "—", `${winners.length} different ${winners.length === 1 ? "winner" : "winners"}`],
        topWin && ["Most wins", topWin.Driver.familyName, `${num(topWin.wins)} ${num(topWin.wins) === 1 ? "win" : "wins"}`]
    ].filter(Boolean);
    box.innerHTML = `<div class="grid cols-4">${tiles.map(([k, v, s]) => `<div class="tile"><div class="k">${esc(k)}</div><div class="v sm">${esc(v)}</div><div class="s">${esc(s)}</div></div>`).join("")}</div>
        <div class="grid cols-2" style="margin-top:36px">
        ${block("Race wins", winners.length ? leaderList(winners.map(r => ({ name: fullName(r.Driver), v: num(r.wins), href: dHref(r.Driver.driverId, season) }))) : emptyState("No wins recorded"))}
        ${block("Top 10 in the championship", leaderList(ds.slice(0, 10).map(r => ({ name: fullName(r.Driver), v: num(r.points), sub: r.Constructors?.slice(-1)[0]?.name || "", href: dHref(r.Driver.driverId, season) }))))}</div>`;
    animateBars(box);
}

function showTab(tab) {
    setQuery({ tab: tab === "champions" ? null : tab });
    sTabs.forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    ({ champions: showChampions, records: showRecords, seasons: showSeason })[tab]();
}
sTabs.forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
showTab(["champions", "records", "seasons"].includes(qs("tab")) ? qs("tab") : "champions");
