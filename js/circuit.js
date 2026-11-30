/* PADDOCK — circuit detail (circuit.html?id=…) */
const circuitId = qs("id"), cbody = $("#circuit-body");
const ctile = (k, v, s) => `<div class="tile"><div class="k">${esc(k)}</div><div class="v ${String(v).length > 9 ? "sm" : ""}">${esc(v)}</div>${s ? `<div class="s">${esc(s)}</div>` : ""}</div>`;

async function initCircuit() {
    if (!circuitId) return cfail("No circuit was selected.");
    cbody.innerHTML = skeleton(5, "skel-card");
    const [info, races] = await Promise.all([getCircuitInfo(circuitId), getCircuitWinners(circuitId)]);
    if (!info) return cfail("We couldn't find that circuit.", true);
    document.title = `${info.circuitName} | Paddock`;
    $("#circuit-name").textContent = info.circuitName;
    $("#circuit-loc").textContent = `${info.Location.locality}, ${info.Location.country}`;

    const facts = CIRCUIT_FACTS[circuitId];
    const list = races || [];
    const years = list.map(r => num(r.season));
    const tally = {};
    list.forEach(r => { const w = r.Results?.[0]?.Driver; if (w) { tally[w.driverId] = tally[w.driverId] || { n: 0, d: w }; tally[w.driverId].n++; } });
    const top = Object.values(tally).sort((a, b) => b.n - a.n)[0];
    const lat = num(info.Location.lat), lng = num(info.Location.long);
    const box = `${(lng - .012).toFixed(4)},${(lat - .008).toFixed(4)},${(lng + .012).toFixed(4)},${(lat + .008).toFixed(4)}`;

    cbody.innerHTML = `
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${[
            ["Country", info.Location.country, info.Location.locality],
            facts && ["Lap length", `${facts.km} km`, "Current layout"],
            facts && ["Race laps", facts.laps, `${(facts.km * facts.laps).toFixed(1)} km race distance`],
            races !== null && list.length > 0 && ["Grands Prix held", list.length, years.length ? `${Math.min(...years)}–${Math.max(...years)}` : ""]
        ].filter(Boolean).map(a => ctile(...a)).join("")}</div>
        <div class="grid cols-2" style="margin-top:36px;align-items:start">
            <div><div class="circuit-img" id="circuit-img" hidden><img alt="${esc(info.circuitName)}" loading="lazy" referrerpolicy="no-referrer"></div>
                <p class="bio" id="circuit-bio" style="margin-top:16px"></p></div>
            <div><iframe class="map" title="Map of ${esc(info.circuitName)}" loading="lazy" referrerpolicy="no-referrer"
                src="https://www.openstreetmap.org/export/embed.html?bbox=${box}&layer=mapnik&marker=${lat},${lng}"></iframe>
                <p class="muted" style="font-size:13px;margin-top:8px"><a href="https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}" target="_blank" rel="noopener" style="border-bottom:1px solid var(--line)">Open larger map</a> · © OpenStreetMap contributors</p></div>
        </div>
        <div class="sec-head" style="margin-top:56px"><h2>Past winners</h2><div class="aside">${top ? `Most wins here: ${esc(fullName(top.d))} (${top.n})` : ""}</div></div>
        <div id="winners"></div>`;

    const w = $("#winners");
    if (races === null) { w.innerHTML = errorState("Past winners couldn't be loaded."); onRetry(w, initCircuit); }
    else if (!list.length) w.innerHTML = emptyState("No Grands Prix recorded at this circuit");
    else w.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Season</th><th>Grand Prix</th><th>Winner</th><th>Team</th><th>Time</th></tr></thead><tbody>
        ${[...list].reverse().map(r => { const x = r.Results[0]; return `<tr><td><a href="race.html?season=${r.season}&round=${r.round}">${r.season}</a></td><td>${esc(r.raceName)}</td>
            <td class="strong"><a href="driver.html?id=${encodeURIComponent(x.Driver.driverId)}&season=${r.season}">${esc(fullName(x.Driver))}</a></td>
            <td><span class="team" style="--c:${teamColor(x.Constructor.constructorId)}">${esc(x.Constructor.name)}</span></td><td>${esc(x.Time?.time || x.status)}</td></tr>`; }).join("")}</tbody></table></div>`;

    wikiSummary(info.url).then(wk => {
        if (!wk) return;
        if (wk.image) { const el = $("#circuit-img"); el.hidden = false; $("img", el).src = wk.image; $("img", el).onerror = () => { el.hidden = true; }; }
        if (wk.extract) $("#circuit-bio").innerHTML = `${esc(wk.extract.length > 420 ? wk.extract.slice(0, 420).replace(/\s+\S*$/, "") + "…" : wk.extract)} <a href="${esc(wk.page)}" target="_blank" rel="noopener" style="border-bottom:1px solid var(--line)">Wikipedia</a>`;
    });
}
function cfail(msg, nf) {
    $("#circuit-name").textContent = nf ? "Circuit not found" : "No circuit selected";
    cbody.innerHTML = `<div class="state"><h3>${esc(msg)}</h3><a class="btn primary" href="circuits.html">Browse circuits</a></div>`;
}
initCircuit();
