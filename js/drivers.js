/* PADDOCK — drivers standings (drivers.html) */
const dSel = $("#season-select"), dBox = $("#full-drivers-container"), dStatus = $("#data-status"), dFilter = $("#filter");
let dList = [], dSeason = CURRENT_SEASON;

function paintDrivers() {
    const q = normalise(dFilter.value);
    const rows = dList.filter(r => !q || normalise(fullName(r.Driver) + " " + (r.Constructors?.[0]?.name || "")).includes(q));
    dBox.innerHTML = rows.length ? `<div class="tower">${driverRows(rows, { season: dSeason })}</div>` : emptyState("No drivers match", "Try a different name or team.");
    animateBars(dBox);
}

async function loadDrivers(season) {
    dSeason = season;
    setQuery({ season: season === CURRENT_SEASON ? null : season });
    dBox.innerHTML = skeleton(10);
    setStatus(dStatus, "ok", `Loading ${season} standings…`);
    const list = await getDriverStandings(season);
    if (list === null) { setStatus(dStatus, "off", "Couldn't reach the data source."); dBox.innerHTML = errorState("The standings request failed. Check your connection and try again."); onRetry(dBox, () => loadDrivers(season)); return; }
    if (!list.length) { setStatus(dStatus, "demo", `No standings for ${season}.`); dBox.innerHTML = emptyState(`No standings for ${season}`, "The season may not have started yet."); return; }
    dList = list;
    const complete = await seasonComplete(season);
    setStatus(dStatus, "ok", `${season} · ${list.length} drivers · ${complete ? "final standings" : "standings after the latest race"}`);
    paintDrivers();
}

fillSeasonSelect(dSel, { selected: num(qs("season")) || CURRENT_SEASON });
dSel.addEventListener("change", () => loadDrivers(num(dSel.value)));
dFilter.addEventListener("input", paintDrivers);
loadDrivers(num(dSel.value));
