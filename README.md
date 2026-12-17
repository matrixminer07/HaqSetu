# 🌉 HaqSetu

### From a delayed MahaDBT scholarship payment to the right help desk

![Param 2 Embedding](readme-assets/model.svg) ![Python 3.10+](readme-assets/python.svg) ![28 MahaDBT issues](readme-assets/issues.svg) ![24 language options](readme-assets/languages.svg)

**[Try the student guide](https://haq-setu-theta.vercel.app/) · [Judge dashboard](https://haq-setu-theta.vercel.app/#judge) · [Presentation](HaqSetu-ppt.pdf) · [Recorded demo](HaqSetu-Demo.mp4) · [Run locally](#quick-start)**

**Team ChilliChicken** · Spandan and Souvik · BharatGen Embeddathon 2026 · Techfest, IIT Bombay

> “My scholarship hasn’t arrived. The portal says KYC pending. Do I go to my college or my bank?”

HaqSetu helps students in Maharashtra interpret a scholarship payment message in their own words. It suggests possible causes, asks the student to confirm the wording and prepares a question they can show at the right counter.

![HaqSetu’s current student homepage with multilingual examples, live search and four issue categories](readme-assets/guide.png)

## Why a delayed payment is hard to resolve

A student can see a payment error without knowing who can fix it. A bank restriction, a college registration problem and an incorrect profile entry can all sound like “my money hasn’t arrived.” Each calls for a different conversation. A student may also explain the problem in one language and need help from a staff member who speaks another.

HaqSetu brings three pieces of information together for each issue — **where to go, what to bring and what to ask**. Students, family members and college scholarship desks can use the same guide.

## Our approach

1. **Describe.** Enter a short status in your own words or browse by category. Leave out names, account numbers, Aadhaar numbers and other identifiers.
2. **Match.** BharatGen Param 2 Embedding turns the description into a vector. HaqSetu compares it with 28 curated issue records mapped to [48 MahaDBT FAQ rows](haqsetu-v5/extra/sources.md).
3. **Confirm.** The student compares suggestions with the portal. Rules can ask for clarification or flag an unrelated question. A match alone cannot verify a bank or application status.
4. **Act.** The confirmed issue opens a checklist, a contact point and a prepared question. A bilingual Pocket Pass helps at the counter. An editable letter supports follow-up.

## Prototype walkthrough

Try **KYC pending** in the [student guide](https://haq-setu-theta.vercel.app/). The screenshots below use the deployed interface and a recorded response from its live search endpoint. The presentation and video show earlier layouts.

### 1. Recognise the correct message

In this example, the first match is **Pending KYC**. The student can choose another status or browse all issues if none matches.

![Search suggesting Pending KYC alongside institute registration and turning 18](readme-assets/shortlist.png)

### 2. Prepare for the visit

After confirmation, the guide points to the bank branch. The student can check off preparation steps and take a precise question to the counter — **“Which KYC documents are still pending for my account?”**

![Pending KYC guidance with a numbered plan, preparation checklist and question for the bank](readme-assets/plan.png)

### 3. Show the question in a second language

The student can keep English on one side and show Marathi to the officer. They can print or copy the pass. If the issue persists, the grievance tool prepares a draft for the student to review and submit themselves.

![Pocket Pass with the student's English explanation and a Marathi question for the bank officer](readme-assets/pass.png)

### Try three more cases

| Enter this text | What to look for |
|---|---|
| ನನ್ನ ಬ್ಯಾಂಕ್ ಖಾತೆ ಫ್ರೀಜ್ ಆಗಿದೆ | A Kannada description retrieves Frozen account |
| My scholarship is stuck | The guide asks for clarification |
| How can I learn to play guitar? | The guide flags an unrelated question |

## Feasibility and real-world impact

**What works today.** A small catalogue lets the Python server compare a query with every indexed issue using cosine similarity. The server reuses vectors, and the browser renders stored translations and letter templates. Students can use the downloaded preview for keyword search without a model key. Live semantic matching needs connectivity and authorised API access.

**What could change for students.** A student with a KYC message could prepare for a bank visit instead of first travelling to college. A college desk could give the student the same bilingual question to take away. These are intended benefits. We have measured retrieval accuracy, but we have no field evidence yet of fewer visits, faster payments or successful grievance resolution.

**How we would test it.** Run a small college pilot with anonymised scenarios. Compare the official FAQ alone with HaqSetu. Record whether students choose the correct desk, how long that takes and whether they can explain the next step. With consent, follow up on avoidable visits. Compare results by language and review wrong matches with scholarship staff.

**What scaling requires.** Each new scheme needs an official source map, reviewed translations and fresh test queries. Our next priorities are native-speaker review, source updates and student testing before expanding to other state scholarships.

## 📊 Retrieval evaluation

**Param 2 returned the correct issue first for 213 of 240 labelled queries.** That is **87 more correct first results** than the current keyword baseline. The [300 synthetic development queries](haqsetu-v5/evaluation/queries.txt) also include 30 vague and 30 unrelated requests. The last column measures median retrieval time across all 300.

| Method | First | Within three | Shown after rules | Median over 300 |
|---|---:|---:|---:|---:|
| [Keyword](haqsetu-v5/evaluation/v6_2/keyword.json) | 126 (52.5%) | 154 | 146 | 0.9 ms |
| [Param 2 single](haqsetu-v5/evaluation/v6_2/param2_single.json) | **213 (88.8%)** | **237 (98.8%)** | 234 | 374.4 ms |
| [Param 2 multi](haqsetu-v5/evaluation/v6_2/param2_multivector.json) | 212 (88.3%) | 232 | 229 | 536.7 ms |

We kept single-vector search as the default because it was faster than the multi-vector experiment and placed one more correct issue first. Single-vector search ranked the right destination first in 234/240 cases. All 30 vague requests triggered clarification. Of 30 unrelated questions, 29 were rejected and one prompted clarification. Production requests can take much longer than the recorded benchmark. Four checks on 17 December returned in roughly 14–19 seconds of reported server processing time.

**Why slide 6 reports a different gain.** The [archived V3 evaluation](haqsetu-v5/evaluation/RESULTS.md) used a keyword baseline of 113/240 (47.1%). Its gain was 100 cases. V6.2 uses 126/240 (52.5%). Both runs recorded 213/240 for Param 2. Use V6.2 for the current comparison.

![Judge dashboard comparing the three V6.2 retrieval methods and their measured results](readme-assets/dashboard.png)

### Language coverage

The separate [672-query language check](haqsetu-v5/evaluation/v6_2/crosslang_672.json) recorded 667 correct first results and 662 correct language detections. **560 prompts match localized guide explanations verbatim.** Treat this as a synthetic language coverage check. Independent testing with students remains pending. The scores predate the latest language patch. [Previous V3 results](haqsetu-v5/evaluation/RESULTS.md) use an earlier baseline.

Tested options include Assamese, Bengali, Bodo, Dogri, Gujarati, Hindi, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, Sindhi, Tamil, Telugu, Urdu, English and Hinglish. English, Hindi, Marathi and Telugu form the original four-language guide. The other 20 options include draft translations pending human review. Shared scripts and short mixed-language queries can confuse detection. Users can change the language. Offline detection is limited.

[Read the full V6.2 benchmark](haqsetu-v5/evaluation/v6_2/summary.md)

## Technical details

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

## Tests and reproducibility

Run the following in `haqsetu-v5` in a separate working copy to protect the original evaluation. Start the live Python server first. Use a fresh output directory by moving the existing `evaluation/v6_2` directory aside in that copy after startup. The runners resume saved checkpoints.

```sh
python evaluation/test_language_patch.py
python evaluation/test_multilingual.py
python evaluation/test_v5.py
python evaluation/test_v3.py
python evaluation/check.py
python evaluation/validate_translations.py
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

The existing project credits the hero banner photograph to [The Times of India](https://static.toiimg.com/thumb/msid-124391868,width-1280,height-720,imgsize-172286,resizemode-72,overlay-toi_sw,pt-32,y_pad-40/photo.jpg).
