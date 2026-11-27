# Vakil Typist on Claude — setup and daily-use guide

This guide sets up Vakil Typist so that, after a one-time setup on a laptop, all the work happens in the **Claude app on your phone**. You send a photo or a dictation, and you get back a court-format PDF and Word file. Revisions happen in the same chat.

---

## 0. What you are setting up

| Piece | What it is | Where it lives |
|---|---|---|
| **Plugin "Vakil Typist"** | A skill (the drafting rules and workflow) plus a document engine and fonts. Claude runs the engine inside its own code sandbox to make the PDF and Word files. | Your Claude account. It works in chat on the phone, the web and the desktop app. |
| **Project "Vakil Typist"** | Your instructions: advocate profile, office rules and handwriting notes. Each case is one chat inside it. | Your Claude account. |
| ~~Connector / server~~ | **Not needed.** Nothing is hosted, nothing to pay for, and no client data leaves Claude. | — |

How a case flows:

1. **Phone:** open the project, start a new chat, attach photos or dictate, and send.
2. **Claude:** reads the draft and writes the document. The engine makes `title_v1.pdf` and `title_v1.docx`.
3. **Phone:** open or download the PDF, then answer the numbered **Check** list ("1 नेमली, 2 ok").
4. **Claude:** returns `v2` with the changes, and so on until the document is final.

Every PDF carries its own editable source inside it. You can continue any case later, in any chat, by uploading the last PDF.

---

## 1. What you need

- A **Claude Pro or Max plan** (Team and Enterprise also work). Anthropic's plugin directory is listed on paid plans, and the free plan has tight usage limits.
- A **laptop or desktop with a web browser**, used once for setup and occasionally to update office rules.
- The **Claude app** on Android or iPhone, signed in with the same account.
- *(Only for the public route, section 5)* a free **GitHub** account.

---

## 2. One-time setup on the laptop (about 15 minutes)

### Step 1 — Turn on code execution

1. Open **claude.ai**, then go to **Settings → Capabilities**.
2. Switch on **Code execution and file creation**.

The engine runs there. Without it, Claude cannot make files.
On Team or Enterprise plans, an Owner must allow code execution and skills for the organisation.

### Step 2 — Install the plugin (choose A or B)

**A. Upload the zip.** This is fastest and private, and fine for you alone.
1. Go to **Customize → Plugins → Add → Upload plugin**.
2. Choose **`vakil-typist-plugin.zip`**.
3. Open **Vakil Typist** in the list and check that it is **enabled**.

**B. From your GitHub marketplace.** This is the public route, and everyone gets updates automatically.
1. Publish the repository first (section 5).
2. Go to **Customize → Plugins → Add → Add marketplace** and type `your-github-username/vakil-typist`.
3. Under **Discover**, select **Vakil Typist** and click **Add**.
4. Switch on **Sync automatically** for that marketplace.

**Check:** **Customize → Skills** lists **vakil-typist** (from the Vakil Typist plugin) and it is switched on.

### Step 3 — Create the project

1. Go to **Projects → + New project**, name it **Vakil Typist**, and create it.
2. Click **Set project instructions**.
3. Paste the contents of **`MY-PROJECT-INSTRUCTIONS.txt`**. It is the template with your handwriting notes already added.
4. Fill in the **ADVOCATE PROFILE** lines and click **Save**:
   - your name in Marathi, as it should appear under "…तर्फे वकील";
   - your name in English;
   - enrolment number, office address, phone and e-mail;
   - your usual courts.
5. *(Optional)* Add one or two of your office's typed court papers to the project knowledge (**+ → upload**), for example the Ichalkaranji plaint sample. Claude uses them as a format reference. Keep unnecessary client data out of project knowledge.
6. Star the project so it appears at the top on the phone.

### Step 4 — Test on the laptop

1. In the project, start a new chat and type: **`Run the Vakil Typist self-test`**.
   Claude runs the engine's `selftest` and reports `ok: true`.
2. In a new chat, attach a photo of a short handwritten application and send it with no text. You should get:
   - a PDF and a Word file, `…_v1.pdf` and `…_v1.docx`;
   - one line saying what was made (type, court, pages, paper);
   - a short numbered **Check** list.
3. Reply `1 ok` (or correct a reading). You should get `v2`.

### Step 5 — Phone

1. Install or update the **Claude** app and sign in with the same account.
2. Go to **Projects → Vakil Typist**. Your project instructions apply to every chat in it.

The plugin is already on your account, so there is nothing to install on the phone.

---

## 3. Daily use on the phone

