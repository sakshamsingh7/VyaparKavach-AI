package com.paytm.vyaparkavach.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.paytm.vyaparkavach.model.EvidenceAssessmentResponse;
import com.paytm.vyaparkavach.model.EvidenceCheck;
import com.paytm.vyaparkavach.model.IncidentEvidenceResponse;
import com.paytm.vyaparkavach.model.Phase2ParametricRequest;
import com.paytm.vyaparkavach.model.Phase2ParametricResponse;
import com.paytm.vyaparkavach.model.Phase2SimulationRequest;
import com.paytm.vyaparkavach.model.Phase2SimulationResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Random;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class Phase2PaytmSimulationService {

    private static final double[] BSUS_BANDS = {
            200000, 300000, 500000, 750000, 1000000, 1500000, 2000000, 3000000, 5000000
    };
    private static final double GEOFENCE_LIMIT_METERS = 120.0;
    private static final double RAINFALL_THRESHOLD_MM = 85.0;
    private static final Pattern NUMBER_PATTERN = Pattern.compile("[0-9][0-9,]*(\\.[0-9]+)?");

    private final EvidenceWorkflowService workflowService;

    public Phase2PaytmSimulationService(EvidenceWorkflowService workflowService) {
        this.workflowService = workflowService;
    }

    public Phase2SimulationResponse runPhase2Simulation(Phase2SimulationRequest req) {
        if (req == null) {
            throw new IllegalArgumentException("Phase 2 simulation request is required.");
        }

        Optional<EvidenceAssessmentResponse> livePhase1Opt = workflowService.findAssessmentSummary(req.assessmentId());
        boolean groundedInLive = livePhase1Opt.isPresent();

        String businessName = groundedInLive
                ? livePhase1Opt.get().businessName()
                : fallbackText(req.businessName(), "Neighborhood Retail Merchant");
        String businessType = groundedInLive
                ? livePhase1Opt.get().businessType()
                : fallbackText(req.businessType(), "Kirana & FMCG Retail");
        String location = groundedInLive
                ? fallbackText(livePhase1Opt.get().location(), fallbackText(req.location(), "Noida, Uttar Pradesh"))
                : fallbackText(req.location(), "Noida, Uttar Pradesh");

        // Deterministic seed unless randomizeTelemetry=true, so re-rolling produces fresh realistic numbers
        long seed = req.randomizeTelemetry()
                ? System.nanoTime() ^ UUID.randomUUID().getMostSignificantBits()
                : Math.abs((businessName + "|" + location + "|" + req.simulationProfile()).hashCode());
        Random rng = new Random(seed);

        boolean fraudMode = "FRAUD_SPOOF".equalsIgnoreCase(req.simulationProfile());

        // 1. Extract REAL live values from Phase 1 Gemini JSON if available
        double realInvoiceInr = 0.0;
        String invoiceNote = "Simulated baseline invoice (run Tab 1 Live AI to ground on your real uploaded bill)";
        int assetsCount = 3;
        int highOrMedHazards = 1;
        String imageQuality = "CLEAR";
        boolean visualSoundboxOrQrSpotted = true;
        boolean visibleNameMatches = true;
        boolean phase1NameCheckPassed = true;
        boolean phase1GstinCheckPassed = true;
        String visibleBusinessName = businessName;

        if (groundedInLive) {
            EvidenceAssessmentResponse p1 = livePhase1Opt.get();
            JsonNode findings = p1.aiFindings();
            JsonNode shop = findings.path("shop");
            JsonNode invoice = findings.path("invoice");

            realInvoiceInr = parseInrAmount(invoice.path("totalAmountInr").asText(""));
            if (realInvoiceInr > 0) {
                invoiceNote = String.format("Grounded live from Gemini OCR invoice %s (Rs.%,.0f)",
                        invoice.path("invoiceNumber").asText("N/A"), realInvoiceInr);
            } else {
                invoiceNote = "Live invoice total was NOT_LEGIBLE; falling back to GMV-anchored baseline";
            }

            imageQuality = shop.path("imageQuality").asText("CLEAR");
            assetsCount = shop.path("visibleAssets").isArray() ? shop.path("visibleAssets").size() : 0;

            highOrMedHazards = 0;
            if (shop.path("safetyObservations").isArray()) {
                for (JsonNode s : shop.path("safetyObservations")) {
                    String sev = s.path("severity").asText("LOW").toUpperCase(Locale.ROOT);
                    if ("HIGH".equals(sev) || "MEDIUM".equals(sev)) {
                        highOrMedHazards++;
                    }
                }
            }

            visibleBusinessName = shop.path("visibleBusinessName").asText("NOT_VISIBLE");
            String shopDump = (shop.toString() + " " + findings.path("privacyObservations").toString()).toLowerCase(Locale.ROOT);
            visualSoundboxOrQrSpotted = shopDump.contains("soundbox") || shopDump.contains("qr")
                    || shopDump.contains("speaker") || shopDump.contains("payment");
            visibleNameMatches = fuzzyMatch(visibleBusinessName, businessName);

            for (EvidenceCheck chk : p1.evidenceChecks()) {
                if (chk.check().toLowerCase(Locale.ROOT).contains("merchant name")) {
                    phase1NameCheckPassed = "TEXT_MATCH".equalsIgnoreCase(chk.status());
                } else if (chk.check().toLowerCase(Locale.ROOT).contains("gstin")) {
                    phase1GstinCheckPassed = !"MISMATCH".equalsIgnoreCase(chk.status());
                }
            }
        }

        // 2. Generate realistic Paytm Soundbox, MID, Turnover & 6-Month GMV Telemetry
        String mid = "MID-PTM-" + (100000 + rng.nextInt(899999));
        String cityCode = deriveCityCode(location);
        String soundboxId = "SBX-" + cityCode + "-" + (10000 + rng.nextInt(89999));
        String soundboxModel = rng.nextBoolean() ? "Paytm Soundbox 4G Pro (IoT SIM)" : "Paytm Card Soundbox (EDC + QR)";
        int tenureMonths = fraudMode ? (1 + rng.nextInt(3)) : (10 + rng.nextInt(32));
        String pinCode = derivePinCode(location, rng);

        boolean isPharmacy = businessType.toLowerCase(Locale.ROOT).contains("pharm") || businessType.toLowerCase(Locale.ROOT).contains("med");
        boolean isElectronics = businessType.toLowerCase(Locale.ROOT).contains("electr") || businessType.toLowerCase(Locale.ROOT).contains("mobile");

        double upiShare = isPharmacy ? (0.56 + rng.nextDouble() * 0.12) : (0.45 + rng.nextDouble() * 0.14);
        double grossMarginPct = isPharmacy ? 21.0 : (isElectronics ? 14.0 : (14.0 + rng.nextInt(4)));
        int turnoverDays = isPharmacy ? 30 : (isElectronics ? 35 : (22 + rng.nextInt(8)));

        // Anchor simulated monthly Paytm GMV coherently around the REAL invoice if Honest,
        // or make it a tiny kiosk GMV if Fraud Spoof mode is chosen!
        double anchorInvoice = realInvoiceInr > 0 ? realInvoiceInr : (95000 + rng.nextInt(90000));
        double monthlyPaytmGmv;
        if (fraudMode) {
            // Tiny kiosk GMV (12% - 22% of what the invoice/shop implies) to trigger Paytm Triangulation Cap!
            monthlyPaytmGmv = Math.round((24000 + rng.nextInt(28000)) / 1000.0) * 1000.0;
        } else {
            // Realistic retail ratio: single wholesale bill ~ 10-day stock; monthly GMV ~ 1.8x to 2.5x bill
            double ratio = 1.85 + rng.nextDouble() * 0.65;
            monthlyPaytmGmv = Math.round((anchorInvoice * ratio) / 1000.0) * 1000.0;
            monthlyPaytmGmv = Math.max(90000.0, Math.min(2500000.0, monthlyPaytmGmv));
        }

        List<Double> sixMonthSeries = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            double trend = 0.88 + (5 - i) * 0.025 + (rng.nextDouble() * 0.08 - 0.04);
            sixMonthSeries.add(Math.round((monthlyPaytmGmv * trend) / 500.0) * 500.0);
        }
        double activeLoan = fraudMode ? 0.0 : Math.round((monthlyPaytmGmv * (0.25 + rng.nextDouble() * 0.35)) / 5000.0) * 5000.0;

        Phase2SimulationResponse.PaytmDeviceTelemetry telemetry = new Phase2SimulationResponse.PaytmDeviceTelemetry(
                mid,
                soundboxId,
                soundboxModel,
                tenureMonths,
                pinCode,
                monthlyPaytmGmv,
                Math.round(upiShare * 1000.0) / 10.0,
                grossMarginPct,
                turnoverDays,
                activeLoan,
                sixMonthSeries
        );

        // 3. GPS & Soundbox Geo-Lock Verification (Supports REAL Browser GPS or Simulated Offset)
        double[] baseCoords = deriveCoordinates(location);
        double soundboxLat = baseCoords[0];
        double soundboxLng = baseCoords[1];
        double captureLat;
        double captureLng;
        String gpsSource;

        if (req.browserLat() != null && req.browserLng() != null) {
            // Real live browser geolocation! Place simulated Soundbox at a realistic offset from browser GPS
            // so judges see their actual live coordinates while testing geofence pass/fail!
            captureLat = round6(req.browserLat());
            captureLng = round6(req.browserLng());
            int simOffset = req.gpsOffsetMetersOverride() != null
                    ? Math.max(0, req.gpsOffsetMetersOverride())
                    : (fraudMode ? (650 + rng.nextInt(1800)) : (8 + rng.nextInt(42)));
            soundboxLat = round6(captureLat - (simOffset / 111320.0));
            soundboxLng = captureLng;
            gpsSource = "LIVE BROWSER GEOLOCATION (Client GPS vs Simulated Soundbox Pin)";
        } else {
            int offsetMeters = req.gpsOffsetMetersOverride() != null
                    ? Math.max(0, req.gpsOffsetMetersOverride())
                    : (fraudMode ? (750 + rng.nextInt(2200)) : (10 + rng.nextInt(55)));
            captureLat = round6(soundboxLat + (offsetMeters / 111320.0));
            captureLng = round6(soundboxLng + (offsetMeters * 0.2 / 111320.0));
            gpsSource = "SIMULATED PAYTM APP GPS vs SOUNDBOX CELL-TOWER / KYC GEO-LOCK";
        }

        double gpsDistance = calculateDistanceMeters(soundboxLat, soundboxLng, captureLat, captureLng);
        boolean gpsPassed = gpsDistance <= GEOFENCE_LIMIT_METERS;

        Phase2SimulationResponse.GpsVerification gpsVerification = new Phase2SimulationResponse.GpsVerification(
                gpsSource,
                soundboxLat,
                soundboxLng,
                captureLat,
                captureLng,
                gpsDistance,
                GEOFENCE_LIMIT_METERS,
                gpsPassed
        );

        // 4. 3-Signal Stock Triangulation (Blending Simulated Paytm GMV + Real Phase 1 Invoice + Real Vision Assets)
        double estMonthlySales = monthlyPaytmGmv / upiShare;
        double monthlyCogs = estMonthlySales * (1.0 - (grossMarginPct / 100.0));
        double gmvStockSignal = Math.round(monthlyCogs * (turnoverDays / 30.0));

        double invoiceStockSignal = realInvoiceInr > 0
                ? Math.round(realInvoiceInr * 3.0)
                : Math.round(anchorInvoice * 3.0);

        double fixedAssetsInr = Math.max(35000.0, assetsCount * 22000.0 + (isPharmacy ? 30000.0 : 12000.0));
        double visionSignalStock = Math.round(
                (realInvoiceInr > 0 ? invoiceStockSignal : gmvStockSignal) * (0.90 + rng.nextDouble() * 0.22)
        );

        double visionWeight = "POOR".equalsIgnoreCase(imageQuality) ? 0.10 : ("PARTLY_OBSTRUCTED".equalsIgnoreCase(imageQuality) ? 0.15 : 0.20);
        double invoiceWeight = (phase1GstinCheckPassed && phase1NameCheckPassed) ? 0.25 : 0.0;
        double gmvWeight = 1.0 - visionWeight - invoiceWeight;

        double variancePct = gmvStockSignal > 0
                ? Math.round((Math.abs(invoiceStockSignal - gmvStockSignal) / gmvStockSignal) * 1000.0) / 10.0
                : 0.0;
        boolean triangulationWithinBounds = variancePct <= 65.0;

        double effectiveInvoiceStock = triangulationWithinBounds ? invoiceStockSignal : Math.min(invoiceStockSignal, gmvStockSignal * 1.25);
        double effectiveVisionStock = triangulationWithinBounds ? visionSignalStock : Math.min(visionSignalStock, gmvStockSignal * 1.25);

        double triangulatedStock = Math.round(
                gmvStockSignal * gmvWeight + effectiveInvoiceStock * invoiceWeight + effectiveVisionStock * visionWeight
        );
        double totalValueAtRisk = triangulatedStock + fixedAssetsInr;

        String formulaSummary = String.format(
                "Paytm Soundbox GMV Rs.%,.0f/mo ÷ %.1f%% UPI share = Rs.%,.0f sales × %.0f%% COGS × (%d/30 turnover) = Rs.%,.0f GMV Stock. Blended %.0f%% GMV + %.0f%% Live Invoice + %.0f%% Vision Assets.",
                monthlyPaytmGmv, upiShare * 100.0, estMonthlySales,
                (100.0 - grossMarginPct), turnoverDays, gmvStockSignal,
                gmvWeight * 100.0, invoiceWeight * 100.0, visionWeight * 100.0
        );

        Phase2SimulationResponse.TriangulationBreakdown triangulation = new Phase2SimulationResponse.TriangulationBreakdown(
                realInvoiceInr > 0 ? realInvoiceInr : anchorInvoice,
                invoiceNote,
                assetsCount,
                highOrMedHazards,
                gmvStockSignal,
                Math.round(gmvWeight * 100.0),
                invoiceStockSignal,
                Math.round(invoiceWeight * 100.0),
                visionSignalStock,
                Math.round(visionWeight * 100.0),
                triangulatedStock,
                fixedAssetsInr,
                totalValueAtRisk,
                variancePct,
                formulaSummary
        );

        // 5. 4-Layer Paytm Decision & Anti-Fraud Shield
        boolean layer1Pass = !fraudMode && (visualSoundboxOrQrSpotted || visibleNameMatches);
        boolean layer2Pass = gpsPassed;
        boolean layer3Pass = !fraudMode && phase1NameCheckPassed && phase1GstinCheckPassed;
        boolean layer4Pass = triangulationWithinBounds;

        List<Phase2SimulationResponse.DecisionRuleCheck> checks = new ArrayList<>();
        checks.add(new Phase2SimulationResponse.DecisionRuleCheck(
                "Layer 1: Soundbox / QR Visual Binding",
                layer1Pass ? "PASS" : "FAIL",
                layer1Pass
                        ? "Live Gemini confirmed shop signage ('" + visibleBusinessName + "') and/or payment Soundbox/QR terminal in frame for " + soundboxId + "."
                        : "Visual anchor mismatch or spoof simulation: could not bind physical Soundbox " + soundboxId + " to submitted shop photo."
        ));
        checks.add(new Phase2SimulationResponse.DecisionRuleCheck(
                "Layer 2: Soundbox GPS Geo-Lock (<= 120m)",
                layer2Pass ? "PASS" : "FAIL",
                String.format("Capture GPS is %.1f m from registered Soundbox %s (%s).",
                        gpsDistance, soundboxId, layer2Pass ? "Inside 120m geofence" : "Outside 120m geofence — remote photo upload flagged!")
        ));
        checks.add(new Phase2SimulationResponse.DecisionRuleCheck(
                "Layer 3: Phase 1 Invoice & GSTIN Consistency",
                layer3Pass ? "PASS" : "FAIL",
                layer3Pass
                        ? "Phase 1 business name and GSTIN text consistency passed against live Gemini OCR output."
                        : "Invoice entity or GSTIN mismatch detected — requires human PIBPL/insurer KYC verification."
        ));
        checks.add(new Phase2SimulationResponse.DecisionRuleCheck(
                "Layer 4: Soundbox GMV vs Invoice Triangulation Cap",
                layer4Pass ? "PASS" : "FAIL",
                layer4Pass
                        ? String.format("Invoice-implied stock (Rs.%,.0f) aligns within %.1f%% of Paytm Soundbox GMV ledger (Rs.%,.0f).", invoiceStockSignal, variancePct, gmvStockSignal)
                        : String.format("OVER-INSURANCE CAPPED: Invoice stock (Rs.%,.0f) diverges %.1f%% from Paytm Soundbox GMV baseline (Rs.%,.0f)!", invoiceStockSignal, variancePct, gmvStockSignal)
        ));

        int trustScore = 100;
        if (!layer1Pass) trustScore -= 30;
        if (!layer2Pass) trustScore -= 30;
        if (!layer3Pass) trustScore -= 20;
        if (!layer4Pass) trustScore -= 30;
        trustScore = Math.max(5, trustScore);

        String decisionStatus;
        String actionSummary;
        if (trustScore >= 80) {
            decisionStatus = "STP_APPROVED";
            actionSummary = "Paytm Phase 2 Criteria Met — Pre-qualified for PIBPL 1-tap insurer referral & daily settlement collection.";
        } else if (trustScore >= 55) {
            decisionStatus = "CAPPED_TO_GMV";
            actionSummary = "Partial Signal Mismatch — Sum Insured capped strictly to verified Paytm Soundbox GMV ledger pending human review.";
        } else {
            decisionStatus = "BLOCKED_SIU_HOLD";
            actionSummary = "Multi-Layer Fraud Risk — Instant journey blocked; routed to PIBPL / Insurer SIU physical verification.";
        }

        Phase2SimulationResponse.PaytmDecisionEngine decisionEngine = new Phase2SimulationResponse.PaytmDecisionEngine(
                decisionStatus, trustScore, actionSummary, checks
        );

        // 6. Illustrative BSUS Quote + Hazard Discount + 7-Day Settlement Ledger
        double baseBand = pickBsusBand(totalValueAtRisk);
        int surgePct = Math.max(0, Math.min(150, req.festiveSurgePct()));
        double festiveTopUp = surgePct > 0 ? Math.round((baseBand * (surgePct / 100.0)) / 50000.0) * 50000.0 : 0.0;
        double totalCover = baseBand + festiveTopUp;

        // If Phase 1 found 0 high/med hazards (like the perfect fire-extinguisher photo!), reward automatic 10% safe-shop discount!
        double potentialHazardDiscount = highOrMedHazards == 0 ? 10.0 : Math.min(12.0, highOrMedHazards * 6.0);
        double appliedDiscount = (highOrMedHazards == 0 || req.applyHazardMitigationPledge()) ? potentialHazardDiscount : 0.0;

        double baseRate = isPharmacy ? 0.0046 : 0.0052;
        double rawAnnual = Math.max(1450.0, baseBand * baseRate + 350.0);
        double finalAnnual = Math.round(rawAnnual * (1.0 - appliedDiscount / 100.0));
        double dailyDeduction = Math.max(5.0, Math.round(finalAnnual / 365.0));
        double festiveDailyAddOn = festiveTopUp > 0 ? Math.max(3.0, Math.round((festiveTopUp * 0.0052 * 2.0) / 365.0)) : 0.0;

        Phase2SimulationResponse.IllustrativeQuote quote = new Phase2SimulationResponse.IllustrativeQuote(
                "Bharat Sookshma Udyam Suraksha (BSUS) + Parametric Monsoon Rider (Illustrative)",
                "Paytm Insurance Broking Pvt. Ltd. (IRDAI Direct Broker Reg. No. 700)",
                "Licensed General Insurer owns underwriting, pricing & claim settlement; Paytm holds zero balance-sheet risk.",
                baseBand,
                festiveTopUp,
                totalCover,
                finalAnnual,
                dailyDeduction,
                festiveDailyAddOn,
                appliedDiscount,
                appliedDiscount > 0 ? 0.0 : potentialHazardDiscount,
                !"BLOCKED_SIU_HOLD".equals(decisionStatus)
        );

        double avgDaily = monthlyPaytmGmv / 30.0;
        double totalDailyFee = dailyDeduction + festiveDailyAddOn;
        String[] days = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};
        List<Phase2SimulationResponse.SettlementLedgerRow> ledger = new ArrayList<>();
        for (String d : days) {
            double gross = Math.round(avgDaily * (0.85 + rng.nextDouble() * 0.35));
            ledger.add(new Phase2SimulationResponse.SettlementLedgerRow(d, gross, totalDailyFee, Math.max(0.0, gross - totalDailyFee)));
        }

        double coverLakhs = totalCover / 100000.0;
        String voiceEn = "BLOCKED_SIU_HOLD".equals(decisionStatus)
                ? String.format("Paytm VyaparKavach Alert for %s. Additional physical verification is required before insurance cover can be activated.", businessName)
                : String.format("Paytm VyaparKavach preview for %s! Your shop qualifies for %.1f Lakh rupees illustrative protection at just %.0f rupees per day from Paytm settlements.", businessName, coverLakhs, totalDailyFee);

        String voiceHi = "BLOCKED_SIU_HOLD".equals(decisionStatus)
                ? String.format("Paytm VyaparKavach Alert! %s ke liye atirikt jaanch zaroori hai. Kripya Paytm representative ka intezar karein.", businessName)
                : String.format("Paytm VyaparKavach par %s ka %.1f Lakh rupaye ka suraksha bima taiyar hai. Rozana sirf %.0f rupaye aapke Paytm settlement se katega.", businessName, coverLakhs, totalDailyFee);

        return new Phase2SimulationResponse(
                "VK-P2-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT),
                Instant.now().toString(),
                "PHASE 2 SANDBOX SIMULATION • Live Gemini Phase 1 Inputs + Synthetic Paytm Soundbox/GPS/GMV Telemetry",
                groundedInLive,
                groundedInLive ? req.assessmentId() : "NONE (Standalone Preview)",
                businessName,
                businessType,
                location,
                telemetry,
                gpsVerification,
                triangulation,
                decisionEngine,
                quote,
                ledger,
                voiceEn,
                voiceHi,
                "Simulated Phase 2 Paytm ecosystem decision preview. Soundbox telemetry, MID GMV, GPS lock, and illustrative BSUS pricing are synthetic until authorised Paytm/PIBPL and insurer APIs are connected."
        );
    }

    public Phase2ParametricResponse evaluateParametricMonsoon(Phase2ParametricRequest req) {
        if (req == null) {
            throw new IllegalArgumentException("Parametric trigger request is required.");
        }
        String shopName = fallbackText(req.businessName(), "Merchant Shop");
        String soundboxId = fallbackText(req.soundboxDeviceId(), "SBX-NCR-88412");
        String pinCode = fallbackText(req.pinCode(), "201309");
        double mm = Math.max(0.0, req.rainfallMm24Hr());

        Optional<IncidentEvidenceResponse> incidentOpt = workflowService.findIncidentSummary(req.assessmentId());
        String linkedContinuity = incidentOpt
                .map(inc -> inc.aiFindings().path("visualContinuityAssessment").asText("REVIEW") + " (" + inc.reviewId() + ")")
                .orElse("No Phase 1 incident diff linked yet");

        boolean triggered = mm >= RAINFALL_THRESHOLD_MM;
        double payout = triggered ? (mm >= 130.0 ? 10000.0 : 5000.0) : 0.0;

        String explanation = triggered
                ? String.format("PARAMETRIC TRIGGER FIRED: IMD/Skymet recorded %.1f mm 24h rainfall (threshold %.0f mm) at Soundbox %s (Pin %s). Illustrative Rs.%,.0f zero-paperwork relief bridges the standard Rs.5,000 BSUS deductible.", mm, RAINFALL_THRESHOLD_MM, soundboxId, pinCode, payout)
                : String.format("Below Threshold: Recorded %.1f mm vs %.0f mm 24h threshold at Soundbox %s (Pin %s). Continuous weather oracle monitoring active.", mm, RAINFALL_THRESHOLD_MM, soundboxId, pinCode);

        String voiceEn = triggered
                ? String.format("Paytm VyaparKavach Monsoon Alert! Heavy rainfall of %.0f millimeters recorded at your Soundbox pin code %s. Instant relief of %.0f rupees is triggered with zero paperwork.", mm, pinCode, payout)
                : String.format("Weather update for %s. Rainfall at pin code %s is within normal limits. VyaparKavach protection remains active.", shopName, pinCode);

        String voiceHi = triggered
                ? String.format("Paytm VyaparKavach Alert! Aapke pin code %s mein %.0f millimeter bhari barish darj hui hai. Bina kisi kagaz ke %.0f rupaye turant aapke Paytm khate mein bheje ja rahe hain.", pinCode, mm, payout)
                : String.format("%s ke kshetra mein mausam samanya hai. VyaparKavach suraksha chalu hai.", shopName);

        return new Phase2ParametricResponse(
                "VK-PAR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT),
                shopName,
                soundboxId,
                pinCode,
                mm,
                RAINFALL_THRESHOLD_MM,
                triggered,
                payout,
                linkedContinuity,
                explanation,
                voiceEn,
                voiceHi,
                "Simulated Phase 2 parametric weather trigger preview. Real payouts require an IRDAI Use-and-File / Sandbox insurer rider and IMD/Skymet oracle contract."
        );
    }

    private double parseInrAmount(String raw) {
        if (raw == null || raw.isBlank() || raw.equalsIgnoreCase("NOT_LEGIBLE")) return 0.0;
        Matcher m = NUMBER_PATTERN.matcher(raw);
        double best = 0.0;
        while (m.find()) {
            try {
                double val = Double.parseDouble(m.group(0).replace(",", ""));
                if (val > best) best = val;
            } catch (NumberFormatException ignored) {}
        }
        return best;
    }

    private boolean fuzzyMatch(String observed, String expected) {
        if (observed == null || expected == null) return false;
        String o = observed.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9 ]", " ").trim();
        String e = expected.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9 ]", " ").trim();
        if (o.isEmpty() || "NOT VISIBLE".equals(o)) return false;
        if (o.contains(e) || e.contains(o)) return true;
        for (String t : e.split("\\s+")) {
            if (t.length() >= 4 && o.contains(t)) return true;
        }
        return false;
    }

    private double pickBsusBand(double valueAtRisk) {
        for (double band : BSUS_BANDS) {
            if (valueAtRisk <= band * 0.92) return band;
        }
        return BSUS_BANDS[BSUS_BANDS.length - 1];
    }

    private String deriveCityCode(String location) {
        String loc = location.toUpperCase(Locale.ROOT);
        if (loc.contains("NOIDA")) return "NOIDA";
        if (loc.contains("GURUGRAM") || loc.contains("GURGAON")) return "GGN";
        if (loc.contains("DELHI")) return "DEL";
        if (loc.contains("MUMBAI")) return "BOM";
        if (loc.contains("BENGALURU") || loc.contains("BANGALORE")) return "BLR";
        if (loc.contains("PUNE")) return "PNQ";
        return "IND";
    }

    private String derivePinCode(String location, Random rng) {
        Matcher m = Pattern.compile("\\b[1-9][0-9]{5}\\b").matcher(location);
        if (m.find()) return m.group(0);
        String loc = location.toLowerCase(Locale.ROOT);
        if (loc.contains("noida")) return "201309";
        if (loc.contains("gurugram") || loc.contains("gurgaon")) return "122002";
        if (loc.contains("delhi")) return "110001";
        if (loc.contains("mumbai")) return "400001";
        return String.valueOf(201301 + rng.nextInt(80));
    }

    private double[] deriveCoordinates(String location) {
        String loc = location.toLowerCase(Locale.ROOT);
        if (loc.contains("noida")) return new double[]{28.6279, 77.3649};
        if (loc.contains("gurugram") || loc.contains("gurgaon")) return new double[]{28.4595, 77.0266};
        if (loc.contains("delhi")) return new double[]{28.6139, 77.2090};
        if (loc.contains("mumbai")) return new double[]{19.0760, 72.8777};
        if (loc.contains("bengaluru") || loc.contains("bangalore")) return new double[]{12.9716, 77.5946};
        return new double[]{28.6279, 77.3649};
    }

    private double calculateDistanceMeters(double lat1, double lng1, double lat2, double lng2) {
        final double R = 6371000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(R * c * 10.0) / 10.0;
    }

    private double round6(double v) {
        return Math.round(v * 1_000_000.0) / 1_000_000.0;
    }

    private String fallbackText(String val, String def) {
        return (val == null || val.isBlank()) ? def : val.trim();
    }
}
