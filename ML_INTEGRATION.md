# InternAI ML integration handoff

This note describes what is already working and what remains for the ML engineer to turn the current résumé-to-role demo into an ML-backed recommender.

## Current implementation

- `POST /api/analyze` accepts a PDF or DOCX résumé in the multipart field `resume`.
- The Next.js server extracts text with PDF.js or Mammoth. Uploads are limited to 5 MB; PDFs are limited to 40 pages; extracted text is limited to 150,000 characters.
- Skills are detected with a fixed keyword/alias list in `app/api/analyze/route.js`. Experience and education are picked up with simple regular expressions.
- The endpoint currently returns:

  ```json
  {
    "skills": ["JavaScript", "React"],
    "experience": "4 years of experience",
    "education": "Bachelor"
  }
  ```

- `lib/recommendations.js` compares detected or user-edited skills against six hard-coded roles. It ranks the positive matches and shows up to three. The score is the percentage of that role’s listed skills present in the profile.
- Users can review, remove, and add skills before recommendations are calculated.
- Résumés are processed in memory and are not intentionally saved. There is no ML provider, model, API key, or external résumé processing configured.

## Work remaining

### 1. Select and integrate an ML service

- Choose the NLP/ML provider, model, hosting location, and supported model version.
- Agree with the frontend/backend owner on service ownership, authentication, rate limits, availability, and expected latency.
- Call the ML service **from the Next.js server route only**. Never expose provider credentials or call a credentialed ML endpoint directly from the browser.
- Configure credentials as Vercel environment variables (for example `ML_API_URL` and `ML_API_KEY`) for each required environment. Do not commit credentials.
- Use a request timeout, validate the upstream response, and map timeouts/provider failures to explicit HTTP errors. Do not return an empty or successful-looking analysis when inference fails.

### 2. Replace keyword extraction with structured résumé analysis

Replace or augment the keyword-based `extractProfile` logic in `app/api/analyze/route.js`. Prefer sending extracted plain text to the ML service rather than the original file, unless a documented model requirement makes file upload necessary.

The analysis should, at minimum:

- Normalize skill names to a stable, documented skills taxonomy (including synonyms).
- Distinguish skills stated as experience from incidental mentions where feasible.
- Return confidence and a short supporting résumé excerpt for each detected skill so users and evaluators can understand the extraction.
- Extract experience and education conservatively; represent unknown values as `null`, not guessed values.
- Handle empty, unreadable, unsupported, or low-confidence analyses explicitly.

### 3. Add ML-based role recommendations

The current six-role catalog is a small demo, not a labor-market dataset. Agree on the initial role catalog and its source/owner, then have the recommender return ranked roles with:

- A stable role ID and display title.
- A normalized match score from 0 to 100.
- Skills that support the match and any important missing skills.
- A concise, evidence-based explanation; do not generate unsupported qualifications or guarantees.

The model/recommender must rank roles from reviewed profile data, so user-added and user-removed skills continue to affect the results.

### 4. Agree on the API response before wiring the UI

Keep the existing fields so the upload and review screens remain compatible. A proposed response is:

```json
{
  "skills": ["JavaScript", "React"],
  "experience": "4 years of experience",
  "education": "Bachelor",
  "skillDetails": [
    {
      "name": "React",
      "canonicalId": "react",
      "confidence": 0.96,
      "evidence": "Built reusable React components"
    }
  ],
  "recommendations": [
    {
      "id": "frontend-developer",
      "title": "Frontend Developer",
      "score": 83,
      "description": "Build clear, responsive experiences for the web.",
      "matchedSkills": ["JavaScript", "React"],
      "explanation": "Your résumé highlights React and JavaScript experience."
    }
  ]
}
```

Decide whether recommendations are returned by `/api/analyze` or by a separate endpoint. Update `app/page.js` and `lib/recommendations.js` consistently with that decision. If using a separate endpoint, keep reviewed skills as the input and validate them server-side.

### 5. Privacy, security, and responsible output

- Tell users before any résumé text is sent to a third-party ML provider; get any consent required by the product’s privacy policy.
- Document the provider’s retention, training, region, and deletion behavior. Do not claim that third-party processing is private or transient without verifying its terms.
- Do not log résumé text, extracted personal data, API keys, or full model responses. Keep operational logs to request IDs, timings, status codes, and non-sensitive error categories.
- Keep current upload/text limits and validate both upstream inputs and outputs. Protect the endpoint against oversized responses, malformed JSON, and excessive requests.
- Test that recommendations are grounded in extracted or user-reviewed skills. Review performance across varied résumé formats and demographic groups; do not use protected attributes to rank candidates.
- Be transparent that recommendations are exploratory suggestions, not hiring decisions or a guarantee of employment.

### 6. Evaluation and release checks

Create a small, consented or synthetic, versioned evaluation set with expected skills and relevant roles. Measure extraction precision/recall and ranking quality (for example Recall@3 or NDCG@3). Set thresholds with the product owner before describing the feature as ML-powered.

Before enabling the integration in production, verify:

- Valid PDF and DOCX uploads return the agreed schema.
- Missing/invalid files, scanned PDFs, low-confidence results, upstream timeouts, and provider errors produce clear errors.
- Skills can be edited and the resulting recommendations change accordingly.
- Scores are bounded, ordered correctly, and accompanied by matching evidence.
- The app works with provider credentials set only in Vercel server-side environment variables.
- Automated tests cover response validation, failure handling, representative résumé examples, and recommendation ranking.

## Current code entry points

- API and parsing: `app/api/analyze/route.js`
- Role catalog and baseline matching: `lib/recommendations.js`
- Upload, skill review, and results UI: `app/page.js`
- Local/API behavior tests: `tests/resume-analysis.test.mjs` and `tests/recommendations.test.mjs`