| You want to… | Do this in the Vakil Typist project |
|---|---|
| Type a new handwritten draft | **New chat** → 📎 camera or gallery → photos of all pages → Send (text optional) |
| Dictate a new document | **New chat** → tap the 🎤 mic → speak in Marathi, Hindi or English, pausing and correcting as you go ("नाही नाही, वय ५९") → Send. You can send several voice messages. |
| Mix both | Photos plus dictation in the same chat, e.g. "हा अर्ज टाईप करा, पॅरा २ मध्ये तारीख २९/९ टाका" |
| Answer the Check list | Reply by number: `1 नेमली, 2 ok, 3 वय ५४` (typed or dictated) |
| Correct a printout | Print the PDF, mark it with a pen, photograph the pages, send them in the **same chat** with "apply corrections" |
| Change layout | "left margin 5.5", "leave stamp space on page 1", "keep it to one page", "use legal paper" |
| Senior-advocate check | "review" or `/vakil-typist:review` gives numbered findings without a rewrite; then "apply 1, 3" |
| Translate | "English translation please" gives a separate PDF and Word file |
| Continue an old case | Any chat → upload the last Vakil Typist **PDF** → "continue: …". The PDF holds the editable source, the Check list and the case memory. |
| You edited the Word file yourself | Upload the edited .docx in the case chat. Claude continues from your edits. |
| Several drafts photographed together | Claude types the main one and lists the others under *Other documents found*. Reply "next", or better, start one chat per case. |

**Opening the files:** tap the PDF card to view it. Use **Share** to send it on WhatsApp, Drive or a printer. The Word file opens in Word or Google Docs (fonts are embedded). For filing, use the PDF.

**Slash commands (optional):** type `/` in the message box and pick:
- `vakil-typist:draft`
- `vakil-typist:revise`
- `vakil-typist:review`

Sending photos or dictation without a command works the same.

**What Claude will not do on its own:**
- add parts your handwritten draft doesn't have (exhibit number, party ages and addresses, headings, numbering);
- drop parts it has;
- print English notes inside the document. A missing fact prints as a blank line ________ and is asked about in the Check list.

---

## 4. Teaching it your office (self-learning)

1. When a reply ends with **"Office rule? …"**, copy that line.
2. On the laptop (claude.ai), open **Project → Vakil Typist → instructions**.
3. Paste the line under **OFFICE RULES**, or under **HANDWRITING NOTES** for misread words, and click **Save**.

From then on every chat in the project follows it.

Examples:
- `Affidavits: preset plain_a4, left=4`
- `Handwriting: my «नेमली» was read as «मोजणी» — read such words as नेमली.`
- `Always write "विरुध्द", not "विरुद्ध".`
- `Plaints: add list of documents (O.VII R.14) after the verification.`

The project also has its own **memory**, which Claude keeps automatically when memory is on. The project instructions are still the reliable place for rules: they are applied in every chat, every time.

**Your own office fonts:** upload the .ttf files in a chat and say "use these fonts for all my documents". Claude passes them to the engine. Add the Office rule it suggests.

---

## 5. Publishing as a public plugin (GitHub marketplace)

### 5.1 Create the repository

1. Sign in at **github.com**. Click **+ → New repository**, name it **`vakil-typist`**, choose **Public**, and click **Create repository**.
2. Unzip **`vakil-typist-marketplace.zip`** on the laptop.
3. *(Optional)* Change `"owner": { "name": … }` in `.claude-plugin/marketplace.json` and `"author"` in `plugins/vakil-typist/.claude-plugin/plugin.json` to your name. In both `README.md` files, replace `YOUR-GITHUB-USERNAME` with your username.
4. Put the files on GitHub. **Important:** the folders `.claude-plugin` start with a dot. Macs hide them (press **Cmd + Shift + .** to show them), and the browser uploader can skip them. Use one of these instead:
   - **GitHub Desktop** (no typing):
     1. Install GitHub Desktop and sign in.
     2. Go to **File → Clone repository**, pick `vakil-typist`, and choose a folder.
     3. Copy *everything* from the unzipped folder, including the hidden `.claude-plugin`, `.gitignore` and `plugins/…/.claude-plugin`, into the cloned folder.
     4. Type the summary "Vakil Typist 1.5.0", click **Commit to main**, then **Push origin**.
   - **Terminal**, from inside the unzipped folder:
     ```
     git init
     git add -A
     git commit -m "Vakil Typist 1.5.0"
     git branch -M main
     git remote add origin https://github.com/YOUR-GITHUB-USERNAME/vakil-typist.git
     git push -u origin main
     ```
