# 🌉 HaqSetu

### A multilingual guide for students with a stalled MahaDBT scholarship payment

![Param 2 Embedding](readme-assets/model.svg) ![Python 3.10+](readme-assets/python.svg) ![28 MahaDBT issues](readme-assets/issues.svg) ![24 language options](readme-assets/languages.svg)

**[Try HaqSetu](https://haq-setu-theta.vercel.app/) · [Judge dashboard](https://haq-setu-theta.vercel.app/#judge) · [Evaluation data](haqsetu-v5/evaluation/v6_2/) · [Run locally](#quick-start)**

Team **ChilliChicken** · Spandan and Souvik · BharatGen Embeddathon 2026 · Techfest, IIT Bombay

---

## 🌏 Overview

A student sees “KYC pending” on the scholarship portal. Should they ask their college or visit their bank? **What should they ask when they get there?**

HaqSetu helps students describe the problem in their own words, check possible matches against the portal and prepare for that conversation. It covers **28 payment issues** drawn from [48 MahaDBT FAQ rows](haqsetu-v5/extra/sources.md).

- 🏦 **Bank** — distinguish a frozen account from a dormant one or a missing Aadhaar mapping.
- 🎓 **College** — identify registration and application issues to raise with the institute.
- 🪪 **Profile** — find the field to check when a portal entry fails validation.
- 🗂️ **Pocket Pass** — take a printable question to the counter in the staff member’s language.

> **Try it in Kannada** — Copy `ನನ್ನ ಬ್ಯಾಂಕ್ ಖಾತೆ ಫ್ರೀಜ್ ಆಗಿದೆ` (“My bank account is frozen”) into the [student guide](https://haq-setu-theta.vercel.app/). In our live check, Param 2 ranked **Frozen account** first. Keyword search returned no match.

## 📸 Prototype walkthrough

| # | Screen | What to look for |
|---|---|---|
| 01 | [Student guide](#student-guide) | Search in your own words or browse by symptom |
| 02 | [Status confirmation](#status-confirmation) | Compare the suggested issues with the portal message |
| 03 | [Resolution plan](#resolution-plan) | See whom to contact and what to prepare |
| 04 | [Bilingual Pocket Pass](#bilingual-pocket-pass) | Carry a Kannada explanation and a Marathi question |
| 05 | [Grievance letter](#grievance-letter) | Edit a printable request |
| 06 | [Scope check](#scope-check) | See how the guide handles an unrelated question |
| 07 | [Judge dashboard](#judge-dashboard) | Inspect rankings, mistakes and baseline comparisons |

### Student guide

**01 · Describe the problem.** Start with a short status message. Leave names, account numbers, Aadhaar numbers and contact details out of the search box. Students who do not know the exact wording can pick a symptom category.

![HaqSetu student guide with search, examples and accessibility controls](readme-assets/guide.png)

### Status confirmation

**02 · Check the match.** The Kannada query brings up a shortlist. Look for the status that matches the portal. If none fits, return to the issue list. You can override the detected language.

![Kannada search results with a choice of three possible payment issues](readme-assets/shortlist.png)

### Resolution plan

**03 · Prepare for the bank visit.** For MahaDBT issue **#12**, the guide suggests asking whether the account is blocked from receiving credits and what is needed to lift the restriction. The checklist helps the student prepare before leaving home.

![Frozen account plan in Kannada with numbered steps, a checklist and a source link](readme-assets/plan.png)

### Bilingual Pocket Pass

**04 · Choose a second language.** Keep Kannada for the student and choose Marathi for the staff member. The pass puts both versions side by side so the student can show the question at the counter or print it in advance.

![Pocket Pass with Kannada student guidance and a Marathi staff question](readme-assets/pass.png)

### Grievance letter

**05 · Prepare a written request.** The same issue is shown here in English. The student can edit a template, copy the text or print it. The form stays in the browser. The student decides where to submit it.

![Editable grievance letter for the frozen account example with copy and print controls](readme-assets/letter.png)

### Scope check

**06 · Try an unrelated question.** Enter `How can I learn to play guitar?` to see the scope warning. The guide offers a way back to scholarship categories.

![An unrelated request receives an outside-scope message](readme-assets/scope.png)

### Judge dashboard

**07 · Inspect the evidence.** Open the [dashboard](https://haq-setu-theta.vercel.app/#judge) to compare three search methods. Inspect a failed query to see which issue ranked first and whether the right destination still appeared.

![V6.2 results for single-vector search, multi-vector search and keywords](readme-assets/dashboard.png)

---

## 📊 V6.2 evaluation

The [300 synthetic examples](haqsetu-v5/evaluation/queries.txt) include 240 with an expected issue, 30 vague requests and 30 unrelated questions. On the 240 clear cases, the default single-vector search found **87 more correct first choices** than keyword search. It also had a lower median retrieval time than the three-vector experiment.

| Method | First | Within three | Shown after rules | Median over 300 |
|---|---:|---:|---:|---:|
| [Keyword](haqsetu-v5/evaluation/v6_2/keyword.json) | 126 (52.5%) | 154 | 146 | 0.9 ms |
| [Param 2 single](haqsetu-v5/evaluation/v6_2/param2_single.json) | **213 (88.8%)** | **237 (98.8%)** | 234 | 374.4 ms |
| [Param 2 multi](haqsetu-v5/evaluation/v6_2/param2_multivector.json) | 212 (88.3%) | 232 | 229 | 536.7 ms |

Single-vector search ranked the right destination first in 234/240 cases. All 30 vague requests triggered clarification. Of 30 unrelated questions, 29 were rejected and one prompted clarification. Production requests can take much longer than the recorded benchmark. Four checks on 17 December returned in roughly 14–19 seconds of reported server processing time.

### Language coverage

The separate [672-query language check](haqsetu-v5/evaluation/v6_2/crosslang_672.json) recorded 667 correct first results and 662 correct language detections. **560 prompts match localized guide explanations verbatim.** Treat this as a synthetic language coverage check. Independent testing with students remains pending. The scores predate the latest language patch. [Previous V3 results](haqsetu-v5/evaluation/RESULTS.md) use an earlier baseline.

Tested options include Assamese, Bengali, Bodo, Dogri, Gujarati, Hindi, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, Sindhi, Tamil, Telugu, Urdu, English and Hinglish. Twenty locales carry draft labels. Shared scripts and short mixed-language queries can confuse detection. Users can change the language. Offline detection is limited.

[Read the full V6.2 benchmark](haqsetu-v5/evaluation/v6_2/summary.md)

## 🔍 How matching works

The server compares the student’s description with the indexed issue descriptions. Cosine similarity determines the order. Rules decide whether to ask for clarification, show a shortlist or flag a request as outside scope. Once the student confirms an issue, HaqSetu displays its stored guidance.

### Every model call

The only runtime model is BharatGen `param2-embedding`. [The Python client](haqsetu-v5/src/app.py) sends text with server-side Bearer authentication to `https://api-3cf4b59f.bharatgen.com/v1/embeddings`. It normalizes 2,048-dimensional vectors and ranks by cosine similarity. The [retrieval code](haqsetu-v5/src/retrieval.py) uses deterministic rules and [stored translations](haqsetu-v5/src/translations_ui.json). No generative model, translation API or learned reranker runs inside HaqSetu.

- The launcher or `--probe` sends a test phrase per live check.
- The baseline index embeds each missing guide once, up to 28. Experimental indexing embeds up to three facets per issue, 84 in total.
- Live `/search` and `/diagnostics` embed one query on cache miss or explicit bypass. A search stopped by early rules skips inference unless plotting or diagnostics require retrieval. The projection reuses vectors.
- `/pair` embeds up to two uncached phrases. The heatmap runner uses this route across three example issues.
- The V6.2 benchmark and language runners use the same search endpoint. Live benchmark requests can bypass the cache. Legacy `--evaluate` and `evaluation/fresh.py` embed evaluation queries in live mode. Index construction and retries can incur extra calls.
- An eligible HTTP 400 retries with a single-element array. Baseline guide rows can retry with shorter English text. Cached embedding requests can retry transient failures twice.
- Keyword search, saved replay, static export, progress, letter templates and Pocket Pass need no inference.

## Quick start

### 1️⃣ Get the code

~~~sh
git clone https://github.com/matrixminer07/HaqSetu.git
cd HaqSetu
~~~

### 2️⃣ Start the guide

Use Python 3.10+ with the standard library. From the repository root on Windows run the following commands.

```powershell
cd haqsetu-v5
py launch.py
```

On Linux or macOS use `cd haqsetu-v5 && python3 launch.py`. Enter the event key at the hidden prompt or configure `PARAM_API_KEY` on the server. Keep keys out of commits, screenshots and browser code. Choose N to skip evaluation. Open http://127.0.0.1:8000. 

### 3️⃣ Explore without a key

Without a key, use keyword search and saved examples. [Download the repository](https://github.com/matrixminer07/HaqSetu/archive/refs/heads/main.zip) and open `haqsetu-v5/docs/index.html` for the static demo. Rebuild with `python build_preview.py` from that directory.

The Python handler serves the product. Vercel routes through `api/index.py`. The Node development proxy uses `npm install` and `npm start` from the repository root. A standalone Vite build contains the starter page.

## 🧪 Tests and reproducibility

Run the following in `haqsetu-v5` in a separate working copy to protect the original evaluation. Start the live Python server first. Use a fresh output directory by moving the existing `evaluation/v6_2` directory aside in that copy after startup. The runners resume saved checkpoints.

```sh
python evaluation/test_language_patch.py
python evaluation/test_multilingual.py
python evaluation/test_v5.py
python evaluation/run_v6_2_benchmark.py --method keyword --url http://127.0.0.1:8000
python evaluation/run_v6_2_benchmark.py --method single --url http://127.0.0.1:8000
python evaluation/run_v6_2_benchmark.py --method multivector --url http://127.0.0.1:8000
python evaluation/run_v6_2_benchmark.py --method summarize
python evaluation/run_v6_2_crosslang.py --mode crosslang --url http://127.0.0.1:8000
python evaluation/run_v6_2_crosslang.py --mode heatmap --url http://127.0.0.1:8000
```

## 🔒 Privacy and limits

HaqSetu is an independent student project. It cannot access bank records, verify payments or file a grievance. Enter fictional status descriptions only. Live searches send text to BharatGen. The server can retain query text and vectors in an in-memory cache of 128 entries. Local progress uses browser storage. The server records aggregate interaction counters. Grievance fields stay in the browser.

## 🏆 Credits and acknowledgments

**Spandan and Souvik** built HaqSetu as Team ChilliChicken for the BharatGen Embeddathon at Techfest, IIT Bombay.

The team adapted [MahaDBT disbursement guidance](https://mahadbt.maharashtra.gov.in/Grievance/Faqdetails) and followed the [BharatGen event notebook](https://claude.ai/artifact/Fcu3Rcm35387Kjh97yf9YM). Codex and Google AI Studio assisted development. The Python standard library and browser APIs power the guide. See [package.json](package.json) for the development dependencies. Verify the current wording with the official portal.

The hero banner photograph is sourced from [The Times of India](https://static.toiimg.com/thumb/msid-124391868,width-1280,height-720,imgsize-172286,resizemode-72,overlay-toi_sw,pt-32,y_pad-40/photo.jpg).
