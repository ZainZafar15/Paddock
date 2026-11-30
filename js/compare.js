/* PADDOCK — same-season head-to-head (compare.html?type=driver|team&season=…&a=…&b=…)
   Built only on that season's standings, so every driver or team shown has data. */
let cmpType = qs("type") === "team" ? "team" : "driver";
let cmpSeason = num(qs("season")) || CURRENT_SEASON;
let cmpList = [];
const out = $("#compare-out"), selA = $("#sel-a"), selB = $("#sel-b"), selS = $("#cmp-season"), status = $("#data-status");

const ident = r => cmpType === "team"
    ? { id: r.Constructor.constructorId, name: r.Constructor.name, team: r.Constructor.name, color: teamColor(r.Constructor.constructorId || r.Constructor.name) }
    : { id: r.Driver.driverId, name: fullName(r.Driver), team: (r.Constructors || []).map(c => c.name).join(" / "), color: teamColor(r.Constructors?.slice(-1)[0]?.constructorId || r.Constructors?.slice(-1)[0]?.name) };

async function loadSeason() {
    setQuery({ type: cmpType, season: cmpSeason });
    out.innerHTML = skeleton(5);
    setStatus(status, "ok", `Loading ${cmpSeason} standings…`);
    selA.disabled = selB.disabled = true;
    if (cmpType === "team" && cmpSeason < 1958) { setStatus(status, "demo", "Constructors' standings begin in 1958."); out.innerHTML = emptyState("No constructors' championship before 1958"); return; }
    const list = cmpType === "team" ? await getConstructorStandings(cmpSeason) : await getDriverStandings(cmpSeason);
    if (list === null) { setStatus(status, "off", "Couldn't reach the data source."); out.innerHTML = errorState("The standings couldn't be loaded."); onRetry(out, loadSeason); return; }
    if (list.length < 2) { setStatus(status, "demo", `Not enough standings for ${cmpSeason}.`); out.innerHTML = emptyState(`No standings to compare for ${cmpSeason}`); return; }
    cmpList = list;
    setStatus(status, "ok", `${cmpSeason} · ${list.length} ${cmpType === "team" ? "teams" : "drivers"} with standings`);
    const opts = list.map(r => { const i = ident(r); return `<option value="${esc(i.id)}">${esc(i.name)}${cmpType === "driver" && i.team ? " — " + esc(i.team) : ""}</option>`; }).join("");
    selA.innerHTML = selB.innerHTML = opts;
    selA.disabled = selB.disabled = false;
    const ids = list.map(r => ident(r).id);
    selA.value = ids.includes(qs("a")) ? qs("a") : ids[0];
    selB.value = ids.includes(qs("b")) && qs("b") !== selA.value ? qs("b") : ids[1];
    show();
}

function show() {
    const A = cmpList.find(r => ident(r).id === selA.value), B = cmpList.find(r => ident(r).id === selB.value);
    setQuery({ type: cmpType, season: cmpSeason, a: selA.value, b: selB.value });
    if (!A || !B) return;
    if (A === B) { out.innerHTML = emptyState("Choose two different " + (cmpType === "team" ? "teams" : "drivers")); return; }
    const a = ident(A), b = ident(B);
    let ca = a.color, cb = b.color;
    if (ca === cb) cb = "#9aa2b1";
    const rows = [
        ["Championship position", num(A.position), num(B.position), "low", false],
        ["Points", num(A.points), num(B.points), "high", true],
        ["Race wins", num(A.wins), num(B.wins), "high", true]
    ];
    const link = (i, c) => `<a href="${cmpType}.html?id=${encodeURIComponent(i.id)}&season=${cmpSeason}" style="border-bottom:3px solid ${c}">${esc(i.name)}</a>`;
    out.innerHTML = `
        <div class="compare-row head" style="border:0"><div style="text-align:right;font:800 clamp(24px,4vw,40px) var(--display);text-transform:uppercase">${link(a, ca)}</div><div class="lab">vs</div><div style="font:800 clamp(24px,4vw,40px) var(--display);text-transform:uppercase">${link(b, cb)}</div></div>
        ${cmpType === "driver" ? `<div class="compare-row"><div class="cbar l" style="--c:${ca}"><b style="font-size:20px;min-width:0;text-align:right">${esc(a.team || "—")}</b></div><div class="lab">Team</div><div class="cbar" style="--c:${cb}"><b style="font-size:20px;min-width:0;text-align:left">${esc(b.team || "—")}</b></div></div>` : ""}
        ${rows.map(([label, x, y, better, bar]) => {
            const max = Math.max(x, y, 1), win = (m, o) => (better === "high" ? m > o : m < o) ? "win" : "";
            return `<div class="compare-row"><div class="cbar l ${win(x, y)}" style="--c:${ca}"><b>${fmtNum(x)}</b>${bar ? `<div class="track"><s data-w="${(x / max * 100).toFixed(1)}"></s></div>` : ""}</div><div class="lab">${label}</div>
                <div class="cbar ${win(y, x)}" style="--c:${cb}">${bar ? `<div class="track"><s data-w="${(y / max * 100).toFixed(1)}"></s></div>` : ""}<b>${fmtNum(y)}</b></div></div>`;
        }).join("")}
        <p class="muted" style="font-size:13px;margin-top:20px">${cmpSeason} season standings. Gold marks the better figure. Pick the same team's two drivers for a teammate comparison.</p>`;
    animateBars(out);
}

function setType(t) {
    cmpType = t;
    $$("#type-tabs button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.type === t)));
    $("#label-a").textContent = t === "team" ? "First team" : "First driver";
    $("#label-b").textContent = t === "team" ? "Second team" : "Second driver";
}

$$("#type-tabs button").forEach(b => b.addEventListener("click", () => { setType(b.dataset.type); setQuery({ a: null, b: null }); loadSeason(); }));
fillSeasonSelect(selS, { selected: cmpSeason });
selS.addEventListener("change", () => { cmpSeason = num(selS.value); setQuery({ a: null, b: null }); loadSeason(); });
selA.addEventListener("change", show);
selB.addEventListener("change", show);
setType(cmpType);
loadSeason();
