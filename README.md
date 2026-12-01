# Site Manpower Tracker (HVC MLE – Electrical)

Harrison Industrial's daily manpower tracker:
- boots-on-ground counts;
- the MLE clearance pipeline;
- planned vs actual workers by area;
- schedule impact.

There are two versions:

| Version | Where it runs | Where its data lives |
|---|---|---|
| Local | `Manpower_Tracker.html`, opened from the `Manpower_1` folder in Edge or Chrome | CSV files, plus a copy saved inside the HTML |
| Online | A claude.ai artifact | The artifact's shared database |

**This repository holds code only.** The live tracker carries project data inside it, so `tools/sync_code.js` copies it here with that data removed. `.gitignore` blocks every data file (`.xlsx`, `.csv`, `.pdf`, `.json`).

## Layout

| Path | What it is |
|---|---|
| `Manpower_Tracker.html` | The tracker, code only (its saved-data block is `null`) |
| `cloud/cloud_module.js` | The online storage layer: database, uploads, PDF, access levels |
| `cloud/make_cloud.js` | Builds the online page from the tracker plus the cloud module |
| `cloud/make_seed.js` | Splits a tracker's saved data into one JSON file per database document |
| `cloud/Manpower_Tracker_cloud.html` | The built online page; this is what gets published |
| `tools/` | Sync, local test server, a stand-in database for testing, Excel and clearance checks |
| `guides/` | Sources of the how-to guides; they print to PDF with Edge |
| `CHANGELOG.md` | What changed, and which claude.ai version it went out as |

## Making a change

1. Back up the live tracker into `Manpower_1\bkp`, then change it.
2. From this folder, run `node tools/sync_code.js`. It refreshes the code-only copy and rebuilds the online page.
3. Test locally with `tools/make_cloud_test.js` and `tools/serve.js`. The test page uses a stand-in database seeded from `cloud/make_seed.js` output; the seed files are never committed.
4. Commit, and add a line to `CHANGELOG.md`.
5. Publish `cloud/Manpower_Tracker_cloud.html` to the same claude.ai link. Write the version id it returns into the changelog. Tag bigger releases (`v1.1`, `v1.2`, …).
