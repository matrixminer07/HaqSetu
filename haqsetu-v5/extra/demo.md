# HaqSetu · Two-minute jury walkthrough

Open [the public demo](https://matrixminer07.github.io/HaqSetu/) or docs/index.html. The demo replays recorded Param 2 rankings. Use start.bat with the team key for new semantic searches. Show the version label before citing any results.

## 0–15 seconds · The student
“A scholarship applicant sees a payment error. Should they visit their bank, talk to the college, or correct a field? HaqSetu helps them find a source-backed next step in familiar words.”

## 15–45 seconds · Follow a Telugu example
Select **Replay Param 2 examples**, then **Telugu**. Read “బ్యాంకు నా ఖాతాను ఫ్రీజ్ చేసింది” (my bank froze my account). In the saved V3 run Param 2 ranked the frozen account first. The keyword search returned a bank merger first. Click **Open in student guide**, choose Frozen account, then తెలుగు. Show the question the student can take to the branch and the source row. The entries are curated summaries and translation drafts.

## 45–65 seconds · Admit uncertainty
Select **New search**. Enter “My scholarship is stuck”. Choose the category mentioned by the portal. If the message is unclear, ask the user to verify it. Explain that the app cannot look up accounts or promise payment.

## 65–95 seconds · Show how the model helps
In the judge dashboard, open Gujarati and inspect a query. The V3 run found 26 of 28 first versus one for keyword overlap. Gujarati had no dedicated search aliases. Emphasise the strength and limitation of the comparison. If running locally with a key, compare two phrases and select a highlighted point on the PCA view. The projection is approximate.

## 95–110 seconds · Show the hard case
Choose **Inspect a miss**. In V3 the model retrieved the expected issue within three for 235 of 240 clear examples. After clarification rules, 233 were shown. Three misses involved unsupported account types, so V4 adds a separate check for the type of account. The V3 figures do not measure V4.

## 110–120 seconds · Close
“Support offices can see which guides people open without storing their search text in the counters. We want to validate these translations and decisions with students and scholarship officers before wider use.”

## Submission draft

**Project** HaqSetu

**Use case** A student sees an unfamiliar scholarship status after an attempted bank transfer. They need to know which office can help and what question to ask.

**What it does** HaqSetu retrieves multilingual descriptions of 28 MahaDBT payment issues using Param 2 Embedding. Students check the closest statuses, see the relevant office and print guidance linked to the source.

**Who it serves** Scholarship applicants in Maharashtra, their families and college support desks.

**Vision** Review translations with native speakers, test with actual students and extend the catalogue to other verified programmes.

**Languages tested** V3 evaluated English, Hindi, Marathi, Telugu, Gujarati, Bengali and Hinglish queries. The action cards are available in English, Hindi, Marathi and Telugu.

**Demo disclosure** The public link uses keyword search for new inputs and replays the measured Param 2 run. Live semantic search is available locally with event access.
