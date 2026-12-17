# HaqSetu · V5

Multilingual civic guidance tool built for **BharatGen Embeddathon 2026 (Techfest, IIT Bombay)** to help students understand Maharashtra **MahaDBT** scholarship payment failures in their own language, identify the correct office to contact, and take a printable bilingual **HaqSetu Pocket Pass** to their bank or college.

- **Core application & standalone Python backend**: [`haqsetu-v5/`](haqsetu-v5/) (see [`haqsetu-v5/README.md`](haqsetu-v5/README.md))
- **Static offline preview (GitHub Pages)**: [`haqsetu-v5/docs/index.html`](haqsetu-v5/docs/index.html)
- **Measured evaluation records**: [`haqsetu-v5/evaluation/RESULTS.md`](haqsetu-v5/evaluation/RESULTS.md) · [`haqsetu-v5/evaluation/V4.md`](haqsetu-v5/evaluation/V4.md)

## Compliance with Embeddathon Rules

- **Single AI model**: **BharatGen `param2-embedding`** (`POST https://api-3cf4b59f.bharatgen.com/v1/embeddings`, 2048-dimensional L2-normalized vectors) is the **only** AI model used at runtime.
- **No hidden models**: Zero LLMs, zero external embedding APIs, zero translation APIs, zero learned rerankers, zero speech/OCR models.
- **Backend-only secret**: `PARAM_API_KEY` stays strictly on the backend (`PARAM_API_KEY` environment variable, `.env`, or hidden `launch.py` prompt) and is never embedded in frontend JS or `docs/index.html`.

## How to Run

### Option 1: Standalone Python (Zero pip dependencies, Windows/macOS/Linux)
1. Change into `haqsetu-v5/`.
2. Windows: double-click `start.bat` or run `py launch.py`. macOS/Linux: run `python3 launch.py`.
3. Enter `PARAM_API_KEY` in the hidden prompt (or set it in `haqsetu-v5/.env` based on `.env.example`, or press Enter for keyword + saved replay mode).
4. Open `http://127.0.0.1:8000`.
5. Rebuild the single-file offline preview in `haqsetu-v5/docs/index.html` with `python3 build_preview.py`.

### Option 2: Web Deployment / AI Studio Preview (`server.ts`)
1. Set `PARAM_API_KEY` in the deployment environment / Secrets panel.
2. Run `npm install`, `npm run build`, and `npm start` (`tsx server.ts`), which spawns `haqsetu-v5/src/app.py` and serves the app on `PORT` (default `3000`).

## All Model Calls

Only `POST https://api-3cf4b59f.bharatgen.com/v1/embeddings` with `model: "param2-embedding"` and `Authorization: Bearer $PARAM_API_KEY` (implemented in `haqsetu-v5/src/app.py` and `haqsetu-v5/src/retrieval.py`):

1. **Startup probe** (`launch.py` / `src/app.py --probe`): 1 call (`"Namaste from Param Embedding"`).
2. **Baseline guide index** (`index()`): 1 call per uncached issue row (28 total), cached on disk by SHA-256 (`.cache-*`).
3. **Experimental multi-vector guide index** (`mv_index()`): when `mode="multivector"` is selected in live mode, 1 call per uncached facet (`en`, `indic`, `cues` for 28 issues), cached on disk (`.cache-mv-*`).
4. **Live search & diagnostics** (`POST /search`, `POST /diagnostics`): 1 call for an uncached query passing `guard()`/`precheck()`, cached in-memory in a 128-entry LRU (`QueryVectorCache`). Queries caught by deterministic `precheck()` make 0 calls unless `plot` or `includeDiagnostics` is explicitly requested.
5. **Phrase similarity lab** (`POST /pair`): 1 call per uncached phrase (up to 2 calls).
6. **Batch evaluation** (`src/app.py --evaluate`, `evaluation/fresh.py`): 1 call per uncached query in `evaluation/queries.txt` (300) or `evaluation/fresh.txt` (30).
7. **Retry rules**: Eligible HTTP `400` retries once as a single-element array, and guide rows allow one compact English retry. `embed_cached()` retries transient `429`/`5xx`/network failures up to 2 times with short backoff (`401`/`403` never retry).
8. **Zero-call paths**: Offline preview (`docs/index.html`), keyword overlap fallback, HaqSetu Pocket Pass, `localStorage` progress tracking, `.usage.sqlite` counters, and unit tests make **0** model calls.

