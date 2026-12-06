# InternAI

InternAI is a small Next.js résumé-to-role recommender. Upload a PDF or DOCX résumé, review the skills detected from its text, edit the skill list, and see three role matches with a transparent skills-overlap score.

## Run locally

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## How matching works

The demo extracts résumé text on the server with PDF.js and Mammoth. It does not save résumé files or call an external AI service. Skill detection uses a small editable keyword catalog, and role scores show the percentage of each role’s listed skills that match the reviewed profile. This keeps the core flow usable without API keys; a hosted NLP/ML service can be connected later.

Supported uploads are PDF and DOCX files up to 5 MB. Password-protected and scanned image-only PDFs are not supported.

Run the matching tests with `npm test` and lint with `npm run lint`.
