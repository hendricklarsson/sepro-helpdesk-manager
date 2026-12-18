# SEPRO Helpdesk Manager (v2.12)

A static web app for the SEPRO Freshdesk helpdesk: Auto-Assigner, Rule Manager, SLA Reporter, Daily Movement and Agent Directory.

It runs entirely in the browser. There is no server and no build step. The Freshdesk API key and all data (rules, staff, SLA history) are saved in the browser's `localStorage` on each computer, never in this repository.

## Run it

- **Online:** enable GitHub Pages (Settings → Pages → Source: *GitHub Actions*). The workflow in `.github/workflows/pages.yml` publishes the site on every push to `main`.
- **Locally:** serve the folder with any static server, for example `python3 -m http.server 8080`, then open http://localhost:8080. Opening `index.html` straight from disk (`file://`) does not work, because the page loads `Dropdown.dc.html` with `fetch`.

## Demo mode (made-up data for testing)

Open the site with `?demo=1` at the end of the address, for example
[https://hendricklarsson.github.io/sepro-helpdesk-manager/?demo=1](https://hendricklarsson.github.io/sepro-helpdesk-manager/?demo=1), or click **Try demo data** in the blue strip at the top (shown until an API key is saved).

- Every section is filled with fictional data: 8 agents, 5 groups, automatic and manual rules, reference entries, about 140 tickets, SLA history and Daily Movement reports.
- Freshdesk is faked inside the browser, so Start, Apply, Bulk Update, Search and the SLA report all work with no API key. Nothing is sent to Freshdesk.
- Demo data is saved separately from real data. Real API keys, rules and history in the same browser are not read or changed.
- The dark strip at the top has **Reset demo data** (start over) and **Exit demo**.

To remove demo mode later, delete `assets/js/demo.js` and its `<script>` line in `index.html`.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | App markup, styles and UI logic |
| `Dropdown.dc.html` | Dropdown component, loaded at runtime |
| `assets/js/sepro-core.js` | Storage, Freshdesk API, rule matching, SLA, OCR |
| `assets/js/sla-trend.js` | SLA daily trend data and charts |
| `assets/js/demo.js` | Demo mode: fake data and a fake Freshdesk (`?demo=1`) |
| `assets/js/dc-runtime.js` | Component runtime (generated, do not edit) |
| `assets/vendor/` | React 18.3.1 and ReactDOM (production builds) |
| `assets/fonts/` | Encode Sans and Encode Sans Condensed |

Tesseract.js (SLA screenshot OCR) and html2canvas (copy as image) are loaded from a CDN on first use.

## v2.12 changes

- Auto-Assigner has two columns (tickets to work on, and Done), with Rule Matched / No Rule Match switching and a Refresh button. The full list is in the in-app changelog (gear → Changelog).
- Staff Directory is now Agent Directory. Daily Movement members can be dragged into a new order.
- Renamed to SEPRO Helpdesk Manager.
- Rule Manager: Upload, Download and Add buttons wrap on phones instead of running off the screen.
- Demo mode strips sit at the top of the page and never cover the app; demo ticket links explain instead of opening a page that doesn't exist.

## Changes from the single-file v2.11 export

- Unbundled: the original file carried every script and font as gzip+base64 text and rebuilt the page in the browser on each load. Now they are normal cacheable files, so the page loads with no unpacking step, and the duplicate self-download of the page is gone.
- No flash of raw template markup and no console errors during load; fonts are preloaded.
- Auto-Assigner: a slow cycle can no longer overlap the next one; stopping Auto mid-cycle stops before changes are applied; an error in a cycle no longer leaves it stuck on "busy"; a manual Apply can't run at the same time as an auto Apply.
- Freshdesk domain is cleaned up when saved (`https://sepro.freshdesk.com/` → `sepro.freshdesk.com`), and the API key is trimmed.
- Read-only API calls retry once on a network blip and on 502/503/504.
- Fixed a typo in the seeded SLA trend data (Event Reviewer, 8 Jan 2026: `82.711` → `82.71`).
