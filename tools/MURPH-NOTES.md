# Murph page — how Murph reads and writes (v100d)

The Murph page is the bridge between Kannan and Murph. Kannan writes for Murph on the left page (blue);
Murph writes for Kannan on the right page (black), including "Carried over from earlier days".

## Files (Dropbox app folder `/Apps/HeyMurphSync`)
| File | Who writes | Rule |
|---|---|---|
| `heymurph-data.json` | the app only | Murph **never** edits it. Murph reads a copy. Kannan's note (`d[date].km`) and his ticks/clears (`d[date].mx`) live inside it, written by the app. |
| `murph-notes/<YYYYMMDD-HHMMSS>-carry.json` | Murph | **Immutable, append-only.** Every run creates a NEW file. Existing files are never edited, overwritten or deleted. The app lists the folder, downloads files it has not seen, and merges them (de-duplicated by item id). |

### Notes file format
```json
{"v":1,"run":"2026-12-12T19:50:00+05:30","by":"murph",
 "days":{"2026-12-12":{"notes":[{"id":"n1a2b3c4","ts":1797086000000,"t":"free text from Murph"}],
                        "carried":[{"id":"c0123456789","src":"2026-12-08","sec":"Top 3 priorities","t":"line text","kind":"open"}]}},
 "acks":{"2026-12-11":{"h":"<textHash of Kannan's note>","ts":1797086000000}}}
```
* `carried.id` = `c` + first 10 hex of sha1(normalised text) — stable, so one line is carried once and a tick/clear (stored by the app as `d[date].mx[id]`) closes it for good.
* `acks` marks Kannan → Murph notes as read (the app then shows "✓ Murph has read this"). `h` = FNV-1a hash (same function in the app and script).

## Routine run (no browser) — script `tools/murph_carry.py` (copy: `/home/box/agent-data/murph-carry/murph_carry.py`)
1. **Read** (Dropbox connector, read-only): `download_link` for `/Apps/HeyMurphSync/heymurph-data.json`, `curl` it to a scratch file;
   `list_folder /Apps/HeyMurphSync/murph-notes` and `download_link` + `curl` each file into a scratch dir (the folder may not exist yet).
2. **Dry run:** `python3 murph_carry.py --data heymurph-data.json --notes-dir notes/ --today YYYY-MM-DD`
   (prints what would be added, what was skipped and why, and any unacknowledged Kannan → Murph notes).
3. **Write:** add `--apply --out-dir out/` (optionally `--note "text"` for a free note, `--ack YYYY-MM-DD` after Murph has handled Kannan's note). It writes ONE new file `out/<timestamp>-carry.json` (nothing if there is nothing to add).
4. **Upload as a NEW file** with the connector: `create_folder /Apps/HeyMurphSync/murph-notes` (first time only), then `create_file` with path `/Apps/HeyMurphSync/murph-notes/<name>.json` and the file's text. `create_file` refuses to overwrite (ALREADY_EXISTS), which is exactly the guarantee wanted.
5. Direct API alternative (token in `HM_DROPBOX_TOKEN`, never in the repo): `python3 murph_carry.py --dropbox [--root /Apps/HeyMurphSync]` does 1–4 itself (upload uses mode `add`, no autorename).

## What counts as pending
Earlier-day lines that are written but not ticked: Today's tasks, Top 3, Calls and emails, Pending, Notes for tomorrow (its tick is the "From yesterday" tick on the next day), and the DC, PDC, Overdue, Necessary, Quick Wins and Thankless pages (Focus List has no ticks, skipped) — plus Kannan → Murph notes not acknowledged.
Skipped: anything already carried into today, ticked/cleared on the Murph page, open on today's own page, or ticked done elsewhere under the same text.
Task-page lines have no date of their own: "from" shows the page's last-edited date.

## Limits
* Matching is by normalised text, so a typo or reworded duplicate ("Raichr Claim" vs "Raichur claim") is treated as a different line — Kannan clears it with ×.
* A cleared/ticked line with exactly the same text is not re-carried later, even if Kannan writes it again.
* The app reads `murph-notes` when it syncs (open/refresh) and when the Murph page opens (at most every 30 s).

## v100e rule (12 Dec 2026)
Kannan: only yesterday and earlier pending. Carried items come only from DAY pages dated before the Murph page's date
(Today's tasks, Top 3, Calls and emails, Notes for tomorrow, Pending). Task-page lines (DC, PDC, Overdue, Necessary, QW,
Thankless) and anything dated today or later are never carried. The app hides such entries already present in older notes
files on display; those files are left untouched.

## v100f additions (12 Dec 2026) — still format v1, still new immutable files only
```json
{"v":1,"run":"...","by":"murph",
 "days":{"2026-11-02":{"visits":[{"id":"v<sha1 of date|text>","t":"HL Mando Automotive, Phoenix Medical Devices (Sriperumbudur)"}]}},
 "done":[{"date":"2026-12-11","sec":"pend","t":"Raichur claim"}]}
```
* **`days[date].visits`** — lines for ANY day. The app shows them in Murph's black ink as a small "Visits (from intranet)" block on that Day page, as black customer lines on the Calendar month cell (a dot marks every day with visits; a line identical to his own Day log entry is not repeated) and in a scrollable "Visits (from intranet)" list on the month page. Nothing about visits appears on the Murph page. Ids are `v` + sha1(date|text)[:10], so re-running adds nothing.
* **`done`** — marks one day-page line done: `date`, `sec` (`tdy` Today's tasks, `pri` Top 3, `calls`, `pend`, `ev`) and the line text (case/space-insensitive). After the app's next sync it ticks that line in its own data (once; a marker `d[date].mx["d…"]` lets Kannan untick later), and the script and the Murph page treat the line as done, so it is never carried. Murph never edits `heymurph-data.json`.
* Script: `murph_carry.py --visits-file visits.json --done-file done.json --apply --out-dir out/` (visits.json = `{"YYYY-MM-DD":"text" or ["text",...]}`, done.json = `[{"date","sec","t"}]`); both go into the same single new file, and lines already present in existing notes files are skipped.
* Kannan's own Day log entry (Customer field) is not touched; the intranet list is shown beside it.

## v100g (13 Dec 2026) — Journal, Inbox, Archive
- The day pages no longer show Calls and emails, Notes, Notes for tomorrow. The data is NOT deleted: it stays in `meta.book.d[date].calls / notes / tmr` and is shown read-only on the new Archive page.
- New Journal entries are stored as `meta.book.d[date].jl[] = {id, t, at, ed?}` (`at` = created, ISO with +05:30; `ed` = edited). The old single-text `jnl` is kept and shown without a time.
- Journal entries are plain text, never tasks: `murph_carry.py` never reads `jl`/`jnl` (script logic unchanged), the Inbox and the Murph page never list them.
- The small Inbox on the day page lists earlier-day unticked items (same sources as the carry-over). Visits never go in it.
