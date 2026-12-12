# Paytm VyaparKavach AI — 1-Page Pitch Proposal

### 1. Team & Theme
- **Team:** Quorum3 (3 Software Engineers — Java/Spring Boot, Multimodal AI, Full-Stack)
- **Theme:** **4. Insurance: from afterthought to default** — *Insurance for the merchant's business ("Shops, stock, devices, staff, and liability are largely unprotected")*

### 2. Customer & Problem
India's independent kirana and neighbourhood general-trade retailers hold ₹3L–₹30L of stock in physical shops without ERP inventory systems. Insurers avoid micro-SMB commercial cover because manual pre-risk surveys and manual claims intake cost ₹1,500–₹3,000+ per shop—destroying unit economics on small-ticket policies. Shop photos, paper distributor bills, and post-incident photos stay unstructured, forcing slow manual transcription and high drop-off.

### 3. The Idea & Core AI Engine ("Remove AI" Test)
**Paytm VyaparKavach AI** is a multimodal merchant-evidence copilot for **Paytm Insurance Broking Pvt. Ltd. (PIBPL)** and partner general insurers across two critical workflows:
1. **Pre-Incident Evidence Assessment:** Live Google Gemini (`gemini-3.8-flash`) analyzes a merchant's shop photograph and supplier GST invoice—extracting visible business type, shelving/storage, fixed assets, safety hazards, invoice line items, and evidence gaps. Spring Boot then runs deterministic text-consistency checks (business name & GSTIN) to build an insurer-reviewable evidence pack.
2. **Post-Incident Visual Comparison:** After a fire, flood, or burglary, Gemini compares the stored baseline shop photo against the new incident photo—assessing structural continuity, visible damage changes, image quality, and follow-up evidence needed by the insurer's claims team.

**Remove-AI Test:** Remove Gemini and the product stops working completely. Both workflows **fail closed** (returning HTTP 503 with zero offline simulation or hard-coded fallback) when Gemini is unconfigured or returns invalid JSON. AI prepares evidence for human reviewers; the licensed insurer retains all underwriting, pricing, and claim-settlement decisions.

### 4. Size of Prize & 12–24 Month Capture
- **Target Segment:** Independent kirana and general-trade retailers already using Paytm merchant products (expanding to pharmacies, apparel, and electronics post-validation).
- **Sourced Market Proxy:** MoSPI ASUSE 2023–24 estimates **7.34 crore** unincorporated non-agricultural establishments, with **27.07%** in *"Other retail trade"* (**~1.99 crore establishments**). Paytm separately reports **5.2 crore registered merchants** and **1.64 crore cumulative subscription merchants including devices** (Q2 FY27).
- **Phase 1 Rollout (Months 1–24):** **10,000–25,000 active, opted-in merchant accounts** submitting AI evidence packs (~0.06%–0.15% of Paytm's 1.64 Cr device-subscription base) upon PIBPL and insurer partner sign-off.
- **Illustrative Phase 2 Commercial Scenario (Post-Pilot Scale):** Reaching **1%–2%** of Paytm's device-subscription base (**1.6L–3.3L shops**) on an illustrative ₹2,000–₹2,500 standard Bharat Sookshma Udyam Suraksha (BSUS) policy translates to **₹32–₹82 Cr illustrative GWP** and **₹5–₹15 Cr illustrative recurring PIBPL broking revenue** (15%–18% commission; *illustrative planning scenario only, pending insurer-approved product pricing and conversion rates*).

### 5. Paytm's Right to Win
- **Phase 1 (Distribution + Licensed Rail):** Paytm's 5.2 Cr merchant footprint, 1.64 Cr device-subscription base, and wholly owned **PIBPL** (IRDAI Direct Life & General Broker, **Reg. No. 700**, renewed 10 Feb 2026 and valid **17 Feb 2026 – 16 Feb 2029**) eliminate standalone insurtech acquisition costs.
- **Phase 2 (Uncopiable Paytm Moat — Roadmap):** Once Phase 1 proves intake efficiency, Paytm can layer in **consent-based Soundbox/EDC turnover signals** (helping partner insurers validate Sum Insured bands accurately) and **insurer-authorised recurring premium collection**—turning merchant protection into a high-retention Soundbox lock-in that competitors without broking + device rails cannot easily copy. *(Not connected in today's local prototype.)*

### 6. Regulatory Realism & Operating Route
- **IRDAI:** Distributed exclusively via **PIBPL (Reg. No. 700)**. Licensed general insurers own product wording (e.g., BSUS), underwriting, policy issuance, and claim settlement; Paytm takes **zero balance-sheet underwriting risk**.
- **RBI / NPCI / SEBI / Cross-Border:** Zero wallet, stored value, UPI mandate, settlement deduction, securities, or cross-border flow in scope. Explicitly excludes **Paytm Payments Bank (PPBL)** (RBI cancelled PPBL's banking licence effective **24 April 2026**; wound up July 2026). Future premium collection uses only insurer-authorised routes approved by PIBPL.
- **DPDP Act & AI Data Governance:** Enforces affirmative opt-in consent, magic-byte MIME verification, JSON-escaped prompts against injection, and memory-only baseline deletion (`DELETE /api/v1/assessments/{id}`). Designed ahead of the phased DPDP commencement (**13 Nov 2025 → 13 Nov 2026 → 13 May 2027**). Because Google's Free Tier permits product-improvement use while Paid Tier does not, real-data pilots strictly require a Paytm-approved paid/enterprise Gemini processor agreement and legal/security review.

### 7. Smallest Test (45-Day Pilot)
- **Scope:** 45-day controlled pilot with **200–300 opted-in kirana/general-trade retailers** across two urban clusters, run jointly by Paytm, PIBPL, and one licensed general insurer. Insurer staff validate 100% of AI evidence packs against manual intake.
- **Single Prove / Kill Metric:** **Reduce median active staff time to prepare a complete, insurer-reviewable evidence file by ≥50%** vs. manual intake, without breaching pre-agreed factual accuracy and auditability guardrails. If it misses 50%, stop or redesign before scaling.

### 8. What We Need
- **Team:** 1 PM, 2 Java/Full-Stack Engineers, 1 Applied AI Engineer, 1 PIBPL Compliance & Insurer Partnerships Lead.
- **Budget & Infrastructure:** Paid/enterprise Gemini API processor tier (~₹2–₹5/pack), lightweight consent/audit storage, and 2-cluster merchant recruitment nudges (~₹8–₹12L for 45 days).
- **Partners & Approvals:** 1 licensed general insurer partner (BSUS workflow), PIBPL product/compliance approval, and DPDP security sign-off before processing live merchant documents.
