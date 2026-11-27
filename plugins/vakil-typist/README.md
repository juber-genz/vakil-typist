# Vakil Typist

Vakil Typist replaces the office typist for Indian advocates. Send Claude a photo of a handwritten draft, a marked-up printout, voice dictation or notes — in Marathi, Hindi or English — and get back a court-format PDF and Word file in the same chat: court margins, stamp-paper space on page 1, Devanagari numerals, "...२..." page numbers, blanks for dates to be filled by hand, signature blocks and correct Devanagari shaping. Revisions continue in the same chat ("1 नेमली, 2 ok"), and every PDF carries its own editable source, so a case can be continued later from the PDF alone.

## Use it

1. Turn on **Settings → Capabilities → Code execution and file creation** in Claude.
2. Create a project (for example "Vakil Typist") and paste the project instructions from `project-template/PROJECT-INSTRUCTIONS.md` of this repository, with your advocate profile.
3. In the Claude app on your phone, open the project, start one chat per case, attach photos or dictate, and send. Claude replies with the PDF, the Word file and a short numbered Check list (unclear handwriting with alternatives, missing facts). Answer by number to get the next version.

Commands: `/vakil-typist:draft`, `/vakil-typist:revise`, `/vakil-typist:review` (optional — just sending photos or dictation works too).

## What it contains

- Skill `vakil-typist`: the drafting workflow and a detailed drafting guide for Maharashtra trial-court practice (cause titles, applications, says, plaints, affidavits, notices, agreements, stock phrases and abbreviations, handwriting reading rules).
- `scripts/vt.cjs`: a self-contained document engine (Node.js) that Claude runs in its own code sandbox to make the PDF and Word files.
- Fonts: Noto Sans Devanagari, Noto Serif Devanagari and Liberation Serif (SIL Open Font License), unmodified.

## Data

The plugin has no server and sends nothing anywhere. Your photos, dictation and documents stay in your Claude conversation and Claude's code sandbox; the engine runs there. The plugin makes no network requests. Check every document before filing: you remain responsible for its contents.

## Licence

Code: MIT (see LICENSE). Fonts: SIL Open Font License 1.1 (see `skills/vakil-typist/assets/fonts/FONTS-LICENSE.txt`). Bundled libraries: see THIRD-PARTY-NOTICES.md.
