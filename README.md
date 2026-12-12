# VyaparKavach AI — Merchant Evidence Intelligence

**Hackathon track:** Insurance — from afterthought to default  
**Product:** A multimodal AI evidence copilot that prepares structured merchant-risk and incident evidence for a human broker/insurer reviewer.

## What works in this build

### 1. Merchant evidence assessment

The user enters a merchant name, business type, optional GSTIN and broad location, then uploads two actual images: a shop photograph and a supplier invoice. A live Google Gemini API request:

- Interprets visible shop type, shelves/storage, assets and safety observations.
- Extracts visible invoice fields such as supplier, buyer, GSTIN, invoice number/date, amount and product categories.
- Reports image/document quality, uncertainty, privacy observations and missing evidence for a human reviewer.

The Java backend compares the merchant-entered business name and optional GSTIN with the AI-extracted invoice text. This is only a text-consistency check; it is not proof of ownership, official GST verification or Paytm KYB.

### 2. Incident evidence comparison

After a merchant assessment, the server temporarily keeps the original shop image in process memory as the baseline. The user uploads a new incident photograph. Gemini compares both images and reports visible similarities/differences, possible damage observations, image quality, uncertainty and additional evidence a human reviewer should request.

It cannot establish when or where an image was taken, prove cause or ownership, verify coverage, approve/reject a claim, calculate a payable amount or promise a settlement SLA. The licensed insurer's claims team retains those decisions.

### 3. Export and deletion

The assessment report can be downloaded as JSON. The baseline image can be deleted through the UI/API. It is held in server memory only and is lost when the application stops; it is not persisted to a database or disk.

## AI is mandatory

- Both primary workflows require a valid Google Gemini API key and a successful live Gemini response.
- Missing keys, API failures, malformed JSON and incomplete model output produce a visible error. No hard-coded or simulated result is substituted.
- No preloaded merchant, invoice, claim, policy, payment or payout data exists.
- The only external API currently called by the application is Google Gemini. No Paytm, insurer, GST, KYB, GPS, weather, wallet, payment or settlement system is connected.

The app defaults to `gemini-3.8-flash`. The selector also offers `gemini-3.6-flash` and `gemini-3.5-flash-lite`; all three model IDs are listed in Google's current API documentation:

- [Gemini 3.8 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash)
- [Gemini 3.6 Flash](https://ai.google.dev/gemini-api/docs/models/gemini-3.6-flash)
- [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite)

## Run locally

Requirements: JDK 17 or newer, Maven 3.8+, internet connectivity and a Google Gemini API key.

**Windows:** extract the ZIP and double-click `run.bat`. Enter your Gemini API key in the terminal. The launcher runs `mvn test`, stops if tests fail, then starts the Spring Boot server and opens `http://localhost:8080`.

**macOS/Linux:**

```bash
export GEMINI_API_KEY="your_key"
./run.sh
```

To run manually:

```bash
mvn test
mvn spring-boot:run
```

You can also set the key through **Configure AI** in the app. The key is held in server memory and is never returned by the configuration endpoint. A key is only marked as present until the first successful Gemini request verifies actual API access. Use a paid/approved processor arrangement before submitting real merchant or customer personal data; the app cannot detect the key's data tier.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/v1/health` | Runtime and Gemini-key readiness |
| GET | `/api/v1/config` | Active model and key-presence status (never returns key) |
| POST | `/api/v1/config/gemini` | Set/clear the Gemini key and model for this process |
| POST | `/api/v1/assessments` | Live AI shop-photo and invoice evidence assessment |
| POST | `/api/v1/incidents` | Live AI baseline-versus-incident photo comparison |
| DELETE | `/api/v1/assessments/{assessmentId}` | Delete the assessment and stored baseline image from memory |

## Privacy and regulated use

The UI requires an affirmative checkbox before sending each set of images to Gemini. This is a local prototype control, not a full consent-management system. Google documents that Free Tier content may be used to improve Google products, while Paid Tier content is not; the app cannot identify the API tier. **Do not submit real merchant/customer personal documents through a Free Tier key.** For a real pilot, use a Paytm-approved paid/enterprise processor arrangement, confirm applicable terms, and complete legal, security and processor reviews. Paid Tier alone does not establish DPDP compliance.

The app has no authentication, role-based access, durable consent ledger, formal data-principal rights workflow, encrypted persistent storage, database, audit store, formal retention scheduler, API rate limiting, or production monitoring. Do not expose this local build to the public internet. Use only images you are authorised to process and redact unrelated personal/third-party information.

## Operating model

- Proposed distribution entity: Paytm Insurance Broking Pvt. Ltd. (PIBPL), subject to its broker obligations, product governance and operational approval.
- A licensed general insurer must own product wording, eligibility, premium, underwriting, policy issuance, exclusions, claim assessment and settlement decisions.
- This application prepares evidence for people. It does not underwrite risk, bind cover, collect premium, issue policies, adjudicate claims or transfer funds.
- No PPBL wallet/payment-bank route is assumed. Any future premium collection must follow the chosen insurer's authorised collection route and the approved PIBPL process for that product.
- Paytm merchant/account/GMV/KYB/UPI data may only be added through authorised systems, a defined lawful purpose and appropriate notice/consent. Nothing is silently accessed today.

See `PITCH_ONE_PAGER.md` for the target segment, market sizing, Paytm's right to win, regulatory route and 45-day pilot.


## 2.5-Minute Google Drive Demo Recording Script (Ready to Record)

1. **0:00 – 0:20 (Hook & Live AI Readiness):** Open `http://localhost:8080`. Show the **LIVE GEMINI READY • gemini-3.8-flash** badge and the 4 KPI cards (100% Live Fail-Closed AI, 1.99 Cr MoSPI Retail Proxy, PIBPL Reg. 700, 45-Day Pilot). Briefly expand the collapsible **Scope & Compliance Notice** to show judges regulatory maturity without cluttering the screen.
2. **0:20 – 1:15 (Workflow 1 — Live Pre-Incident Evidence Assessment):** Click **⚡ Load Synthetic Demo Kit (Non-PII)** (loads synthetic shop + wholesale GST invoice thumbnails cleanly—zero real PII on a Free Tier key!). Tick the explicit AI consent checkbox and click **Run live AI evidence assessment**. Walk judges through the real Gemini 3.8 Flash output: observed kirana shelving, Voltas deep freezer, exposed MCB wiring safety observation, extracted GST invoice fields, server-side `TEXT_MATCH` checks, and reviewer evidence gaps.
3. **1:15 – 1:55 (Workflow 2 — Live Before-vs-After Incident Comparison):** Switch to **Tab 2**. Note the stored baseline Assessment ID. Click **⚡ Load Synthetic Incident Photo (Non-PII)**, tick consent, and click **Compare incident evidence with AI**. Show Gemini's live structural continuity assessment, observed water/soot damage differences, and explicit decision boundaries for the insurer's claims team.
4. **1:55 – 2:20 (Fail-Closed & Privacy Controls):** Click **Download evidence JSON** and show **Delete assessment and baseline** wiping the baseline image from JVM memory. Mention that clearing the Gemini key makes both workflows fail cleanly (`503`)—proving AI is the core engine.
5. **2:20 – 2:40 (Paytm Business Case & 45-Day Pilot):** Open **Tab 3** to highlight PIBPL Reg. 700, exclusion of PPBL (cancelled Apr 2026), Phase 1 → Phase 2 Paytm moat, illustrative ₹32–₹82 Cr GWP upside, and the single 45-day prove/kill metric (≥50% staff time reduction).

## Synthetic Non-PII Demo Assets (`demo-samples/`)
Three synthetic, zero-PII test images are included in `demo-samples/` (and wired into the UI's synthetic loader buttons) so you can safely demonstrate live Gemini Vision without exposing real merchant personal documents:
- `demo-samples/sharma_kirana_shop.jpg`
- `demo-samples/sharma_wholesale_bill.jpg`
- `demo-samples/sharma_damaged_shop.jpg`