5. On github.com, check that `.claude-plugin/marketplace.json` and `plugins/vakil-typist/.claude-plugin/plugin.json` are visible in the repository.

### 5.2 Install from it (you, friends, anyone)

- **claude.ai:** go to **Customize → Plugins → Add → Add marketplace**, enter `YOUR-GITHUB-USERNAME/vakil-typist`, and add **Vakil Typist**.
- **Claude Code:** run `/plugin marketplace add YOUR-GITHUB-USERNAME/vakil-typist`, then `/plugin install vakil-typist@vakil-typist`.

### 5.3 Releasing an update

1. Change the files (to rebuild the engine, see `engine/README.md`).
2. Raise `version` in **both** `plugins/vakil-typist/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`, e.g. `1.5.0` → `1.5.1`.
3. Commit and push.
4. Users who switched on **Sync automatically** get it without doing anything. Others click **Check for updates** in **Customize → Plugins**.

### 5.4 Submitting to Anthropic's plugin directory (optional)

This lets any Pro, Max, Team or Enterprise user find it under **Customize → Plugins → Discover**.

1. Make sure the plugin has a README of at least 40 words that says what it does, how to use it and what data it sends, plus a licence. Both are already included.
2. If you have Claude Code, run `claude plugin validate ./plugins/vakil-typist`. It should print `✔ Validation passed`.
3. Open the **developer portal** at **claude.ai/directory/manage**, submit the plugin from your GitHub repository, and press **Validate**.
4. Anthropic runs automated validation and a security scan, and a person reviews a new listing before it goes live.

On Team and Enterprise plans, only an Owner can submit.

---

## 6. Giving it to another advocate

Send them:
- the marketplace name (`YOUR-GITHUB-USERNAME/vakil-typist`), or the plugin zip;
- `project-template/PROJECT-INSTRUCTIONS.md`.

They follow section 2 with their own profile. Their cases stay in their own Claude account. Nothing is shared between offices.

---

## 7. Privacy and professional responsibility

- There is no server. The engine runs in Claude's sandbox for your own conversation. The plugin makes no network requests.
- In **Settings → Privacy**, choose whether your chats may be used to improve Claude, as you prefer for client work.
- Claude can misread handwriting. Every uncertain word is listed in the **Check** list, so read the final PDF before filing and verify every citation and section number.

---

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| Claude answers in text but makes no files | Turn on **Settings → Capabilities → Code execution and file creation**, then start a new chat |
| Claude doesn't use Vakil Typist | Check the switches in **Customize → Plugins** and **Customize → Skills**. Make sure the project instructions start with "Use the vakil-typist skill for EVERY message". Or type `/vakil-typist:draft` |
| Upload says `plugin.json must be at .claude-plugin/plugin.json…` | Upload **vakil-typist-plugin.zip** (the plugin folder), not the marketplace zip |
| Marketplace can't be added | The repository must be public, and `.claude-plugin/marketplace.json` must be at its top level (see 5.1, hidden folders) |
| A word is misread again and again | Answer the Check item, then add the suggested HANDWRITING NOTES line to the project instructions |
| The layout is wrong for one kind of paper | Say it once ("affidavits: left margin 4"), then save the Office rule line Claude suggests |
| Word on the phone shows a different font | Use the PDF for filing. Word for Android sometimes ignores embedded fonts; the PDF always has them |
| The self-test fails | Send Claude the error text, or open an issue on the GitHub repository |

---

## 9. Reference

**Paper presets** (say "use preset court_app", or let Claude choose):

| Preset | Used for |
|---|---|
| `court_app` | applications, says, pursis and lists in a pending case (court margins, no stamp space) |
| `court_sample` | plaints and suits (office style, 6.5 cm stamp space on page 1, "...२..." page numbers) |
| `court_bhc` | High Court A4 (mirror margins) |
| `court_legal` | legal or foolscap court paper |
| `efiling` | e-filing PDF |
| `plain_a4` | affidavits and declarations |
| `stamp_legal` | stamp paper |
| `franking_a4` | franking or e-SBTR |
| `notice_a4` | notices and letters |

**Layout words you can use:**
- left, right, top or bottom margin;
- stamp space;
- line spacing;
- font size (court standard 14);
- page numbers ("...२..." at the top or "- 2 -" at the bottom);
- paper (A4 / Legal);
- Devanagari or English numerals.

**Engine commands** (Claude runs these, you don't need to):
`render`, `check`, `extract`, `presets`, `selftest`. See `plugins/vakil-typist/skills/vakil-typist/SKILL.md`.
