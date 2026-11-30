/* PADDOCK — driver profile (driver.html?id=…&season=…)
   Uses only season-based data from the API plus the optional history index. */
const driverId = qs("id");
const pBox = $("#driver-profile-container");
let drv = null;

const tile = (k, v, s, cls) => `<div class="tile ${cls || ""}"><div class="k">${esc(k)}</div><div class="v ${String(v).length > 9 ? "sm" : ""}">${esc(v)}</div>${s ? `<div class="s">${esc(s)}</div>` : ""}</div>`;
function age(dob) {
    const d = parseDate(dob); if (!d) return "";
    const n = new Date(); let a = n.getFullYear() - d.getFullYear();
    if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--;
    return `${a} years old`;
}
function fail(title, text, retry) {
    $("#driver-name").textContent = retry ? "Driver unavailable" : "Driver not found";
    $("#driver-team").textContent = "";
    pBox.innerHTML = retry ? errorState(text) : `<div class="state"><h3>${esc(title)}</h3><p>${esc(text)}</p><a class="btn primary" href="drivers.html">Browse drivers</a></div>`;
    if (retry) onRetry(pBox, init);
}

async function init() {
    if (!driverId) return fail("No driver selected", "Choose a driver from the standings or use search.");
    pBox.innerHTML = skeleton(5, "skel-card");
    const data = await fetchF1Data(`drivers/${encodeURIComponent(driverId)}`);
    if (!data) return fail("", "The driver details couldn't be loaded. Check your connection and try again.", true);
    drv = data.DriverTable?.Drivers?.[0];
    if (!drv) return fail("We couldn't find that driver", "Check the link, or search for the driver by name.");

    document.title = `${fullName(drv)} | Paddock`;
    $("#driver-name").innerHTML = `<small>${esc(drv.givenName)}</small>${esc(drv.familyName)}`;
    if (drv.permanentNumber) $("#driver-kicker").textContent = `Formula 1 driver · #${drv.permanentNumber}`;
    $("#driver-initials").textContent = (drv.givenName[0] || "") + (drv.familyName[0] || "");

    pBox.innerHTML = `
        <div class="sec-head"><h2>Season</h2><div class="toolbar"><label for="driver-season">Season</label><select class="select" id="driver-season"></select></div></div>
        <div id="season-block">${skeleton(2, "skel-card")}</div>

        <div class="sec-head" style="margin-top:56px"><h2>Career</h2></div>
        <div id="career"></div>

        <div class="sec-head" style="margin-top:56px"><h2>Profile</h2></div>
        <div class="grid cols-4">${tile("Nationality", drv.nationality || "—")}${tile("Date of birth", fmtDate(drv.dateOfBirth), age(drv.dateOfBirth))}${tile("Permanent number", drv.permanentNumber || "N/A")}${tile("Driver code", drv.code || "—")}</div>
        <p class="bio" id="bio" style="margin-top:22px"></p>`;

    const sel = $("#driver-season");
    fillSeasonSelect(sel);
    sel.addEventListener("change", () => showSeason(num(sel.value)));

    withHistory($("#career"), ["drivers"], renderCareer, { title: "Load career history", text: "Titles, wins and season-by-season results come from adding up every season's standings." });

    wikiSummary(drv.url).then(w => {
        if (!w) return;
        if (w.image) $("#driver-avatar").innerHTML = `<img src="${esc(w.image)}" alt="${esc(fullName(drv))}" loading="lazy" referrerpolicy="no-referrer">`;
        if (w.extract) $("#bio").innerHTML = `${esc(w.extract.length > 420 ? w.extract.slice(0, 420).replace(/\s+\S*$/, "") + "…" : w.extract)} <a href="${esc(w.page)}" target="_blank" rel="noopener">Read more on Wikipedia</a>`;
    });

    // pick a starting season: the link's season, otherwise the driver's last season, otherwise the current one
    let season = num(qs("season"));
    if (!season) season = await getLastSeasonOf("drivers", driverId) || CURRENT_SEASON;
    sel.value = String(Math.min(Math.max(season, FIRST_SEASON), CURRENT_SEASON));
    showSeason(num(sel.value));
}

