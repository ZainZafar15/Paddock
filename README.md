# PADDOCK.

Formula 1 standings, results and history in one fast, free place. Pure HTML, CSS and JavaScript: no build step, no backend, no accounts, no ads.

**Live site:** `https://<your-username>.github.io/<repo-name>/` (after you publish, see below)

## What it does

| Page | What you get |
|---|---|
| **Dashboard** (`index.html`) | Next-race countdown (or the champion once a season is over), standings previews, latest podium, race calendar, circuits |
| **Drivers** (`drivers.html`, `driver.html`) | Standings for any season since 1950, with a name/team filter. Profiles with photo and bio, a season picker (with a clear message when the driver isn't in that season), and, after a one-time load, career titles, wins, points and season-by-season history |
| **Teams** (`constructors.html`, `team.html`) | Standings since 1958. Profiles with a season picker, that season's drivers, and (after a one-time load) titles, wins, points and championship history |
| **Calendar** (`calendar.html`) | Any season's schedule with completed / next / upcoming status |
| **Results** (`results.html`, `race.html`) | Season archive, then full classification, qualifying, sprint, fastest lap, weekend schedule and round-to-round navigation |
| **Circuits** (`circuits.html`, `circuit.html`) | All circuits with filter, location map, photo and summary, every past winner, and lap length / laps for current circuits |
| **Stats** (`stats.html`) | Every champion, all-time titles / wins / points, and records for any single season |
| **Compare** (`compare.html`) | Two drivers or two teams head to head within one season (position, points, wins). Shareable via the URL |
| **Search** | Press `/` anywhere (or tap Search) to find any driver, team or circuit |

## Tech

- HTML, CSS, vanilla JavaScript (no frameworks, no dependencies)
- Data: [Jolpica F1 API](https://github.com/jolpica/jolpica-f1) (Ergast-compatible, free)
- Photos and short biographies: Wikipedia REST API (optional; pages work without them)
- Maps: OpenStreetMap embed
- Caching: requests are cached in `localStorage` (20 minutes for the current season, 14 days for history) and queued to respect the API's rate limit
- Fallback: if the live API can't be reached, the dashboard shows clearly labelled demonstration data (`data/sample-data.js`) and every other page shows a retry button instead of breaking

## Project structure

```
index.html  drivers.html  driver.html  constructors.html  team.html
calendar.html  results.html  race.html  circuits.html  circuit.html
stats.html  compare.html  404.html
css/style.css            design system + all components
js/core.js               config, cache, helpers, shared header/footer, global search
js/api.js                every API call and career aggregation
js/app.js … compare.js   one script per page
data/sample-data.js      demo fallback data
data/circuits-extra.js   lap length and race laps for current circuits
assets/images/favicon.svg
```

## Run locally

```bash
python3 -m http.server 8000     # then open http://localhost:8000
```

(Opening the files directly with `file://` may block some requests; use any static server.)

## Publish on GitHub Pages

1. Create a GitHub repository and push this folder to the `main` branch.
2. Repository **Settings → Pages → Build and deployment**: Source *Deploy from a branch*, Branch `main`, folder `/ (root)`.
3. After a minute your site is live at `https://<username>.github.io/<repo>/`.
4. Add screenshots to the repo (for example in `docs/`) and link them here.

## Data notes (how the data source shapes the site)

Jolpica's standings endpoints **require a season**, and there are no all-time standings. So Paddock:

- shows live standings, driver/team season details and season records straight from each season's standings;
- builds career totals (titles, wins, points, history) by adding up every season's standings **in your browser**. The first time you open a profile or the Stats tab it offers a "Load history" button (about 30 seconds for drivers, 25 for teams, one minute for both). The result is saved in `localStorage` for two weeks and then every profile and the Stats tab are instant;
- does **not** show podium totals, pole totals, fastest-lap totals or Grand Prix starts, because they can't be produced reliably for the full history from this source;
- shows lap length and race laps only for circuits on the modern calendar (`data/circuits-extra.js`); lap records are not shown;
- respects the API limits (4 requests per second, 500 per hour, 100 results per page) with a request queue and caching. Drivers who never scored points don't appear in championship standings, so they have no career history.

## Disclaimer

Paddock is an unofficial fan project and is not associated with Formula 1, the FIA or any team. F1, Formula 1 and related marks belong to their respective owners.

## LinkedIn description (copy and edit)

> Built **Paddock**, a responsive Formula 1 statistics site using vanilla HTML, CSS and JavaScript with no frameworks or backend. It pulls 75 years of championship data from the Jolpica API, with a throttled request layer, local caching, graceful fallbacks, global search, driver and team profiles, race and circuit detail pages, all-time records and season head-to-head comparisons. Hosted free on GitHub Pages.
