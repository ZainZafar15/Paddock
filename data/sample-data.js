/* ==========================================================
   PADDOCK — demonstration data
   Used ONLY when the live API can't be reached, so the layout
   never shows a blank page. Figures are placeholders, not real
   results, and the interface labels them as demo data.
   Shapes mirror the Jolpica / Ergast API responses.
   ========================================================== */
(function () {
    const D = (id, g, f, nat, num) => ({ driverId: id, givenName: g, familyName: f, nationality: nat, permanentNumber: String(num) });
    const T = (id, name, nat) => ({ constructorId: id, name, nationality: nat });
    const mc = T("mclaren", "McLaren", "British"), fe = T("ferrari", "Ferrari", "Italian"),
          rb = T("red_bull", "Red Bull", "Austrian"), me = T("mercedes", "Mercedes", "German"), am = T("aston_martin", "Aston Martin", "British");
    const rows = [
        [D("norris", "Lando", "Norris", "British", 1), mc, 300, 5], [D("verstappen", "Max", "Verstappen", "Dutch", 3), rb, 285, 4],
        [D("leclerc", "Charles", "Leclerc", "Monegasque", 16), fe, 240, 2], [D("piastri", "Oscar", "Piastri", "Australian", 81), mc, 226, 2],
        [D("hamilton", "Lewis", "Hamilton", "British", 44), fe, 190, 1], [D("russell", "George", "Russell", "British", 63), me, 172, 1],
        [D("alonso", "Fernando", "Alonso", "Spanish", 14), am, 96, 0]
    ];
    window.PADDOCK_DATA = {
        season: CURRENT_SEASON,
        driverStandings: rows.map((r, i) => ({ position: String(i + 1), points: String(r[2]), wins: String(r[3]), Driver: r[0], Constructors: [r[1]] })),
        constructorStandings: [[mc, 526, 7], [fe, 430, 3], [rb, 330, 4], [me, 260, 1], [am, 120, 0]]
            .map((r, i) => ({ position: String(i + 1), points: String(r[1]), wins: String(r[2]), Constructor: r[0] })),
        races: [
            ["Australian Grand Prix", "albert_park", "Albert Park Grand Prix Circuit", "Melbourne", "Australia", "2026-03-08"],
            ["Chinese Grand Prix", "shanghai", "Shanghai International Circuit", "Shanghai", "China", "2026-03-15"],
            ["Japanese Grand Prix", "suzuka", "Suzuka Circuit", "Suzuka", "Japan", "2026-03-29"]
        ].map((r, i) => ({ season: String(CURRENT_SEASON), round: String(i + 1), raceName: r[0], date: r[5],
            Circuit: { circuitId: r[1], circuitName: r[2], Location: { locality: r[3], country: r[4] } } }))
    };
})();
