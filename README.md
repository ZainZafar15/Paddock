# PADDOCK

[![Live Demo](https://img.shields.io/badge/Live-paddock--live.vercel.app-000000?logo=vercel&logoColor=white)](https://paddock-live.vercel.app/)
[![Release](https://img.shields.io/github/v/release/ZainZafar15/Paddock?color=e10600)](https://github.com/ZainZafar15/Paddock/releases)
[![Last Commit](https://img.shields.io/github/last-commit/ZainZafar15/Paddock?color=e10600)](https://github.com/ZainZafar15/Paddock/commits/main)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Data](https://img.shields.io/badge/Data-Jolpica%20F1%20API-e10600)

Formula 1 standings, results and history in one fast, free place. Pure HTML, CSS and JavaScript: no build step, no backend, no accounts, no ads.

**Live Website:** https://paddock-live.vercel.app/

**GitHub Repository:** https://github.com/ZainZafar15/Paddock

## What it does

| **Page** | **What you get** |
|---|---|
| **Dashboard** (`index.html`) | Next-race countdown (or the champion once a season is over), standings previews, latest podium, race calendar, circuits |
| **Drivers** (`drivers.html`, `driver.html`) | Standings for any season since 1950, with a name/team filter. Profiles with photo and bio, a season picker, career titles, wins, points and season-by-season history |
| **Teams** (`constructors.html`, `team.html`) | Standings since 1958. Profiles with a season picker, that season's drivers, titles, wins, points and championship history |
| **Calendar** (`calendar.html`) | Any season's schedule with completed / next / upcoming status |
| **Results** (`results.html`, `race.html`) | Season archive, full classification, qualifying, sprint, fastest lap, weekend schedule and round-to-round navigation |
| **Circuits** (`circuits.html`, `circuit.html`) | All circuits with filter, location map, photo and summary, past winners, lap length and laps for current circuits |
| **Stats** (`stats.html`) | Every champion, all-time titles / wins / points, and records for any single season |
| **Compare** (`compare.html`) | Two drivers or two teams head to head within one season. Shareable via the URL |
| **Search** | Press `/` anywhere (or tap Search) to find any driver, team or circuit |

## Tech

- HTML, CSS, vanilla JavaScript (no frameworks, no dependencies)
- Data: [Jolpica F1 API](https://github.com/jolpica/jolpica-f1) (Ergast-compatible, free)
- Photos and short biographies: Wikipedia REST API (optional)
- Maps: OpenStreetMap embed
- Caching: requests are cached in `localStorage`
- Fallback: if the live API can't be reached, the dashboard shows clearly labelled demonstration data

## Project structure

```text
index.html
drivers.html
driver.html
constructors.html
team.html
calendar.html
results.html
race.html
circuits.html
circuit.html
stats.html
compare.html
404.html

css/
  style.css

js/
  core.js
  api.js
  app.js
  drivers.js
  constructors.js
  calendar.js
  results.js
  circuits.js
  circuit.js
  driver.js
  team.js
  race.js
  stats.js
  compare.js

data/
  sample-data.js
  circuits-extra.js

assets/
  images/
```

## Run locally

Use a local server to run the project:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deployment

Paddock is hosted for free using **Vercel**, connected directly to this GitHub repository.

**Live Website:** https://paddock-live.vercel.app/

### Automatic deployment

1. Make changes to the project locally in VS Code.
2. Commit your changes.
3. Push them to the `main` branch on GitHub.
4. Vercel automatically detects the new commit and deploys the updated website.

No manual upload or build process is required.

## Data notes

Jolpica's standings endpoints require a season, and there are no all-time standings. Paddock:

- Shows season standings, driver/team details and season records from the available data.
- Builds career totals by adding up season standings in the browser.
- Saves loaded history in `localStorage`.
- Does not show statistics that cannot be reliably calculated from the available historical data.
- Respects API request limits through caching and request queuing.

## Disclaimer

Paddock is an unofficial fan project and is not associated with Formula 1, the FIA or any team. F1, Formula 1 and related marks belong to their respective owners.

## LinkedIn description

Built **Paddock**, a Formula 1 statistics website using vanilla HTML, CSS and JavaScript with no frameworks or backend. It features historical championship data, live standings, driver and team profiles, race and circuit details, all-time records and season head-to-head comparisons. Hosted for free on Vercel with automatic GitHub deployments.