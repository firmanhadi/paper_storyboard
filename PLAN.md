# Paper storyboard: plan

A board for writing a scientific paper the way you once did it with print-outs and scissors: cut, arrange, join, read. Each card is one paragraph. The board shows how each paragraph hands over to the next.

## Decided

- **Unpublished data stays on the computer unless you decide otherwise for that paper.** The AI on the computer (Ollama) is the default, and papers are saved as files there.
- **You choose the AI for each paper:** on this computer, copy & paste (Claude subscription / web), Claude API, ChatGPT, Qwen, or DeepSeek Flash.
- **It is a Mac app**, made to be shared.
- **References come from Zotero**, read directly from the Zotero app on the same computer. A paper can also be added by its DOI.
- **An existing draft can be taken apart** into the same cards and slips. This needs no AI and sends nothing.
- **Only open-access PDFs are collected.** A lookup sends the DOI of a published paper, never text from the paper you are writing.

## The idea

In the video storyboard, every card has a picture, a narration and a "Motion" line. A paper needs the same three things.

| Video storyboard | Paper storyboard |
|---|---|
| Picture | The evidence: slips cut from articles, results, ideas and analysis |
| Title and timing | What the paragraph claims, its job (gap, result, comparison…) and its length |
| Narration | The paragraph itself |
| Motion | **The bridge**: how this paragraph leads to the next one |

The bridge is the main point. Most tools help you collect references or correct sentences. This one makes the joints between sentences and paragraphs visible, so that you can repair them.

The rule behind it is the "known, then new" principle: a sentence is easy to follow when it starts with something the reader has just met and ends with what is new.

## Design

- **Look:** the blue board and white cards of your image. Slips look like cut paper with a folded corner. White is a source, red a result, yellow an idea, dark blue an analysis; each is also labelled in words.
- **Four views, in working order:** Cut, Understand, Arrange, Read.
- **The desk:** clicking a card opens one paragraph between the last sentence of the paragraph before and the first sentence of the one after. You always write with both edges in sight.
- **You stay the author:** the AI only proposes. The original wording of a source is always kept beside your own version.

## Functions

### 1. Capture and cut
- Paste a paragraph or a screenshot anywhere on the page; it becomes a slip. Pictures can also be dropped in.
- The AI reads the screenshot, then takes **only the key point** or **rephrases** it, as you choose. You edit the result by hand before saving.
- For a long text, use Cut: snip between sentences, strike out what you do not need, keep the rest as slips.
- Pick the reference from Zotero, or turn the highlights you made in the Zotero PDF reader into slips, with page numbers and your own notes.
- Each slip keeps its reference and page.

### 1b. Take an existing draft apart
File, **Take a draft apart**: paste the draft, or open a `.docx`, `.md`, `.qmd` or `.txt` file. A draft can also be dropped on the page.

- Each paragraph becomes a card, under its section heading.
- Each **source** the paragraph cites becomes a slip on that card, in your own sentence. All common forms are read: (Okoro and Lind, 2020), Park et al. (2019), [3], [4–6] and Quarto's `[@key]`.
- Each sentence that reports **a number or a figure** without a citation becomes a result slip. In an introduction it is marked "No source is cited for this number".
- The sentence that states the **gap, the aim, or what a result means** becomes an idea or analysis slip.
- The **job** of each paragraph and the **bridge** to the next one are guessed from the section and the wording. They are guesses: change them on the card.
- The **reference list** is matched to the citations. A report lists what is cited but not listed, and what is listed but never cited. Uncited entries go to the loose slips.
- **Name the paragraphs with AI** (optional) writes the point of each paragraph, in a few words, as its title. With an online AI it asks first, because it sends every paragraph.

Then use the board as for a new paper: read the bridges, move cards, and open Read with "First sentences only" to see whether the structure holds.

### 1c. Sources and PDFs
File, **Sources and PDFs**, or "Add by DOI, get PDFs" above the loose slips.

