# FrameFind

**Search by the way you see it.** Vision Hack, Track 05: Agentic Search.

FrameFind turns vague eyewear taste into precise, explainable frame results, then checks whether the frames suit the shopper's fit profile.

> "Translucent warm-pink frames, kind of between round and square, for a wide face, under ₹2,500"

It reads that sentence into editable preferences, ranks the catalogue and says in plain English why each frame is there. It runs locally with no API key, no LLM and no packages to install.

## Run it

You need Node.js 20 or newer.

```bash
npm start
```

Open http://localhost:5173. With no dataset, it shows 48 fictional frames, clearly labelled.

| Command | What it does |
|---|---|
| `npm start` | Runs the app |
| `npm test` | Runs the tests, using invented data |
| `npm run inspect` | Prints file names, column names, row counts and coverage. Never row values |
| `npm run eval` | Scores the dev split. Use this one while tuning |
| `npm run build` | Builds `dist/`, a static site with the demo catalogue only |

If the port is busy: `PORT=3000 npm start`.

## Add the dataset

1. Put `track5_for_teams.zip` in `data/`. Don't unzip it.
2. Run `npm run inspect` and check that each column was recognised.
3. Run `npm start`. The status at the top right should say "Local catalogue".

CSV, TSV, JSON and JSONL files work, loose or zipped. Columns are matched by name. If a guess is wrong, correct it in `data/mapping.json`:

```json
{
  "roles": { "folder/file.csv": "catalogue" },
  "catalogue": { "folder/file.csv": { "shape": "their_shape_column" } },
  "queries": { "folder/labels.csv": { "query": "their_query_column", "product_ids": "their_matches_column" } }
}
```

Roles are `catalogue`, `labels`, `queries` or `other`. File names are the ones `npm run inspect` prints.

## Data protection

- Everything in `data/` is ignored by git except its README, and so are zip, CSV and similar files anywhere in the repo.
- The server listens on your own machine only and never serves the `data/` folder. Search responses contain just the frames on screen.
- `npm run build` never reads `data/`, so `dist/` is safe to host. Don't host `npm start` publicly with the real dataset loaded.
- If the catalogue lists image web addresses, the browser loads those photos from that address.
- Before pushing, run `git status` and check that no data file is listed.

## How it works

```
sentence -> interpret -> hard limits -> weighted score -> explanation
            (src/core/interpret.js)     (src/core/search.js)
```

- **Interpret.** A hand-written eyewear vocabulary (`src/core/vocab.js`) handles synonyms, shades, blends, exclusions, budgets, common misspellings and some Hinglish. Words it can't use are shown, not hidden.
- **Limits first.** Budget, size and exclusions remove frames outright. They are never relaxed without the shopper choosing to.
- **Score.** Shape 28, colour 28, transparency 20, brand 20, product type 16, keywords, material and rim 12 each, shade 10, gender 8. Only what was asked for counts.
- **Explain.** Every sentence on a card comes from a catalogue field. Missing attributes are reported as not listed.

## Relevance check

The public labelled queries are split in half by a fixed hash, with variants of one search kept together. The app reports the held-out half; `npm run eval` uses the other. The weights were set by hand, before anyone on this project had seen the labels. If you tune, use only the dev split.

It reports Recall@10. When a query has more than ten correct frames, ten results can't reach 100%, so a capped figure is shown beside it.

## Limitations

- **No photo analysis.** Transparency, shade and in-between shapes come from catalogue text. If the text doesn't say, FrameFind says so. Reading them from photos is the clear next step, and is part of the Track 05 brief.
- The importer was tested on invented files, not on the real pack.
- Matching is by vocabulary, so an unlisted word only works if the catalogue uses it too.
- Millimetre size bands are an assumption, and face-shape suggestions are general styling convention. Neither replaces trying a frame on.
- Parquet and Excel files are not supported.

## 60-second demo

| Time | Do | Say |
|---|---|---|
| 0:00 | Show the home page | "People don't search for eyewear in catalogue terms. They say things like this." |
| 0:08 | Click the first example | "Translucent, warm pink, between round and square, wide face, under 2,500." |
| 0:16 | Scroll to "What we understood" | "FrameFind shows what it understood, and I can change any of it. 'Between round and square' is one blended shape, not two." |
| 0:26 | Point at the matches band | "Every result says why it's here, using only what the catalogue lists. Budget and fit are hard limits, so a frame that won't fit never appears as a match." |
| 0:38 | Filter by shape, then clear | "I can narrow it down from here." |
| 0:44 | Click "Gold aviator for a wide face" | "When nothing matches everything, it doesn't pretend. It says what's missing and lets me choose what to give up." |
| 0:54 | Point at the search time | "All local: no API key, and no cost per search." |

Font: Archivo, under the SIL Open Font License (see `web/fonts`).
