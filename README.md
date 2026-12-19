# Paytm VyaparKavach AI — Merchant Shop Insurance Copilot

**Team Triad** | **Paytm Build for India AI Hackathon** | **Track 4:** *Insurance: from afterthought to default*

> **AI-powered shop insurance embedded directly inside the Paytm for Business app** — eliminating the ₹1,500–₹3,000 physical pre-risk survey with live multimodal AI, a 4-layer anti-fraud shield, and insurer-ready claim dossiers.

---

## Why This Exists

- **1.99 crore** unincorporated retail shops operate in India (*MoSPI ASUSE 2023–24*), yet **80–85%** carry zero shop insurance.
- Sending a physical surveyor (~₹2,000) destroys insurer unit economics on a ₹2,000–₹3,000/year **IRDAI BSUS** policy (**123.2% Combined Ratio → −₹69.5L loss** on 10,000 shops).
- Replacing the pre-risk physical visit with live AI desk review (~₹150/shop) flips the insurer to a **61.5% Combined Ratio (+₹1.15 Cr profit)** while **PIBPL (IRDAI Reg. No. 700)** earns 15–18% broking commission at ₹2–₹5 AI cost (~98.7% gross margin) with **zero claim liability**.

---

## Live Features in This Build (`v6`)

### 1. Dual Desktop Workbench + Live Paytm for Business Phone Mirror
- **Side-by-Side View (`http://localhost:8080`):** Full desktop workbench on the left synced in real time to a **Paytm for Business** Android phone mirror on the right (*Today's Collection*, *Shop Insurance* tile next to *Merchant Loans*, live status updates, and Soundbox voice toasts).
- **Standalone Mobile Prototype (`http://localhost:8080/mobile.html`):** Full-screen mobile web app with native phone camera capture (`capture="environment"`), real browser GPS, and English/Hindi Soundbox voice playback.

### 2. Phase 1 — 100% Live Fail-Closed AI Shop & GST Bill Assessment
- **Inputs:** One shop photograph + one recent wholesale GST invoice (wired for optional 15–30s walkthrough videos in production) with explicit DPDP opt-in consent.
- **Live Google Gemini 3 Flash Vision & OCR:** Identifies visible fixed assets (freezers, shelves, counters, extinguishers, Paytm QR/Soundbox), flags fire/electrical hazards with severity ratings, and extracts invoice supplier, buyer, GSTIN, date, and total amount.
- **Deterministic Spring Boot Guardrails:** Binary magic-byte image validation (9 MB cap), prompt-injection input escaping, strict JSON schema checks, and Java text-consistency verification for business name and GSTIN.

### 3. Phase 2 — 4-Layer Fraud Shield, Daily Quote & Monsoon Relief *(Sandbox)*
Grounded directly in your **live Phase 1 Gemini extractions** (real OCR invoice total, detected assets, and hazards) paired with clearly labeled simulated Paytm telemetry:
- **4-Layer Anti-Fraud Shield (100-Point Trust Score):**
  1. **Visual Binding (`−30`):** Gemini confirms shop signage and Paytm QR/Soundbox in frame.
  2. **120m Phone-App GPS Lock (`−30`):** Haversine distance check via the **Paytm for Business phone app** (supports real browser GPS; explicitly accounts for the Soundbox having a 4G SIM without GPS).
  3. **Invoice & GSTIN Match (`−20`):** Deterministic Spring Boot validation against merchant profile.
  4. **3-Signal Sales Lie-Detector (`−30`):** Blends `55%` Paytm GMV stock (scaled for cash share) + `25%` Invoice (`×3` shelf proxy) + `20%` Vision assets; variances `>65%` fail and cap insured stock at `1.25×` Paytm sales.
- **3-in-1 Product Bundle & Daily Settlement Preview:** Illustrative BSUS fire/flood cover + Burglary/theft add-on + festive stock surge slider, showing ~₹7–₹10/day micro-deductions (with bank UPI AutoPay/eNACH fallback) and live EN/HI Soundbox voice confirmation.
- **Parametric Monsoon Rider:** Simulates 24h IMD pin-code rainfall (`≥ 85 mm`) triggering an automatic ₹5,000 relief payout to bridge the standard BSUS deductible.

### 4. Claim & Dossier — Live Before-vs-After Diff & Police FIR OCR
- Compares a post-incident shop photograph against the Day-1 baseline held in server RAM to verify **premises continuity (`CONSISTENT` / `REVIEW`)** and tag severity-rated damage areas.
- Extracts structured fields from an optional **Police FIR / Fire Brigade report** via live Gemini OCR for bundled burglary and fire claims.
- Exports a **Unified Claim Dossier** (printable PDF view + downloadable JSON) combining Phase 1 evidence, Phase 2 trust checks, before/after comparison, and FIR OCR—ready for insurer desk review under IRDAI's ₹1 Lakh no-survey rule.

---

## AI-Core Guarantee ("Remove AI" Test)

- **Strictly Fail-Closed:** Both Phase 1 and Claim & Dossier workflows require a live Google Gemini API response. Missing keys, network failures, or malformed JSON return **`HTTP 503`**—zero mocked or hard-coded AI fallbacks.
- **Model Failover:** Defaults to **`gemini-3.8-flash`** with automatic live `503`/`429` failover to **`gemini-3.6-flash`** and **`gemini-3.5-flash-lite`**.
- **Clear Live vs. Sandbox Boundary:** The only external API called is Google Gemini. Paytm MID ledgers, Soundbox telemetry, IMD rainfall feeds, and settlement schedules in Phase 2 are clearly labeled sandbox simulations.

---

## Tech Stack

- **Backend:** Java 17, Spring Boot, Maven, JUnit (**12 automated tests**)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+), Browser Geolocation API, Web Speech API (`speechSynthesis`), FileReader/Camera API
- **AI Engine:** Google Gemini 3 Flash REST API (`generativelanguage.googleapis.com/v1beta`)
- **Storage & Privacy:** Ephemeral in-memory `ConcurrentHashMap` (zero disk/DB persistence; instant deletion via `DELETE /api/v1/assessments/{id}`)
- **Packaging:** Docker (`Dockerfile`), `run.bat` (Windows), `run.sh` (macOS/Linux)

---

## Quick Start (Run Locally)

**Prerequisites:** JDK 17+, Maven 3.8+, internet access, and a Google Gemini API key.

### Windows
Double-click `run.bat` and paste your Gemini API key when prompted. It runs `mvn test`, starts Spring Boot, and opens `http://localhost:8080`.

### macOS / Linux
```bash
export GEMINI_API_KEY="your_api_key"
./run.sh
