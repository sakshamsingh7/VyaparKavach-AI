# Verification report — VyaparKavach AI

## Changes in this build

- Removed hard-coded merchant records, fake GSTIN/GMV/GPS/Soundbox values and preloaded images.
- Removed policy activation/certificates, mock insurer names, invented premiums, settlement deductions, rainfall triggers and payout calculations.
- Removed offline simulation code and configuration. Both core workflows require successful live Gemini responses; missing keys, upstream errors and incomplete or malformed AI JSON fail visibly.
- Reframed the product as merchant-evidence preparation and incident-photo comparison for human broker/insurer review, not automated underwriting or claims adjudication.
- Added affirmative AI-processing consent, image type/size and file-signature validation, strict output-structure checks, process-memory-only baseline retention and a deletion endpoint.
- Removed duplicate server-side retention of the full AI report; the server retains only the baseline shop image and minimum context required for incident comparison.
- Encoded merchant-entered context as JSON inside AI prompts to reduce prompt-injection risk from free-text fields.
- Updated the Gemini model allow-list to documented API endpoints: `gemini-3.8-flash` (default), `gemini-3.6-flash` and `gemini-3.5-flash-lite`. Removed the unsupported `gemini-3.5-flash` option. Google's current Gemini 3.8 Flash documentation lists image input and structured-output support.
- Added automated tests for mandatory AI, consent, image-signature checks and accepted/rejected model IDs.
- Reworked the pitch against all five requirements: AI-core remove-AI test, target segment and market proxy, a 12–24-month capture hypothesis, Paytm distribution/licensed-broker advantage, RBI/NPCI/IRDAI/SEBI/DPDP boundaries, and a 45-day pilot with one prove/kill metric.

## Checks performed in this environment

- `node --check src/main/resources/static/js/app.js` — passed.
- Model IDs cross-checked against Google's currently published Gemini API model catalogue — passed for the three configured IDs.
- `pom.xml` parsed as well-formed XML — passed.
- Static source review found no runtime simulation flag, sample merchant records, old mock insurance workflow, or hard-coded Gemini fallback response.
- `javac` dependency-free syntax attempt could not compile the application because Spring, Jackson and JUnit dependencies are not present. Absence of syntax diagnostics is not a successful compilation.
- Maven is not installed in this environment, so `mvn test`, full Java compilation, Spring Boot startup and a live Gemini API request were not executed here.
- The Windows launcher runs `mvn test` before startup and stops if tests fail. The tests and launcher are included but remain unexecuted here.

## What must still be verified on the target machine

1. Run `mvn test` successfully.
2. Start the app with a valid Gemini API key.
3. Submit an image of a shop and a supplier invoice; confirm the response shows the selected Gemini model and extracted evidence.
4. Submit an incident photo against that stored baseline; confirm a second live Gemini result is returned.
5. Delete the assessment and confirm the baseline is no longer available.

## Production blockers

This is a local hackathon build, not a production insurance system. It has no authentication, role-based access, encrypted persistent storage, database, durable audit log, consent ledger, privacy-rights workflow, formal retention scheduler, API rate limiting, threat model, model evaluation/monitoring, insurer agreement or Paytm API integration. The baseline image is held in JVM memory and is lost when the server stops. Do not expose the application publicly or use AI outputs as insurance decisions.