## Measured Evaluation Summary

- **V6.2 Three-Method Live Benchmark (`haqsetu-v5/evaluation/v6_2/summary.json`, 300 queries in `queries.txt`, 0 failed requests)**:
  - **Param 2 Single-Vector (Retained primary)**: `213/240` (88.8%) Top-1, `237/240` (98.8%) Top-3, `234/240` (97.5%) shown Top-3, MRR@3 `0.9340`, `234/240` (97.5%) destination, `30/30` (100.0%) clarify, `29/30` (96.7%) outside (`0` false positives), median `374.4 ms`, P95 `708.7 ms`.
  - **Param 2 Multi-Vector (Experimental)**: `212/240` (88.3%) Top-1, `232/240` (96.7%) Top-3, `229/240` (95.4%) shown Top-3, MRR@3 `0.9201`, `228/240` (95.0%) destination, `30/30` clarify, `29/30` outside (`0` false positives), median `536.7 ms`, P95 `845.3 ms`.
  - **Keyword Baseline**: `126/240` (52.5%) Top-1, `154/240` (64.2%) Top-3, `146/240` (60.8%) shown Top-3, MRR@3 `0.5778`, `184/240` (76.7%) destination, `30/30` clarify, `29/30` outside (`0` false positives), median `0.9 ms`, P95 `1.3 ms`.
- **V6.2 Synthetic 24-Language Benchmark (`haqsetu-v5/evaluation/v6_2/crosslang_672.json`, 672 synthetic queries = 28 issues × 24 languages, 0 failed requests)**:
  - **Retrieval**: `667/672` (99.3%) Top-1, `670/672` (99.7%) Top-3 & shown Top-3, MRR@3 `0.9948`, `670/672` (99.7%) destination, median `381.9 ms`, P95 `650.9 ms`.
  - **Script/Vocabulary Language Detection**: `662/672` (98.5%) accuracy across all 24 languages (including RTL Urdu/Kashmiri/Sindhi, Ol Chiki Santali, Meetei Mayek Manipuri, and Hinglish).
  - **Live 24×24 Similarity Matrix (`haqsetu-v5/evaluation/v6_2/similarity_heatmap.json`)**: Measured via `/pair` (`param2-embedding`) across canonical issues `#12, #43, #59` (`min=0.7184`, `mean=0.8748`, `max=0.9763`).
- **Historical V3 & V4 Archives Preserved Separately**: `haqsetu-v5/evaluation/param2.json`, `keyword.json`, `keyword-v4.json`, `RESULTS.md`, and `V4.md`.
- **Tests (no key required)**: `python3 evaluation/validate_translations.py`, `python3 evaluation/check.py`, `python3 evaluation/test_v3.py`, `python3 evaluation/test_multilingual.py`, and `python3 evaluation/test_v5.py` inside `haqsetu-v5/`.

## Limitations & Credits

- Covers 28 grouped MahaDBT disbursement issues (48 source rows); users should always verify live status on the official portal.
- English (`0`), Hindi (`1`), Marathi (`2`), and Telugu (`3`) are verified localizations; indices `4..23` (Bengali through Hinglish) are complete development-time static localizations stored in `haqsetu-v5/src/locales/` and displayed with a visible `draft_human_review` notice pending native speaker sign-off.
- Adapted from the [MahaDBT disbursement FAQ](https://mahadbt.maharashtra.gov.in/Grievance/Faqdetails) (see [`haqsetu-v5/extra/sources.md`](haqsetu-v5/extra/sources.md)).
- BharatGen API integration follows the BharatGen Techfest Embeddathon lab.


### Language patch for f8717e3

560 of 672 prompts match localized guide explanations verbatim. This checks cross-language retrieval on synthetic text. Independent student testing is pending. Archived scores precede the detector change. The patch gives Hinglish phrases priority, restores saved language on load, and localizes example buttons. Offline mode includes limited Kannada, Bengali and Hinglish cues plus exact localized title matching. No new model calls.
