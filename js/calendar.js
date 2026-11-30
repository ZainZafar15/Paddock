/* PADDOCK — race calendar (calendar.html) */
const calSel = $("#season-select"), calBox = $("#calendar-container"), calStatus = $("#data-status");
const calOf = r => (r.Circuit.Location.country || "");

async function loadCalendar(season) {
    setQuery({ season: season === CURRENT_SEASON ? null : season });
    calBox.innerHTML = skeleton(8, "skel-card");
    const races = await getRaceCalendar(season);
    if (races === null) { setStatus(calStatus, "off", "Couldn't reach the data source."); calBox.innerHTML = errorState("The calendar request failed."); onRetry(calBox, () => loadCalendar(season)); return; }
    if (!races.length) { setStatus(calStatus, "demo", `No calendar for ${season}.`); calBox.innerHTML = emptyState(`No races found for ${season}`); return; }
    const done = races.filter(r => raceStatus(r) === "done").length;
    setStatus(calStatus, "ok", `${races.length} rounds · ${done} completed · ${new Set(races.map(calOf)).size} countries`);
    const next = races.find(r => raceStatus(r) !== "done");
    calBox.innerHTML = races.map(r => raceCard(r, { next: r === next })).join("");
}
fillSeasonSelect(calSel, { selected: num(qs("season")) || CURRENT_SEASON });
calSel.addEventListener("change", () => loadCalendar(num(calSel.value)));
loadCalendar(num(calSel.value));
