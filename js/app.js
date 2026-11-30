/* PADDOCK — dashboard (index.html) */
const dash = { data: null };

function lightsSequence() {
    const box = $("#lights");
    if (!box) return;
    const lamps = $$("i", box);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { box.classList.add("out"); return; }
    lamps.forEach((l, i) => setTimeout(() => { l.style.background = "var(--red)"; l.style.boxShadow = "0 0 14px rgba(255,40,30,.75)"; l.style.borderColor = "#ff4a40"; }, 300 + i * 320));
    setTimeout(() => { lamps.forEach(l => { l.removeAttribute("style"); }); box.classList.add("out"); }, 300 + lamps.length * 320 + 700);
}

function startCountdown(target) {
    const els = { d: $("#cd-d"), h: $("#cd-h"), m: $("#cd-m"), s: $("#cd-s") };
    if (!els.d) return;
    const tick = () => {
        let diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
        const parts = { d: Math.floor(diff / 86400), h: Math.floor(diff % 86400 / 3600), m: Math.floor(diff % 3600 / 60), s: diff % 60 };
        Object.entries(parts).forEach(([k, v]) => els[k].textContent = String(v).padStart(2, "0"));
        if (diff === 0) clearInterval(timer);
    };
    tick();
    const timer = setInterval(tick, 1000);
}

function renderHeroPanel(calendar, standings, complete) {
    const box = $("#hero-panel");
    const next = calendar.find(r => raceStatus(r) !== "done");
    if (next) {
        const start = parseDate(next.date, next.time || "13:00:00Z") || parseDate(next.date);
        box.style.setProperty("--c", "var(--red)");
        box.innerHTML = `
            <span class="pill gold">${raceStatus(next) === "live" ? "Race day" : "Next race"}</span>
            <h2>${esc(next.raceName)}</h2>
            <p class="meta">${esc(next.Circuit.circuitName)} · ${esc(next.Circuit.Location.country)} · ${fmtDate(next.date, { day: "numeric", month: "long" })}</p>
            <div class="cd" role="timer" aria-label="Time until the race">
                <div><b id="cd-d">--</b><span>days</span></div><div><b id="cd-h">--</b><span>hours</span></div>
                <div><b id="cd-m">--</b><span>mins</span></div><div><b id="cd-s">--</b><span>secs</span></div></div>
            <div class="btns" style="margin-top:20px"><a class="btn ghost sm" href="race.html?season=${next.season}&round=${next.round}">Race weekend details</a></div>`;
        startCountdown(start);
    } else if (standings.length && complete) {
        const champ = standings[0], team = champ.Constructors?.[0];
        box.style.setProperty("--c", teamColor(team?.constructorId || team?.name));
        box.innerHTML = `
            <span class="pill gold">${calendar[0]?.season || CURRENT_SEASON} World Champion</span>
            <h2>${esc(fullName(champ.Driver))}</h2>
            <p class="meta">${esc(team?.name || "")} · ${fmtNum(champ.points)} points · ${num(champ.wins)} wins</p>
            <div class="btns" style="margin-top:20px"><a class="btn ghost sm" href="driver.html?id=${encodeURIComponent(champ.Driver.driverId)}&season=${calendar[0]?.season}">View profile</a>
            <a class="btn ghost sm" href="results.html">Season results</a></div>`;
    } else {
        box.innerHTML = `<h2>Season ${CURRENT_SEASON}</h2><p class="meta">The calendar for this season isn't available yet.</p>`;
    }
}

