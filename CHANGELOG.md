# Changelog

## v1.2, 2026-12-01

**The attendance sheet is the actual boots on ground.**

*Reader (`Manpower Attendance.xlsx`, sheet "Manpower"):*
- Reads the new layout:
  - "A/B/C SHIFT DAYS" are day shift; the "B/C SHIFT" sections after them are nights.
  - "Instrumentation A/B/C shift" (CELCO) is counted as boots on ground, on nights when the name says "night shift".
  - Office staff and site superintendents stay out.
- More notes read correctly:
  - "Orientation." counts as orientation.
  - "Missed orientation", missed bus, vehicle problems, funeral, medical, IBEW training, turnover and LOA count as absent (Scheduled off).
  - Rotation days off are still not counted.

*Which numbers win:*
- Attendance replaces foreman / PF / hand-entered counts for every shift it has filled in. A shift counts as filled in when it reaches half its usual size.
- Shifts the sheet hasn't filled in yet keep the foreman numbers until it does. Older timesheets still don't replace hand-entered counts.

*Screens:*
- The planner log marks each day as "attendance" or "foreman / hand-entered".
- "Upload timesheet…" is now "Upload attendance…".
- The entry form says a correction on an attendance day will be replaced at the next upload, so fix the sheet.

*Live data:*
- Applied Dec 1 to the live counts: 38 shift entries changed for Nov 9–28.
- Nov 9–19 moved by 0–3 people a day; Nov 20–27 by +1 to +15, mostly CELCO and orientation.

*Online:*
- Artifact version `1796166497-1280`.

*Tools:*
- `tools/ts_compare.js`: attendance vs tracker, day by day.
- `tools/att_layout.js`: section layout of an attendance sheet.
- `tools/apply_attendance.js`: merges an attendance sheet into a counts document with the tracker's own logic.

## v1.1, 2026-12-01

**Schedule alignment tab.** New tab next to the Dashboard. For the client's request to show Harrison's execution plan, manpower and forecast against the RKM construction-complete and Pre-Ops milestones.

*Milestones:*
- Every milestone still ahead in an area with open Harrison work, rated by schedule float: late (below 0), at risk (3 days or less), on track.
- The Harrison activities driving each milestone (same area, float within 1 day of the milestone's).

*Manpower forecast:*
- Week by week: calendar crews on the schedule's dates against the crew on site plus people booked to start.
- Also shown by CWA.

*Discrepancies:*
- Open activities with no crew in the calendar.
- Calendar tasks that aren't in the schedule.
- Late starts and missing IWP numbers.
- % complete that differs from a newer daily update.

*Vendor-led:*
- Activities with an R-Elec-Vend resource, listed separately.

*Concerns and mitigations register:*
- Editors edit it online; rows marked "Internal" are hidden from the client.
- First draft written from the Nov 30 schedule.

*PDF:*
- Two new pages: "Schedule alignment" (with the manpower chart) and "Concerns and mitigations".

**Schedule reader**
- Reads RKM's master schedule: the sheet "All with Subsys (NovXX)".
- Harrison scope comes from the R-ELEC Resource IDs. Vendor-led activities are flagged, and sub-systems are read.
- The data date comes from the file name (…-U261130 = Nov 30).
- The schedule has no crew sizes, so each activity takes its crew from the manpower calendar.

**Online**
- Published as artifact version `1796164500-8f97`.
- The master schedule is stored packed (152 KB instead of 338 KB) to stay under the 256 KB limit per document.
- The register is a new Editor-only document, `tracker/alignment`.

**Tools**
- `tools/sch_check.js`: reads a schedule with the tracker's parser and shows what it keeps and the packed size.
- `tools/embed_sch.js`: saves a schedule into the local tracker.
- `tools/put_block.js`: re-inserts a marked code block.
- `patches/`: the v1.1 changes.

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