- **Add by DOI:** paste one or many DOIs, links, or a whole reference list. Each paper found becomes a reference and a loose source slip. Its abstract can be sent to Cut.
- **Get PDF:** looks for a free, legal copy and saves it in `PaperStoryboard/pdfs` in your home folder. It looks in this order: arXiv, the OpenAlex index (which holds Unpaywall's data), Europe PMC, the links the publisher registered, and the article's own page.
- **Find DOI and PDF:** for a reference without a DOI, Crossref is asked. Its answer is accepted only if author, year and title all agree.
- **Collect every open PDF** does this for all sources of the paper, for example after taking a draft apart.
- **No open copy:** "Publisher page" opens the article in your browser, where your library sign-in works. Paywalls are not bypassed.
- **Open PDF**, **Show in folder**, and "PDF of this source" on a slip. To highlight a PDF and turn the highlights into slips, drag it into Zotero.

### 1d. Understand a source
The **Understand** view, or "Understand" beside a source in Sources and PDFs. It uses the Socratic method: you are asked, and you find the answer in the text.

- Six steps for each source: the point, the evidence, the assumptions, the limits, your paper, and "say it again" from memory. At the end your last answer stands beside your first one.
- The text to talk about is what is on your slips from that source. You can add the abstract or paste more passages.
- **With an AI**, each question follows from your last answer. It may stay on a step for up to three answers. It is told never to give the answer and to judge only by the text shown. A passage it quotes is shown only if it really stands in that text.
- **Without an AI**, or with too little text, you get the standard questions and hints, in English or Indonesian. With copy & paste, one prompt starts the whole conversation in the Claude app.
- Your answers are checked for numbers that are not in the text and for copied wording.
- An answer can be kept as a slip, in your own words and with its reference. Questions and answers are saved with the paper.

### 2. Arrange
- Drag slips onto cards, cards into order, and sections up or down.
- Give each paragraph a job. The board says which kind of slip that job usually needs.
- Unused slips stay in the "Loose slips" tray.

### 3. Join
- Choose the relation to the next paragraph: and, but, so, because, for example, then, zooms out. Each is tied to the question in the reader's mind ("So what is wrong?").
- Every joint gets one of three results:
  - **Holds:** the new sentence picks up something known.
  - **Check:** the link comes late, "This" stands alone, or the planned "but" is not signalled.
  - **Hard cut:** nothing is carried over.
- Sentence openers and "words to pick up" help you repair a joint without AI.
- Move sentences up and down, or cut a paragraph in two.
- The AI can draft from the slips, fix grammar, or suggest a bridge sentence.

### 4. Check
- A number in the text that is on no slip (for example 84 typed for 48).
- A source on the card that is not cited.
- Seven or more words in a row copied from a source.
- Common grammar slips ("although … but", "the results shows"), long sentences, repeated openers.
- After any AI rewrite: numbers or citations that were added or lost.

### 5. Read
- The whole paper as running text, with the joints marked.
- "First sentences only": if these alone tell the story, the structure works.

## How to start it

1. Open the installer and drag **Paper Storyboard** to Applications.
2. The first time, macOS may refuse to open it, because the app is not yet registered with Apple. Open System Settings, Privacy & Security, scroll down and press **Open Anyway**. This is needed once.
3. The app checks whether the AI (Ollama) and Zotero are ready, and says what to do if not. You can write without them. The same screen is under Help, Set Up AI and Zotero.

Papers are saved in `PaperStoryboard` in your home folder, with one backup for each day you work. They are deliberately **not** saved in this project folder, because it is in Dropbox and would be uploaded.

For changing and testing the code, **Start storyboard.command** still opens the same board in your browser, without building the app. Both use the same saved papers.

## Building and publishing

`npm run app` builds two installers, for Apple silicon and Intel Macs, and puts them in Downloads. The build tools stay outside Dropbox.

| Step | Who can use it | What it needs |
|---|---|---|
| 1. Test it yourself | You | Nothing more |
| 2. Give it to a few colleagues | They press Open Anyway once | Nothing more |
| 3. Publish it | Anyone, without the warning | Apple Developer Program, 99 US dollars a year, for signing and Apple's check of the app |

Before step 3, decide:

- **The name.** Check that nobody else uses "Paper Storyboard" for similar software.
- **The licence.** Free and open source, free but closed, or paid. The fonts and libraries inside allow all three.
- **Where people get it.** A small website, or a code site such as GitHub.
- **Who answers questions**, and how often there are new versions. The app does not update itself yet.
- **Windows.** The app is for Macs only. The board would work on Windows, but keeping the keys would need new code.

## Choosing the AI

Press the **AI** button at the top. It always shows what the open paper uses, and turns yellow when that is an online service.

| Choice | Where your text goes | You need |
|---|---|---|
| On this computer (default) | Nowhere | Ollama (`127.0.0.1:11434`) or LM Studio (`127.0.0.1:1234`). Qwen and Gemma models work here too |
| Copy & paste (Claude subscription, claude.ai, …) | Only what you paste yourself | Claude Desktop app, claude.ai, or any chat subscription |
| Claude API | Anthropic | An API key from platform.claude.com |
| ChatGPT API | OpenAI | An API key from platform.openai.com |
| Qwen API, online | Alibaba Cloud | An API key from Model Studio, and its region |
| DeepSeek Flash, online | DeepSeek | An API key from platform.deepseek.com |

- The services charge for each use. A normal chat subscription does not include it.
- You can type another model name when a newer one comes out.
- For Claude, a second Claude model answers if a safety check declines a request by mistake.

## What protects unpublished data

- Every new paper, and every project file you open from someone else, starts on this computer. Undo cannot switch a paper to an online service.
- With an online AI, pasting sends nothing by itself unless you turn that on. Only the text or screenshot needed for the button you press is sent: a slip, or a paragraph with its slips and the paragraph before it.
- In Understand, pressing Answer sends the text of that source and your answers about it, and nothing else from your paper. With the AI on this computer nothing is sent.
- Taking a draft apart happens on this computer. Only "Name the paragraphs with AI" sends its text to the AI chosen for the paper, and with an online AI it asks first.
- All internet code is in one file, `online.js`. The browser page itself can reach nothing. `online.js` reaches two kinds of address:
  - the four AI services (Anthropic, OpenAI, Alibaba Cloud, DeepSeek), only for a paper set to one of them;
  - for a paper lookup that you start: Crossref, DataCite, OpenAlex and Europe PMC, and then the address where the PDF lies. It sends the DOI, or the printed reference when the DOI is missing. It sends no name, no email, no cookie and nothing you wrote.
- A PDF address may be any public https server. Addresses on this computer or its network, other ports and sign-in links are refused, and a file is kept only if it really is a PDF.
- API keys are kept in the macOS Keychain, not in this folder, because this folder is in Dropbox.
- Ollama can also offer models that run on its own servers. The storyboard skips them.
- Not covered: Zotero syncs your library if you have switched that on, and backup software may copy your home folder. Files you save yourself go to your Downloads folder.

## What is in the folder

| File | Content |
|---|---|
| `desktop.js` | The Mac app: window and menus |
| `build-app.js`, `app-files` | Builds the installers; icon and font licences |
| `Start storyboard.command` | Opens the board in the browser, for testing changes |
| `server.js` | Saves papers; connects to Ollama and Zotero |
| `online.js` | The only code that reaches the internet: the AI services and paper lookups; keeps the keys |
| `doi.js` | What a paper lookup asks for: the reference for a DOI, the DOI for a reference, the open-access PDF |
| `node_modules` | Anthropic's own library, needed for Claude. If missing, run `npm install` |
| `prototype/index.html`, `app.js` | The page: board, desk, cutting, Zotero panel |
| `prototype/flow.js` | The language checks, and the rules for taking a draft apart |
| `prototype/learn.js` | Understand: the questions, what the AI is asked, and what is accepted from its reply |
| `prototype/sample.js` | A sample paper; its city, numbers and references are invented |

Tests: `npm test`

## Limits to know

- **A model on your computer is weaker and slower than Claude.** Check its wording, and compare every number read from a screenshot with the picture.
- **The joint check matches words, not meaning.** You can add per-paper word groups (synonyms like "sinking, subsidence, settlement") and ask the AI to check a flagged bridge's meaning, though automatic checks remain word-based.
- **The AI in Understand can misjudge an answer**, above all a small model on your computer. The text of the source decides, not the AI.
- **The grammar list is short.** Full correction needs the model.
- **Zotero:** searches My Library, collections, and group libraries. Markdown export uses one plain author-year style; **Quarto draft (`.qmd`)** (with YAML frontmatter, `[@citekey]` citations, and figure chunk placeholders) and **BibTeX (`.bib`)** exports hand off directly into Quarto for reproducible manuscript assembly and rendering.
- **Taking a draft apart follows rules, not meaning.** A place name before a year, such as "(Jakarta, 2019)", is taken for a citation and then reported as missing from the reference list. A reference list pasted with broken lines can be split wrongly. Tables, footnotes and text boxes of a Word file are left out. Old `.doc`, PDF and LaTeX files are not read.
- **Many papers have no open copy.** In a trial with one article each, copies were collected from PLOS, MDPI, arXiv, an Undip e-journal, and university or arXiv copies of an Elsevier and a Nature article. The sites of IEEE, Springer and Taylor & Francis turned the program away. A PDF of 5 MB takes about a minute on a slow line.
- **A PDF is saved, not read.** This also holds for Understand: it knows only the passages on your slips, the abstract, and what you paste. To cut from it, copy the passage in your PDF reader and paste it, or highlight it in Zotero.
- **Languages:** supports **English** and **Bahasa Indonesia** per paper (word-family stemming, connectors, standalone-pointer checks, academic grammar/KBBI checks, sentence openers, Zotero `dan`/`dkk.` citations, AI prompts, and `lang: id` in Quarto exports).

## Next steps

1. **Try it on one real introduction.** Note which joint warnings are wrong and whether the model's rewording is good enough. This decides the rest.
2. **Handoff to Quarto:** use Paper Storyboard to construct the argument and draft, then export `.qmd` + `.bib` into a Quarto project for executable code chunks, figures, tables, and final journal rendering.
3. **Publishing**, after a few colleagues have used it. See "Building and publishing".
