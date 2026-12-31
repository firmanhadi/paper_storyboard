# Paper Storyboard

A local-first app for macOS (Windows in preview) for **constructing the draft of a scientific paper** the way you once did with print-outs and scissors: **Cut, Arrange, Join, Read**.

Each card is one paragraph. Each slip is a piece of evidence (source, result, idea, or analysis). The board makes the transitions (*bridges*) between sentences and paragraphs visible so you can repair them before moving your draft into **Quarto** for reproducible code, figures, and final publication rendering.

## Download

Grab the latest installer from [Releases](https://github.com/firmanhadi/paper_storyboard/releases):

- **Apple Silicon (M1/M2/M3/M4):** `Paper-Storyboard-0.6.0-arm64.dmg`
- **Intel Mac:** `Paper-Storyboard-0.6.0-x64.dmg`
- **Windows 10/11, 64-bit (preview):** `Paper-Storyboard-Setup-0.6.0-x64.exe`

### First-time opening on macOS
Because this release is not yet Apple-notarized, macOS Gatekeeper may block it on first launch:
1. Drag **Paper Storyboard** into **Applications**.
2. Try opening it once, then go to **System Settings → Privacy & Security**, scroll down, and click **Open Anyway**.

## Windows (preview)

The Windows installer is new and has had little testing on real PCs; please report problems. Because it is not signed, Windows SmartScreen shows "Windows protected your PC" on first run: click **More info**, then **Run anyway**.

Without the app, install [Node.js](https://nodejs.org/) and double-click `Start storyboard.cmd`; online AI keys can only be saved in the installed app.

## Key Features

- **Cut & Capture:** Paste text or screenshots anywhere to create slips; snip long excerpts sentence by sentence, strike out what you don't need, and keep the rest with references and page numbers.
- **Zotero Integration:** Read directly from your local Zotero desktop app (My Library, collections, group libraries, and PDF highlights with separate personal notes).
- **Understand (Socratic questions about your sources):** Pick a source and answer one question at a time: its point, its evidence, its assumptions, its limits, its use in your paper, and finally the whole source again from memory. You are asked, never told. With an AI, the questions follow your answers and point to a passage to read again; without one, a fixed set of questions still works, in English or Indonesian. Numbers that are not in the source text and copied wording are flagged, and any answer can be kept as a slip.
- **Arrange:** Drag slips onto paragraph cards, reorder sections, or switch to **Compact cards**.
- **Take a draft apart (reverse-engineer a manuscript):** Paste a draft or open a `.docx`, `.md`, `.qmd` or `.txt` file. Each paragraph becomes a card; the sources it cites, the numbers it reports and its gap/aim sentence become its slips; the job of each paragraph and its bridge are guessed; and the reference list is cross-checked against the citations (author-year, numbered `[3]`, and Quarto `[@key]` styles). Runs on your computer with no AI. Optionally, the AI names the point of each paragraph.
- **Sources and PDFs:** Add papers by DOI (metadata from Crossref or DataCite), find the DOI of a printed reference, and collect **open-access** PDFs into `~/PaperStoryboard/pdfs` (arXiv, OpenAlex/Unpaywall data, Europe PMC, publisher links). Paywalled articles open on the publisher page in your browser; nothing is bypassed.
- **Desk (Write with Both Edges in Sight):** Edit one paragraph framed between the last sentence of the paragraph before and the first sentence of the one after.
- **Language & Cohesion Checks (English & Bahasa Indonesia):**
  - "Known, then new" sentence and paragraph bridge checks (`Holds`, `Check`, `Hard cut`), plus per-paper **Word groups (synonyms)**.
  - Flags unbacked numbers, missing citations, verbatim 7+ word overlap, long sentences, repeated openers, standalone *"This"* / *"Ini"*, and common academic English and Indonesian (EYD V / KBBI) grammar slips.
  - Quarto-aware checks for `[@citekey]` and `@fig-` / `@tbl-` / `@eq-` cross-references.
- **Handoff to Quarto:** Export **Quarto draft (`.qmd`)** (YAML frontmatter, `lang: id` when in Indonesian, `[@citekey]` citations, and figure-chunk placeholders) alongside **BibTeX (`.bib`)** and plain Markdown.
- **Safe Local Storage:** Papers save automatically in `~/PaperStoryboard` with daily backups and restore/duplicate/delete controls in **My papers…**.

## Privacy & AI Options

Unpublished data stays on your computer by default. Every new paper starts local:

| Mode | Where text goes | Requirement |
|---|---|---|
| **On this computer (default)** | Nowhere | [Ollama](https://ollama.com/) (`127.0.0.1:11434`) or [LM Studio](https://lmstudio.ai/) (`127.0.0.1:1234`) — cloud Ollama models are skipped |
| **Copy & paste (Claude subscription, claude.ai, …)** | Only what you paste yourself | Claude Desktop app, `claude.ai`, or any chat subscription — paste replies back for inline word diffs and number/citation drift checks |
| **Claude API / ChatGPT API / Qwen API / DeepSeek Flash** | Selected provider only | Your own API key (macOS: stored in the Keychain, never in a file; Windows: encrypted for your Windows account) |

AI always proposes and never auto-edits your paragraph; grammar and bridge suggestions include an inline word-level diff and number/citation drift warnings.

**Paper lookups** are the only other thing that goes online, and only when you press a lookup button. They send the DOI of a published paper (or its printed reference, if the DOI is missing) to Crossref, DataCite, OpenAlex and Europe PMC, then fetch the PDF from where it lies. No name, email, cookie or text from your own paper is sent.

## Development & Building from Source

Requires Node.js (20+).

```bash
npm install
npm test          # Run unit and integration tests
npm start         # Run local server and open in browser
npm run app       # Build arm64 and x64 .dmg installers into ~/Downloads
npm run app -- win  # Build the unsigned Windows x64 installer (.exe)
```

See [PLAN.md](PLAN.md) for architecture notes, security model, and design principles.

## License

- Code: [MIT](LICENSE)
- Bundled fonts: Nunito and Source Serif 4 under the SIL Open Font License (`app-files/licenses/`).
