/* PADDOCK — constructors standings (constructors.html) */
const cSel = $("#season-select"), cBox = $("#full-constructors-container"), cStatus = $("#data-status");

async function loadConstructors(season) {
    setQuery({ season: season === CURRENT_SEASON ? null : season });
    cBox.innerHTML = skeleton(10);
    setStatus(cStatus, "ok", `Loading ${season} standings…`);
    if (season < 1958) { setStatus(cStatus, "demo", "The constructors' championship began in 1958."); cBox.innerHTML = emptyState("No constructors' championship before 1958", "Pick 1958 or later."); return; }
    const list = await getConstructorStandings(season);
    if (list === null) { setStatus(cStatus, "off", "Couldn't reach the data source."); cBox.innerHTML = errorState("The standings request failed. Check your connection and try again."); onRetry(cBox, () => loadConstructors(season)); return; }
    if (!list.length) { setStatus(cStatus, "demo", `No standings for ${season}.`); cBox.innerHTML = emptyState(`No standings for ${season}`, "The season may not have started yet."); return; }
    const complete = await seasonComplete(season);
    setStatus(cStatus, "ok", `${season} · ${list.length} teams · ${complete ? "final standings" : "standings after the latest race"}`);
    cBox.innerHTML = `<div class="tower">${teamRows(list, { season })}</div>`;
    animateBars(cBox);
}

fillSeasonSelect(cSel, { to: 1958, selected: Math.max(1958, num(qs("season")) || CURRENT_SEASON) });
cSel.addEventListener("change", () => loadConstructors(num(cSel.value)));
loadConstructors(num(cSel.value));
