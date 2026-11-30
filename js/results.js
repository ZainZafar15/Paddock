/* PADDOCK — historical results archive (results.html) */
const rSel = $("#results-season"), rBox = $("#historical-races-container"), rLabel = $("#selected-season-label"), rStatus = $("#data-status");

async function loadHistoricalRaces(season) {
    setQuery({ season: season === CURRENT_SEASON ? null : season });
    rLabel.textContent = `${season} season`;
    rBox.innerHTML = skeleton(6, "skel-card");
    const races = await getRaceCalendar(season);
    if (races === null) { setStatus(rStatus, "off", "Couldn't reach the data source."); rBox.innerHTML = errorState("The calendar request failed."); onRetry(rBox, () => loadHistoricalRaces(season)); return; }
    if (!races.length) { setStatus(rStatus, "demo", `No races for ${season}.`); rBox.innerHTML = emptyState(`No races found for ${season}`); return; }
    setStatus(rStatus, "ok", `${races.length} Grand Prix · select one for the full classification`);
    rBox.innerHTML = races.map(r => `<a class="card" href="race.html?season=${r.season}&round=${r.round}">
        <div style="display:flex;justify-content:space-between;align-items:center"><span class="muted" style="font-size:13.5px">Round ${r.round}</span>${racePill(raceStatus(r), false)}</div>
        <h3>${esc(r.raceName)}</h3><p>${esc(r.Circuit.circuitName)}</p>
        <div class="foot-row"><span>${esc(r.Circuit.Location.country)}</span><strong>${fmtDate(r.date)}</strong></div></a>`).join("");
}
fillSeasonSelect(rSel, { selected: num(qs("season")) || CURRENT_SEASON });
rSel.addEventListener("change", () => loadHistoricalRaces(num(rSel.value)));
loadHistoricalRaces(num(rSel.value));
