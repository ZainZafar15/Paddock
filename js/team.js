/* PADDOCK — constructor profile (team.html?id=…&season=…)
   Uses only season-based data from the API plus the optional history index. */
const teamId = qs("id");
const tBox = $("#team-profile-container");
let team = null;
const tile = (k, v, s, cls) => `<div class="tile ${cls || ""}"><div class="k">${esc(k)}</div><div class="v ${String(v).length > 9 ? "sm" : ""}">${esc(v)}</div>${s ? `<div class="s">${esc(s)}</div>` : ""}</div>`;

function failTeam(title, text, retry) {
    $("#team-name").textContent = retry ? "Team unavailable" : "Team not found";
    $("#team-nat").textContent = "";
    tBox.innerHTML = retry ? errorState(text) : `<div class="state"><h3>${esc(title)}</h3><p>${esc(text)}</p><a class="btn primary" href="constructors.html">Browse teams</a></div>`;
    if (retry) onRetry(tBox, initTeam);
}

async function initTeam() {
    if (!teamId) return failTeam("No team selected", "Choose a team from the standings or use search.");
    tBox.innerHTML = skeleton(5, "skel-card");
    const data = await fetchF1Data(`constructors/${encodeURIComponent(teamId)}`);
    if (!data) return failTeam("", "The team details couldn't be loaded. Check your connection and try again.", true);
    team = data.ConstructorTable?.Constructors?.[0];
    if (!team) return failTeam("We couldn't find that team", "Check the link, or search for the team by name.");

    const color = teamColor(team.constructorId || team.name);
    document.title = `${team.name} | Paddock`;
    $("#team-name").textContent = team.name;
    $("#team-nat").textContent = `${team.nationality || "—"} constructor`;
    $("#team-hero").style.setProperty("--c", color);

    tBox.innerHTML = `
        <div class="sec-head"><h2>Season</h2><div class="toolbar"><label for="team-season">Season</label><select class="select" id="team-season"></select></div></div>
        <div id="team-season-block">${skeleton(2, "skel-card")}</div>
        <div class="sec-head" style="margin-top:56px"><h2>History</h2></div>
        <div id="team-career"></div>
        <p class="bio" id="team-bio" style="margin-top:28px"></p>`;

    const sel = $("#team-season");
    fillSeasonSelect(sel, { to: 1958 });
    sel.addEventListener("change", () => showTeamSeason(num(sel.value)));

    withHistory($("#team-career"), ["teams"], renderTeamCareer, { title: "Load team history", text: "Titles, wins and season-by-season results come from adding up every season's constructor standings." });

    wikiSummary(team.url).then(w => {
        if (w?.extract) $("#team-bio").innerHTML = `${esc(w.extract.length > 420 ? w.extract.slice(0, 420).replace(/\s+\S*$/, "") + "…" : w.extract)} <a href="${esc(w.page)}" target="_blank" rel="noopener" style="border-bottom:1px solid var(--line)">Read more on Wikipedia</a>`;
    });

    let season = num(qs("season"));
    if (!season) season = await getLastSeasonOf("constructors", teamId) || CURRENT_SEASON;
    sel.value = String(Math.min(Math.max(season, 1958), CURRENT_SEASON));
    showTeamSeason(num(sel.value));
}

async function showTeamSeason(season) {
    setQuery({ season });
    const box = $("#team-season-block");
    box.innerHTML = skeleton(2, "skel-card");
    const [teams, drivers] = await Promise.all([getConstructorStandings(season), getDriverStandings(season)]);
    if (teams === null) { box.innerHTML = errorState(`The ${season} standings couldn't be loaded.`); onRetry(box, () => showTeamSeason(season)); return; }
    const entry = teams.find(r => r.Constructor.constructorId === teamId);
    if (!entry) { box.innerHTML = `<div class="state" style="text-align:left"><h3>${esc(team.name)} isn't in the ${season} constructors' standings</h3><p>They didn't compete that year, or didn't score points. Pick another season.</p></div>`; return; }
    const color = teamColor(team.constructorId || team.name);
    const done = await seasonComplete(season), champ = entry.position === "1" && done;
    const lineup = (drivers || []).filter(r => (r.Constructors || []).some(c => c.constructorId === teamId));
    box.innerHTML = `<div class="grid cols-4">
        ${tile(champ ? "Constructors' champion" : "Championship position", `P${entry.position}`, done ? "Final standing" : "Latest standing", champ ? "accent" : "")}${tile("Points", fmtNum(entry.points))}${tile("Race wins", num(entry.wins))}${tile("Season", season)}</div>
        <div class="sec-head" style="margin:28px 0 14px"><h3 style="font-size:24px">${season} drivers</h3></div>
        ${lineup.length ? `<div class="tower">${lineup.map(r => `<a class="tw-row" style="--c:${color}" href="driver.html?id=${encodeURIComponent(r.Driver.driverId)}&season=${season}">
            <span class="pos">${esc(r.Driver.permanentNumber || "·")}</span><span class="who"><b>${esc(fullName(r.Driver))}</b><i>${esc(r.Driver.nationality || "")} · P${r.position} in the championship</i></span><span class="bar"></span>
            <span class="pts"><b>${fmtNum(r.points)}</b><small>pts</small></span></a>`).join("")}</div>` : emptyState("Driver line-up unavailable for this season")}`;
}

async function renderTeamCareer() {
    const box = $("#team-career");
    box.innerHTML = skeleton(2, "skel-card");
    const c = await histCareer("teams", teamId);
    if (!c.seasons.length) { box.innerHTML = emptyState("No championship seasons on record", "Constructors' standings began in 1958, and teams that never scored don't appear in them."); return; }
    const rows = [...c.seasons].reverse();
    box.innerHTML = `<div class="grid cols-4">
        ${tile("Constructors' titles", c.titles.length, c.titles.join(", "), c.titles.length ? "accent" : "")}${tile("Race wins", c.wins)}${tile("Points", fmtNum(c.points), "As scored at the time")}${tile("Championship seasons", c.seasons.length, `${c.seasons[0].season}–${c.seasons[c.seasons.length - 1].season}`)}</div>
        <div class="tbl-wrap" style="margin-top:28px"><table class="tbl"><thead><tr><th>Season</th><th class="c">Position</th><th class="r">Points</th><th class="r">Wins</th></tr></thead><tbody>
        ${rows.map(s => `<tr><td><a href="team.html?id=${encodeURIComponent(teamId)}&season=${s.season}">${s.season}</a></td><td class="c strong ${posClass(num(s.pos))}">${esc(s.pos)}</td><td class="r">${fmtNum(s.pts)}</td><td class="r">${s.wins}</td></tr>`).join("")}</tbody></table></div>`;
}

initTeam();
