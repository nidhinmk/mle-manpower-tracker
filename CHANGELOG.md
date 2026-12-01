# Changelog

## v1.0, 2026-12-01

This is the first version under version control. It covers the tracker as built up to Nov 30, 2026.

**Local tracker (`Manpower_Tracker.html`)**

*Dashboard:*
- "Expected on site, on site and plan each day" chart.
- "Booked to start", counting people cleared with no date in the sheet as cleared from the start.
- Show or hide panes.

*Clearance pipeline:*
- "Awaiting MLE clearance" shown in red, with the days waiting.
- "Took the call" status.
- Client comments.

*Planned vs actual workers by area:*
- Taskwise manpower calendar.
- CWA actuals entry.
- Daily electrical update overlay.
- Planner changes.

*Schedule impact:*
- Crew needed vs crew available.
- Delay causes.

*Daily report (PDF):*
- Four pages.

*Saving:*
- Save failures say why: the file was moved, access wasn't allowed, or the file is open in Excel.
- `cwa_actuals.csv` is picked with an Open dialog, so it is never emptied.

**Online tracker (claude.ai)**
- Published as artifact version `1796081551-25f3`.
- Data is kept in the shared database, one document per part.
- Contributors save counts and actuals and upload the clearance sheet, daily update and timesheet. Editors also upload the schedule and calendar and make planner changes.
- The PDF report is made in the page (html-to-image and jsPDF) and saved as a download.
- Export counts and CWA actuals as CSV.
