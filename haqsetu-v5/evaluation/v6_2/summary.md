# HaqSetu V6.2 Live Retrieval Evaluation (300 Queries)

Genuine execution against BharatGen `param2-embedding` (`bypassCache=True` on live runs). Historical V3/V4 files remain untouched.

| Metric | Keyword | Param 2 Single-Vector | Param 2 Multi-Vector |
| :--- | :---: | :---: | :---: |
| Top-1 (240) | 126/240 (52.5%) | 213/240 (88.8%) | 212/240 (88.3%) |
| Top-3 (240) | 154/240 (64.2%) | 237/240 (98.8%) | 232/240 (96.7%) |
| Shown Top-3 (240) | 146/240 (60.8%) | 234/240 (97.5%) | 229/240 (95.4%) |
| MRR @ 3 | 0.5778 | 0.9340 | 0.9201 |
| Destination (240) | 184/240 (76.7%) | 234/240 (97.5%) | 228/240 (95.0%) |
| Clarification (30) | 30/30 (100.0%) | 30/30 (100.0%) | 30/30 (100.0%) |
| Out-of-scope rejection (30) | 29/30 (96.7%) | 29/30 (96.7%) | 29/30 (96.7%) |
| Unrelated false positives | 0 | 0 | 0 |
| Median latency | 0.9 ms | 374.4 ms | 536.7 ms |
| P95 latency | 1.3 ms | 708.7 ms | 845.3 ms |
