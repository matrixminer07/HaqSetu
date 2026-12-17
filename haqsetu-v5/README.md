# HaqSetu · V5

[Open the key-free demo](https://matrixminer07.github.io/HaqSetu/) · [Two-minute walkthrough](extra/demo.md) · [V3 measured results](evaluation/RESULTS.md) · [V4 checks](evaluation/V4.md)

**Try the Telugu replay** in the Judge dashboard. The frozen-account example shows how semantic search via BharatGen Param 2 connects a student's own words to an official MahaDBT status. Public static previews use local keyword matching and saved V3/V4 replays; live Param 2 search requires a local event key.

An independent civic guide to Maharashtra MahaDBT scholarship payment errors. Describe a portal message or browse by symptom category, clarify ambiguity, review a structured resolution plan, and take a bilingual **HaqSetu Pocket Pass** to your bank branch or college desk in English, Hindi, Marathi, or Telugu. No login, no access to bank records, no payment verification, and no government filing.

## Start in under a minute

Use Python 3.10+ with a modern browser. **No pip install required** (Python standard library only).

- **Windows**: Double-click `start.bat` or run `py launch.py`.
- **macOS / Linux**: Run `python3 launch.py`.
- Paste the team's `PARAM_API_KEY` only into the hidden local prompt, or press Enter without a key for local keyword + saved replay mode. Alternatively set `PARAM_API_KEY` in the environment or in a local `.env` based on `.env.example` (optional `PORT` and `PARAM_TIMEOUT` env vars are also supported).
- Choose `y` at the evaluation prompt to run 300 searches per method, or `N` to launch directly at `http://127.0.0.1:8000`.
- Direct CLI options: `python3 src/app.py --probe`, `python3 src/app.py --evaluate`, or `python3 src/app.py`.
- Rebuild the static offline demo & PWA shell in `docs/index.html` with `python3 build_preview.py`.

## What changed in V5

### Phase 1 · Student Experience
- **7-step guided resolution journey**: Visual step indicator from problem description → candidate retrieval → ambiguity clarification → status confirmation → structured resolution plan → HaqSetu Pocket Pass → local progress tracking.
- **Accessible symptom-category navigation**: 4 curated categories (*Aadhaar & NPCI linking*, *Bank account status & limits*, *College & institute profile*, *Student profile & form details*) alongside destination filters (`All`, `Bank`, `College`, `Profile`).
- **Structured resolution cards (`src/data_v5.json`)**: Plain-language explanation in all 4 languages, 3 numbered action steps, recommended contact office, questions to ask, interactive 3-item preparation checklist, verified MahaDBT FAQ row references (all 28 categories / 48 source rows preserved), and clickable related statuses. Zero fabricated documents, timelines, policies, or telephone numbers.
- **HaqSetu Pocket Pass (`src/ui_pocket.js`)**: Bilingual assistance card pairing the student's preferred language with the bank or college staff's language (EN / HI / MR / TE), supporting Print / Save PDF, Clipboard copy, native Web Share (`navigator.share`), and offline reopening.
- **Privacy-preserving local progress tracking**: Persists only issue IDs, completion status, and checklist checkboxes in browser `localStorage` (`haqsetu_v5_progress`). Private search text is never persisted.

### Phase 2 · Technical Improvements
- **Baseline preserved + Experimental Multi-Vector Retrieval (`src/retrieval.py`)**: Baseline single-vector retrieval (`DOCS`) remains the default and verified benchmark. An experimental `multivector` mode indexes 3 curated text facets per issue (`en` English title/explanation, `indic` Hindi/Marathi/Telugu titles & actions, `cues` multilingual keywords) and aggregates cosine similarities deterministically (`0.55 * max + 0.30 * mean + 0.15 * min`) with zero additional AI models or learned rerankers.
- **Interpretable diagnostics & configurable thresholds**: `/search` and `/diagnostics` return matched regex flags (`type`, `specific`, `scope`, `vague`, `other`), Top-1/Top-2 cosine margin, active thresholds, keyword token overlap, and multi-vector facet scores.
- **Query caching, bounded retries & timeouts**: Thread-safe 128-entry in-memory LRU cache (`QueryVectorCache`) for live query vectors, configurable `PARAM_TIMEOUT` (default 60s), and bounded backoff retries on transient `429`/`5xx`/network failures (without retrying `401`/`403` auth errors).
- **Strict method separation**: Live Param 2 results, local keyword overlap results, and saved evaluation replays are always explicitly labeled and never conflated.

### Phase 3 · Judge Dashboard
- **Measured V3 vs V4 separation**: Preserves V3 Param 2 (`213/240` Top-1, `235/240` Top-3, `233/240` shown after rules, `234/240` destination) and V3 Keyword (`113/240` Top-1, `146/240` Top-3) separately from V4 Keyword (`120/240` Top-1, `151/240` Top-3, `30/30` clarify, `29/30` outside). V4/V5 Param 2 scores remain marked *Pending live run* unless run locally with a team key.
- **Expanded metrics**: Adds deterministic MRR@3, P95 latency, destination confusion matrix, clickable failure-analysis buckets, cross-language consistency summary, interactive threshold/mode lab, and a 5-step guided presentation tour.

### Phase 4 & 5 · Institution Dashboard, Accessibility & PWA
- **Institution analytics (`#ops`)**: Anonymous cumulative counts in `.usage.sqlite` (or browser-tab session counts in offline preview) with clarification/outside/helpfulness rates, language & destination breakdowns, browser-local progress summary, and JSON + CSV exports.
- **Accessibility & PWA**: Skip-to-content link, ARIA live regions, >=44px touch targets, `prefers-reduced-motion` support, Escape key dismissal, online/offline status banner, Web App Manifest (`docs/manifest.webmanifest`), PNG/SVG icons, in-app install button (with iOS guide), and service worker (`docs/sw.js`) for offline catalog + Pocket Pass access.

## Which results are measured?

- **V3 (`evaluation/param2.json`, `evaluation/keyword.json`, `evaluation/RESULTS.md`)**:
  - Param 2: `213/240` (88.8%) Top-1, `235/240` (97.9%) Top-3, `233/240` (97.1%) shown after decision rules, `234/240` (97.5%) destination, `20/30` vague clarified, `12/30` unrelated rejected, median `754.5 ms`.
  - Keyword: `113/240` (47.1%) Top-1, `146/240` (60.8%) Top-3, `165/240` (68.8%) destination, `16/30` clarify, `27/30` outside, median `1.7 ms`.
- **V4 (`evaluation/keyword-v4.json`, `evaluation/V4.md`)**:
  - Keyword V4: `120/240` (50.0%) Top-1, `151/240` (62.9%) Top-3, `179/240` (74.6%) destination, `30/30` clarify, `29/30` outside, median `1.1 ms`.
  - Live `param2-v4.json` is not fabricated and is written only when running `--evaluate` locally with `PARAM_API_KEY`.
- **Fresh check (`evaluation/fresh-keyword.json`, `evaluation/fresh.py`)**: `10/10` retrieval within 3, `8/10` clarify, `8/10` outside on the 30-query synthetic offline check.
- **Automated unit & wiring tests** (require no API key):
  - `python3 evaluation/check.py`
  - `python3 evaluation/test_v3.py`
  - `python3 evaluation/test_v5.py`

## All model calls

Only **BharatGen `param2-embedding`** (`POST https://api-3cf4b59f.bharatgen.com/v1/embeddings` with Bearer authentication from `PARAM_API_KEY` on the backend; 2048-dimensional L2-normalized vectors). Source code in `src/app.py` and `src/retrieval.py`.

1. `launch.py` triggers the notebook Namaste probe (`"Namaste from Param Embedding"`) once per live check or retry.
2. **Baseline guide vectors**: One call per missing guide vector (28 issues), cached on disk by SHA-256 of endpoint + text (`.cache-*`).
3. **Experimental multi-vector guide facets**: When `mode="multivector"` is used in live mode, one call per missing facet (`en`, `indic`, `cues` for 28 issues), cached on disk (`.cache-mv-*`).
4. **Live search, diagnostics & phrase comparison**: One call per uncached live `/search` or `/diagnostics` query passing `guard()`/`precheck()`, or one call per phrase in `/pair`. Repeated live queries hit the in-memory `QueryVectorCache` (128-entry LRU).
5. **Retry rules**: Eligible HTTP `400` retries as a single-element array, and guide rows allow a compact English retry. Transient `429`/`5xx`/network errors in `/search` and `/pair` retry up to 2 times with short backoff (`embed_cached`); `401`/`403` never retry.
6. **Zero other AI models**: No Gemini, OpenAI, external embeddings, translation APIs, AI classifiers, AI rerankers, speech recognition, or OCR are called at runtime. Offline preview, `docs/index.html`, Pocket Pass, keyword search, diagnostics, and tests make zero model calls.

## Limitations

- Guidance covers 28 grouped MahaDBT disbursement error categories (48 source rows); scheme-specific, legal, or portal-account-specific cases outside those rows require checking the official MahaDBT portal directly.
- Keyword overlap mode cannot match cross-script phrasing (e.g., Gujarati or Bengali queries) reliably compared to live Param 2 semantic retrieval.
- Multi-vector retrieval is an experimental deterministic scoring path whose live accuracy requires evaluation with a registered `PARAM_API_KEY`.
- Local `.usage.sqlite` counters and browser `localStorage` progress are unverified installation/browser records and do not verify actual scholarship disbursement.

## Data and credits

Adapted from the [MahaDBT disbursement FAQ](https://mahadbt.maharashtra.gov.in/Grievance/Faqdetails) (48 source rows grouped into 28 topics; see [source crosswalk](extra/sources.md)).
BharatGen API integration follows the [BharatGen Techfest lab](https://claude.ai/artifact/Fcu3Rcm35387Kjh97yf9YM).
Python standard library and browser Web APIs only. Built for BharatGen Embeddathon 2026 at IIT Bombay.
