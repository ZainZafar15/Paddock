/* PADDOCK — race detail (race.html?season=…&round=…) */
const raceSeason = num(qs("season")) || CURRENT_SEASON, raceRound = num(qs("round")) || 1;
const rb = $("#race-body");

async function initRace() {
    rb.innerHTML = skeleton(5, "skel-card");
    const [calendar, results, quali, sprint] = await Promise.all([getRaceCalendar(raceSeason), getRaceResults(raceSeason, raceRound), getQualifying(raceSeason, raceRound), getSprint(raceSeason, raceRound)]);
    const sched = calendar?.find(r => num(r.round) === raceRound);
    if (calendar === null && results === null) { $("#race-title").textContent = "Race unavailable"; rb.innerHTML = errorState("The race data couldn't be loaded."); onRetry(rb, initRace); return; }
    const race = results?.raceName ? results : sched;
    if (!race) { $("#race-title").textContent = "Race not found"; rb.innerHTML = `<div class="state"><h3>There's no round ${raceRound} in ${raceSeason}</h3><a class="btn primary" href="calendar.html?season=${raceSeason}">Back to the calendar</a></div>`; return; }

    document.title = `${race.raceName} ${raceSeason} | Paddock`;
    $("#race-title").textContent = race.raceName;
    $("#race-kicker").textContent = `${raceSeason} season · Round ${raceRound}`;
    const c = race.Circuit;
    $("#race-meta").innerHTML = `<span><b>${fmtDate(race.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</b></span>
        <span><a href="circuit.html?id=${encodeURIComponent(c.circuitId)}" style="border-bottom:1px solid var(--red)">${esc(c.circuitName)}</a>, ${esc(c.Location.locality)}, ${esc(c.Location.country)}</span>`;

    const hasRace = results?.Results?.length > 0;
    const tabs = [];
    if (hasRace) tabs.push(["race", "Race"]);
    if (quali?.QualifyingResults?.length) tabs.push(["quali", "Qualifying"]);
    if (sprint?.SprintResults?.length) tabs.push(["sprint", "Sprint"]);

    const pager = `<div class="pager">${raceRound > 1 ? `<a class="btn ghost sm" href="race.html?season=${raceSeason}&round=${raceRound - 1}">← Round ${raceRound - 1}</a>` : "<span></span>"}
        <a class="btn ghost sm" href="results.html?season=${raceSeason}">All ${raceSeason} races</a>
        ${(!calendar || raceRound < calendar.length) ? `<a class="btn ghost sm" href="race.html?season=${raceSeason}&round=${raceRound + 1}">Round ${raceRound + 1} →</a>` : "<span></span>"}</div>`;

    if (!tabs.length) {
        const s = sched || race;
        const sessions = [["First practice", s.FirstPractice], ["Second practice", s.SecondPractice], ["Third practice", s.ThirdPractice], ["Sprint qualifying", s.SprintQualifying || s.SprintShootout], ["Sprint", s.Sprint], ["Qualifying", s.Qualifying], ["Race", { date: s.date, time: s.time }]].filter(x => x[1]?.date);
        const future = raceStatus(s) !== "done";
        rb.innerHTML = `<div class="state" style="text-align:left"><h3>${future ? "This race hasn't been run yet" : "No classification on record"}</h3><p>${future ? "Results appear here as soon as the Grand Prix finishes." : "The results for this race aren't available from the data source."}</p></div>
            ${sessions.length ? `<div class="sec-head" style="margin-top:36px"><h2>Weekend schedule</h2><div class="aside">Your local time</div></div><div class="sessions">${sessions.map(([n, v]) => `<div><b>${n}</b><span>${fmtDateTime(v.date, v.time)}</span></div>`).join("")}</div>` : ""}${pager}`;
        return;
    }

    const winner = results?.Results?.[0];
    const pole = quali?.QualifyingResults?.[0] || results?.Results?.find(r => r.grid === "1");
    const fl = results?.Results?.find(r => r.FastestLap?.rank === "1");
    const summary = [
        winner && ["Winner", fullName(winner.Driver), winner.Constructor.name, winner.Constructor.constructorId, winner.Driver.driverId],
        pole && ["Pole position", fullName(pole.Driver), pole.Constructor.name, pole.Constructor.constructorId, pole.Driver.driverId],
        fl && ["Fastest lap", fullName(fl.Driver), `${fl.FastestLap.Time.time}${fl.FastestLap.lap ? " · lap " + fl.FastestLap.lap : ""}`, fl.Constructor.constructorId, fl.Driver.driverId]
    ].filter(Boolean);

    rb.innerHTML = `<div class="grid cols-3">${summary.map(([k, v, s, cid, did]) => `<a class="tile accent" style="--c:${teamColor(cid)}" href="driver.html?id=${encodeURIComponent(did)}&season=${raceSeason}"><div class="k">${k}</div><div class="v sm">${esc(v)}</div><div class="s">${esc(s)}</div></a>`).join("")}</div>
        <div class="tabs" role="tablist" style="margin-top:36px">${tabs.map(([k, l], i) => `<button role="tab" data-tab="${k}" aria-selected="${i === 0}">${l}</button>`).join("")}</div>
        <div id="tab-body"></div>${pager}`;

    const paint = key => {
        $$(".tabs button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.tab === key)));
        $("#tab-body").innerHTML = key === "quali" ? qualiTable(quali.QualifyingResults) : key === "sprint" ? raceTable(sprint.SprintResults, false) : raceTable(results.Results, true);
    };
    $$(".tabs button").forEach(b => b.addEventListener("click", () => paint(b.dataset.tab)));
    paint(tabs[0][0]);
}

const drvLink = (r) => `<a href="driver.html?id=${encodeURIComponent(r.Driver.driverId)}&season=${raceSeason}">${esc(fullName(r.Driver))}</a>`;
const teamCell = (r) => `<a class="team" style="--c:${teamColor(r.Constructor.constructorId)}" href="team.html?id=${encodeURIComponent(r.Constructor.constructorId)}&season=${raceSeason}">${esc(r.Constructor.name)}</a>`;

function raceTable(rows, showFL) {
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th class="c">Pos</th><th class="c">No</th><th>Driver</th><th>Team</th><th class="c">Grid</th><th class="c">Laps</th><th>Time / status</th>${showFL ? "<th>Fastest lap</th>" : ""}<th class="r">Pts</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td class="pos c ${posClass(num(r.position))}">${esc(r.positionText || r.position)}</td><td class="c muted">${esc(r.number || r.Driver.permanentNumber || "")}</td><td class="strong">${drvLink(r)}</td><td>${teamCell(r)}</td>
            <td class="c">${r.grid === "0" ? "Pit" : esc(r.grid ?? "—")}</td><td class="c">${esc(r.laps ?? "—")}</td><td>${esc(r.Time?.time || r.status)}</td>
            ${showFL ? `<td class="${r.FastestLap?.rank === "1" ? "fl" : ""}">${esc(r.FastestLap?.Time?.time || "—")}</td>` : ""}<td class="r strong">${fmtNum(r.points)}</td></tr>`).join("")}</tbody></table></div>`;
}
function qualiTable(rows) {
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr><th class="c">Pos</th><th class="c">No</th><th>Driver</th><th>Team</th><th>Q1</th><th>Q2</th><th>Q3</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td class="pos c ${posClass(num(r.position))}">${esc(r.position)}</td><td class="c muted">${esc(r.number || "")}</td><td class="strong">${drvLink(r)}</td><td>${teamCell(r)}</td><td>${esc(r.Q1 || "—")}</td><td>${esc(r.Q2 || "—")}</td><td>${esc(r.Q3 || "—")}</td></tr>`).join("")}</tbody></table></div>`;
}
initRace();
