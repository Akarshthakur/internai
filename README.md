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

The demo extracts résumé text on the server with PDF.js and Mammoth. It does not save résumé files. Skill detection uses a keyword catalog. Role scores come from a small logistic model in `ml/model.js`, ranked on the server from the skills you keep.

Copy `.env.example` to `.env.local` to point analysis at an external service (`ML_API_URL` and `ML_API_KEY`). Leave both empty to use the built-in matcher. Do not commit real keys.

Supported uploads are PDF and DOCX files up to 5 MB. Password-protected and scanned image-only PDFs are not supported.

Run the matching tests with `npm test` and lint with `npm run lint`.