async function showSeason(season) {
    setQuery({ season });
    const box = $("#season-block");
    box.innerHTML = skeleton(2, "skel-card");
    const list = await getDriverStandings(season);
    if (list === null) { box.innerHTML = errorState(`The ${season} standings couldn't be loaded.`); onRetry(box, () => showSeason(season)); return; }
    const entry = list.find(r => r.Driver.driverId === driverId);
    if (!entry) {
        $("#driver-team").innerHTML = "";
        $("#driver-hero").style.setProperty("--c", "var(--red)");
        box.innerHTML = `<div class="state" style="text-align:left"><h3>${esc(fullName(drv))} isn't in the ${season} standings</h3><p>They either didn't race that year or didn't score points. Pick another season, or see the career section below.</p></div>`;
        return;
    }
    const team = entry.Constructors?.slice(-1)[0];
    const color = teamColor(team?.constructorId || team?.name);
    $("#driver-hero").style.setProperty("--c", color);
    $("#driver-avatar").style.setProperty("--c", color);
    $("#driver-team").innerHTML = team ? `<a class="team-link" style="--c:${color}" href="team.html?id=${encodeURIComponent(team.constructorId)}&season=${season}">${esc(team.name)}</a>` : "";
    const done = await seasonComplete(season), champ = entry.position === "1" && done;
    box.innerHTML = `<div class="grid cols-4">
        ${tile(champ ? "World champion" : "Championship position", `P${entry.position}`, done ? "Final standing" : "Latest standing", champ ? "accent" : "")}
        ${tile("Team", (entry.Constructors || []).map(c => c.name).join(" / ") || "—")}${tile("Points", fmtNum(entry.points))}${tile("Race wins", num(entry.wins))}</div>`;
}

async function renderCareer() {
    const box = $("#career");
    box.innerHTML = skeleton(2, "skel-card");
    const c = await histCareer("drivers", driverId);
    if (!c.seasons.length) { box.innerHTML = emptyState("No championship seasons on record", "Drivers who never scored points don't appear in the championship standings."); return; }
    const rows = [...c.seasons].reverse();
    const max = Math.max(1, ...rows.map(s => s.pts));
    const first = c.seasons[0].season, last = c.seasons[c.seasons.length - 1].season;
    box.innerHTML = `<div class="grid cols-4">
        ${tile("World championships", c.titles.length, c.titles.join(", "), c.titles.length ? "accent" : "")}${tile("Race wins", c.wins)}${tile("Career points", fmtNum(c.points), "As scored at the time")}${tile("Championship seasons", c.seasons.length, first === last ? String(first) : `${first}–${last}`)}</div>
        <div class="grid cols-2" style="margin-top:28px;align-items:start">
            <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Season</th><th>Team</th><th class="c">Pos</th><th class="r">Pts</th><th class="r">Wins</th></tr></thead><tbody>
            ${rows.map(s => `<tr><td><a href="driver.html?id=${encodeURIComponent(driverId)}&season=${s.season}">${s.season}</a></td><td><span class="team" style="--c:${teamColor(s.tid || s.tname)}">${esc(s.tname || "—")}</span></td><td class="c strong ${posClass(num(s.pos))}">${esc(s.pos)}</td><td class="r">${fmtNum(s.pts)}</td><td class="r">${s.wins}</td></tr>`).join("")}</tbody></table></div>
            <div class="bars" aria-label="Points per season">${rows.slice(0, 14).map(s => `<div class="yr"><span class="muted">${s.season}</span><div class="tr"><s style="--c:${teamColor(s.tid || s.tname)}" data-w="${(s.pts / max * 100).toFixed(1)}"></s></div><b>${fmtNum(s.pts)}</b></div>`).join("")}</div></div>
        <p class="muted" style="font-size:13px;margin-top:16px">Totals add up each season's standings: wins and points are as recorded for that season.</p>`;
    animateBars(box);
}

init();