function renderLatest(race) {
    const box = $("#results-container");
    const res = race?.Results || [];
    if (!res.length) { box.innerHTML = emptyState("No completed races yet", "Results appear here as soon as a Grand Prix finishes."); return; }
    $("#latest-label").innerHTML = `<a class="more" href="race.html?season=${race.season}&round=${race.round}">Full classification</a>`;
    box.innerHTML = `
        <p style="margin-bottom:16px"><strong style="font:700 24px var(--display);text-transform:uppercase">${esc(race.raceName)}</strong>
        <span class="muted"> · ${esc(race.Circuit.circuitName)} · ${fmtDate(race.date, { day: "numeric", month: "long", year: "numeric" })}</span></p>
        <div class="podium">${res.slice(0, 3).map(r => `
            <a class="step" style="--c:${teamColor(r.Constructor.constructorId || r.Constructor.name)}" href="driver.html?id=${encodeURIComponent(r.Driver.driverId)}&season=${race.season}">
                <div class="p">P${r.position}</div>
                <div class="n">${esc(r.Driver.givenName)} ${esc(r.Driver.familyName)}</div>
                <div class="t">${esc(r.Constructor.name)}</div>
                <div class="pts"><b>${fmtNum(r.points)}</b> pts · ${esc(r.Time?.time || r.status)}</div></a>`).join("")}</div>`;
}

function renderCircuits(calendar) {
    const seen = new Set();
    const list = calendar.filter(r => !seen.has(r.Circuit.circuitId) && seen.add(r.Circuit.circuitId));
    $("#circuits-container").innerHTML = list.map(r => `
        <a class="card" href="circuit.html?id=${encodeURIComponent(r.Circuit.circuitId)}">
            <span class="muted" style="font-size:13.5px">${esc(r.Circuit.Location.country)}</span>
            <h3>${esc(r.Circuit.circuitName)}</h3><p>${esc(r.Circuit.Location.locality)}</p></a>`).join("");
}

async function initializeDashboard() {
    lightsSequence();
    const status = $("#data-status");
    ["#drivers-container", "#teams-container"].forEach(s => $(s).innerHTML = skeleton(5));
    $("#race-container").innerHTML = skeleton(4, "skel-card");

    let [ds, cs, cal] = await Promise.all([getDriverStandings(CURRENT_SEASON), getConstructorStandings(CURRENT_SEASON), getRaceCalendar(CURRENT_SEASON)]);
    let demo = false;
    if (!cal?.length && !ds?.length) {
        demo = true;
        const demoData = window.PADDOCK_DATA;
        ds = demoData.driverStandings; cs = demoData.constructorStandings; cal = demoData.races;
        setStatus(status, "demo", "Showing demonstration data — the live data source couldn't be reached.");
    } else {
        setStatus(status, "ok", "Live data · Jolpica F1 API");
    }
    ds = ds || []; cs = cs || []; cal = cal || [];

    const done = cal.filter(r => raceStatus(r) === "done").length;
    const complete = cal.length > 0 && done === cal.length;
    $("#driver-count").textContent = ds.length || "—";
    $("#team-count").textContent = cs.length || "—";
    $("#race-count").textContent = cal.length || "—";
    $("#race-done").textContent = `${done} completed`;
    if (ds[0]) {
        $("#leader-name").textContent = ds[0].Driver.familyName;
        $("#leader-pts").textContent = `${fmtNum(ds[0].points)} points${complete ? " · champion" : ""}`;
    }

    renderHeroPanel(cal, ds, complete);

    ds.length ? ($("#drivers-container").innerHTML = driverRows(ds, { limit: 8 })) : ($("#drivers-container").innerHTML = emptyState("No standings yet"));
    cs.length ? ($("#teams-container").innerHTML = teamRows(cs, { limit: 8 })) : ($("#teams-container").innerHTML = emptyState("No standings yet"));
    animateBars();

    const nextRace = cal.find(r => raceStatus(r) !== "done");
    $("#race-container").innerHTML = cal.length
        ? cal.map(r => raceCard(r, { next: r === nextRace })).join("")
        : emptyState("Calendar unavailable");
    const nr = $(".race-card.next", $("#race-container"));
    if (nr) $("#race-container").scrollLeft = Math.max(0, nr.offsetLeft - 24);

    renderCircuits(cal);

    if (demo) { $("#results-container").innerHTML = emptyState("Results unavailable in demo mode", "Reconnect to see the latest Grand Prix."); return; }
    const latest = await getLatestRaceResults(CURRENT_SEASON);
    if (latest === null && !done) $("#results-container").innerHTML = emptyState("No completed races yet");
    else renderLatest(latest);
}

initializeDashboard();
