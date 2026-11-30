/* PADDOCK — all circuits (circuits.html) */
const ciBox = $("#circuits-grid"), ciFilter = $("#filter"), ciStatus = $("#data-status");
let allCircuits = [];

function paintCircuits() {
    const q = normalise(ciFilter.value);
    const list = allCircuits.filter(c => !q || normalise(`${c.circuitName} ${c.Location?.locality} ${c.Location?.country}`).includes(q));
    ciBox.innerHTML = list.length ? list.map(c => `<a class="card" href="circuit.html?id=${encodeURIComponent(c.circuitId)}">
        <span class="muted" style="font-size:13.5px">${esc(c.Location?.country || "")}</span><h3>${esc(c.circuitName)}</h3><p>${esc(c.Location?.locality || "")}</p>
        ${CIRCUIT_FACTS[c.circuitId] ? `<div class="foot-row"><span>${CIRCUIT_FACTS[c.circuitId].km} km lap</span><strong>${CIRCUIT_FACTS[c.circuitId].laps} laps</strong></div>` : ""}</a>`).join("")
        : emptyState("No circuits match", "Try a city or country name.");
    setStatus(ciStatus, "ok", `${list.length} of ${allCircuits.length} circuits`);
}
async function loadCircuits() {
    ciBox.innerHTML = skeleton(8, "skel-card");
    const list = await getCircuits();
    if (list === null) { setStatus(ciStatus, "off", "Couldn't reach the data source."); ciBox.innerHTML = errorState("The circuits request failed."); onRetry(ciBox, loadCircuits); return; }
    allCircuits = list.sort((a, b) => (a.Location?.country || "").localeCompare(b.Location?.country || "") || a.circuitName.localeCompare(b.circuitName));
    paintCircuits();
}
ciFilter.addEventListener("input", paintCircuits);
loadCircuits();
