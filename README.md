# Vakil Typist — plugin marketplace for Claude

Court-ready typing and drafting for Indian advocates in **Marathi, Hindi and English**.
Send Claude a photo of a handwritten draft, a marked-up printout, voice dictation or notes.
You get back a **court-format PDF and Word file** in the same chat, revised there too, and it works from the **Claude mobile app**.

This repository is a Claude plugin marketplace with one plugin, `vakil-typist`.

## Install

In claude.ai (web or desktop app):

1. Turn on **Settings → Capabilities → Code execution and file creation**.
2. Go to **Customize → Plugins → Add → Add marketplace**, enter `YOUR-GITHUB-USERNAME/vakil-typist`, and add **Vakil Typist**.
3. Create a project, and paste `project-template/PROJECT-INSTRUCTIONS.md` into **Set project instructions**. Fill in your advocate profile.
4. On your phone, open the project in the Claude app, start one chat per case, and send photos or dictation.

In Claude Code:

```
/plugin marketplace add YOUR-GITHUB-USERNAME/vakil-typist
/plugin install vakil-typist@vakil-typist
```

The full procedures are in [docs/SETUP-GUIDE.md](docs/SETUP-GUIDE.md): laptop setup, daily use on the phone, revisions, teaching it your office, publishing, updating and troubleshooting.

## What is where

```
.claude-plugin/marketplace.json        marketplace catalogue (one plugin)
plugins/vakil-typist/                  the plugin
  .claude-plugin/plugin.json           manifest (name, version, licence)
  skills/vakil-typist/SKILL.md         workflow Claude follows
  skills/vakil-typist/references/      drafting guide (Maharashtra practice, VT markup)
  skills/vakil-typist/scripts/vt.cjs   document engine (Node.js, self-contained)
  skills/vakil-typist/assets/          fonts (OFL) and the project-instructions template
  commands/                            /vakil-typist:draft, :revise, :review
project-template/                      instructions to paste into your Claude project
engine/                                source of vt.cjs (for maintainers)
docs/SETUP-GUIDE.md                    step-by-step guide
```

## Data and privacy

There is no server. The engine runs inside Claude's own code sandbox for your conversation.
The plugin makes no network requests and stores nothing outside your Claude account.
Always proofread before filing.

Licence: MIT (code). Fonts: SIL Open Font License 1.1.
