package com.paytm.vyaparkavach.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.paytm.vyaparkavach.model.EvidenceAssessmentResponse;
import com.paytm.vyaparkavach.model.EvidenceCheck;
import com.paytm.vyaparkavach.model.IncidentEvidenceRequest;
import com.paytm.vyaparkavach.model.IncidentEvidenceResponse;
import com.paytm.vyaparkavach.model.MerchantEvidenceRequest;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class EvidenceWorkflowService {
    private static final int MAX_IMAGE_CHARS = 13_000_000;
    private final GeminiVisionService gemini;
    private final Map<String, StoredAssessment> assessments = new ConcurrentHashMap<>();
    private final Map<String, EvidenceAssessmentResponse> assessmentSummaries = new ConcurrentHashMap<>();
    private final Map<String, IncidentEvidenceResponse> incidentSummaries = new ConcurrentHashMap<>();

    public EvidenceWorkflowService(GeminiVisionService gemini) {
        this.gemini = gemini;
    }

    public EvidenceAssessmentResponse assessMerchant(MerchantEvidenceRequest request) {
        validateMerchantRequest(request);
        JsonNode findings = gemini.analyzeMerchantEvidence(
                request.businessName(), request.businessType(), request.location(), request.gstin(),
                request.shopPhotoBase64(), request.invoicePhotoBase64()
        );
        validateAiShape(findings, List.of("shop", "invoice", "evidenceGaps", "privacyObservations", "summary"), "merchant evidence");

        List<EvidenceCheck> checks = buildEvidenceChecks(request, findings);
        String id = "VK-EVD-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase(Locale.ROOT);
        String now = Instant.now().toString();
        EvidenceAssessmentResponse report = new EvidenceAssessmentResponse(
                id, now, request.businessName().trim(), request.businessType().trim(),
                request.location() == null ? "" : request.location().trim(), findings, checks,
                "Google Gemini " + gemini.getLastUsedModel(),
                "AI evidence extraction only. Not KYB/GST verification, underwriting, policy approval or an insurance decision.",
                "Baseline image is held in server memory for incident comparison until you delete this assessment or stop the server."
        );
        assessments.put(id, new StoredAssessment(request.businessName().trim(), request.businessType().trim(), request.shopPhotoBase64()));
        assessmentSummaries.put(id, report);
        return report;
    }

    public IncidentEvidenceResponse reviewIncident(IncidentEvidenceRequest request) {
        if (request == null) throw new IllegalArgumentException("Incident request is required.");
        if (!request.consentToAiProcessing()) throw new IllegalArgumentException("Consent to send the incident photo to the AI processor is required.");
        requireTextLength(request.assessmentId(), "assessment ID", 40);
        requireTextLength(request.incidentType(), "incident type", 80);
        if (!List.of("Fire", "Flood / water ingress", "Burglary / forced entry", "Structural damage", "Other").contains(request.incidentType())) {
            throw new IllegalArgumentException("Select a supported incident type.");
        }
        if (request.incidentDescription() != null && request.incidentDescription().length() > 1200) {
            throw new IllegalArgumentException("Incident description must be 1,200 characters or fewer.");
        }
        validateImage(request.incidentPhotoBase64(), "incident photo");
        boolean hasFir = request.firDocumentBase64() != null && !request.firDocumentBase64().isBlank();
        if (hasFir) {
            validateImage(request.firDocumentBase64(), "FIR / supporting document");
        }
        StoredAssessment stored = assessments.get(request.assessmentId());
        if (stored == null) throw new IllegalArgumentException("Assessment not found. Create a new merchant evidence assessment or check its ID; assessment images are not persisted across server restarts.");

        JsonNode findings = gemini.analyzeIncidentEvidence(
                stored.businessName(), stored.businessType(), request.incidentType(), request.incidentDescription(),
                stored.baselineShopPhoto(), request.incidentPhotoBase64(), hasFir ? request.firDocumentBase64() : null
        );
        validateAiShape(findings, List.of("visualContinuityAssessment", "continuityReasoning", "visibleChanges", "possibleDamageObservations", "imageQuality", "evidenceGaps", "limitations", "summary"), "incident evidence");
        List<EvidenceCheck> firChecks = buildFirChecks(stored.businessName(), request.incidentType(), hasFir, findings.path("firExtraction"));
        IncidentEvidenceResponse incidentResponse = new IncidentEvidenceResponse(
                "VK-INC-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase(Locale.ROOT),
                Instant.now().toString(), request.assessmentId(), stored.businessName(), request.incidentType(),
                hasFir, findings, firChecks, "Google Gemini " + gemini.getLastUsedModel(),
                "AI visual comparison only. The licensed insurer's claims team decides coverage, liability, claim amount and settlement.");
        incidentSummaries.put(request.assessmentId(), incidentResponse);
        return incidentResponse;
    }

    public boolean deleteAssessment(String assessmentId) {
        assessmentSummaries.remove(assessmentId);
        incidentSummaries.remove(assessmentId);
        return assessments.remove(assessmentId) != null;
    }

    public java.util.Optional<EvidenceAssessmentResponse> findAssessmentSummary(String assessmentId) {
        if (assessmentId == null || assessmentId.isBlank()) return java.util.Optional.empty();
        return java.util.Optional.ofNullable(assessmentSummaries.get(assessmentId));
    }

    public java.util.Optional<IncidentEvidenceResponse> findIncidentSummary(String assessmentId) {
        if (assessmentId == null || assessmentId.isBlank()) return java.util.Optional.empty();
        return java.util.Optional.ofNullable(incidentSummaries.get(assessmentId));
    }

    private void validateMerchantRequest(MerchantEvidenceRequest request) {
        if (request == null) throw new IllegalArgumentException("Merchant evidence request is required.");
        requireTextLength(request.businessName(), "business name", 120);
        requireTextLength(request.businessType(), "business type", 100);
        if (request.gstin() != null && request.gstin().length() > 20) throw new IllegalArgumentException("GSTIN must be 20 characters or fewer.");
        if (request.location() != null && request.location().length() > 160) throw new IllegalArgumentException("Location must be 160 characters or fewer.");
        if (!request.consentToAiProcessing()) throw new IllegalArgumentException("Consent to send the shop photo and invoice to the AI processor is required.");
        validateImage(request.shopPhotoBase64(), "shop photo");
        validateImage(request.invoicePhotoBase64(), "invoice photo");
    }

    private void validateImage(String data, String label) {
        requireText(data, label);
        if (!data.startsWith("data:image/jpeg;base64,") && !data.startsWith("data:image/png;base64,")
                && !data.startsWith("data:image/webp;base64,")) {
            throw new IllegalArgumentException(label + " must be a JPEG, PNG or WEBP image.");
        }
        if (data.length() > MAX_IMAGE_CHARS) throw new IllegalArgumentException(label + " exceeds the 9 MB limit.");
    }

    private void validateAiShape(JsonNode findings, List<String> fields, String workflow) {
        if (findings == null || !findings.isObject()) {
            throw new IllegalStateException("Gemini returned an invalid " + workflow + " response. No default result was substituted.");
        }
        for (String field : fields) {
            if (!findings.has(field) || findings.get(field).isNull()) {
                throw new IllegalStateException("Gemini returned incomplete " + workflow + " output (missing " + field + "). No default result was substituted.");
            }
        }
        if (!findings.path("summary").isTextual()) {
            throw new IllegalStateException("Gemini returned an invalid " + workflow + " summary. Please retry.");
        }
        if (workflow.equals("merchant evidence")) {
            JsonNode shop = findings.path("shop");
            JsonNode invoice = findings.path("invoice");
            boolean validShop = shop.isObject()
                    && isText(shop, "observedBusinessType")
                    && isText(shop, "visibleBusinessName")
                    && isText(shop, "storefrontSummary")
                    && isTextArray(shop.path("shelfAndStorageObservations"))
                    && isArray(shop, "visibleAssets")
                    && isArray(shop, "safetyObservations")
                    && isEnum(shop.path("imageQuality"), "CLEAR", "PARTLY_OBSTRUCTED", "POOR")
                    && isTextArray(shop.path("imageLimitations"));
            boolean validInvoice = invoice.isObject()
                    && isText(invoice, "supplierName")
                    && isText(invoice, "buyerName")
                    && isText(invoice, "buyerGstin")
                    && isText(invoice, "invoiceNumber")
                    && isText(invoice, "invoiceDate")
                    && isText(invoice, "totalAmountInr")
                    && isTextArray(invoice.path("lineItemCategories"))
                    && isEnum(invoice.path("documentQuality"), "CLEAR", "PARTLY_OBSTRUCTED", "POOR")
                    && isTextArray(invoice.path("extractionLimitations"));
            if (!validShop || !validInvoice || !isTextArray(findings.path("evidenceGaps"))
                    || !isTextArray(findings.path("privacyObservations"))) {
                throw new IllegalStateException("Gemini returned an invalid merchant evidence structure. Please retry with clearer images.");
            }
            for (JsonNode asset : shop.path("visibleAssets")) {
                if (!asset.isObject() || !isText(asset, "item") || !isEnum(asset.path("condition"), "GOOD", "FAIR", "POOR", "UNCLEAR") || !isText(asset, "visualEvidence")) {
                    throw new IllegalStateException("Gemini returned an invalid visible-assets structure. Please retry.");
                }
            }
            for (JsonNode issue : shop.path("safetyObservations")) {
                if (!issue.isObject() || !isText(issue, "issue") || !isEnum(issue.path("severity"), "HIGH", "MEDIUM", "LOW", "UNCLEAR")
                        || !isText(issue, "visualEvidence") || !isText(issue, "suggestedAction")) {
                    throw new IllegalStateException("Gemini returned an invalid safety-observations structure. Please retry.");
                }
            }
        } else if (workflow.equals("incident evidence")) {
            JsonNode quality = findings.path("imageQuality");
            boolean validQuality = quality.isObject()
                    && isEnum(quality.path("baseline"), "CLEAR", "PARTLY_OBSTRUCTED", "POOR")
                    && isEnum(quality.path("incident"), "CLEAR", "PARTLY_OBSTRUCTED", "POOR");
            if (!isEnum(findings.path("visualContinuityAssessment"), "CONSISTENT", "REVIEW", "INSUFFICIENT_EVIDENCE")
                    || !isText(findings, "continuityReasoning")
                    || !isTextArray(findings.path("visibleChanges"))
                    || !isArray(findings, "possibleDamageObservations")
                    || !validQuality
                    || !isTextArray(findings.path("evidenceGaps"))
                    || !isTextArray(findings.path("limitations"))) {
                throw new IllegalStateException("Gemini returned an invalid incident comparison structure. Please retry with clearer images.");
            }
            for (JsonNode observation : findings.path("possibleDamageObservations")) {
                if (!observation.isObject() || !isText(observation, "area") || !isText(observation, "observation")
                        || !isEnum(observation.path("confidence"), "HIGH", "MEDIUM", "LOW")) {
                    throw new IllegalStateException("Gemini returned an invalid damage-observations structure. Please retry.");
                }
            }
        }
    }

    private boolean isText(JsonNode object, String field) {
        return object.has(field) && object.path(field).isTextual();
    }

    private boolean isArray(JsonNode object, String field) {
        return object.has(field) && object.path(field).isArray();
    }

    private boolean isTextArray(JsonNode node) {
        if (node == null || !node.isArray()) return false;
        for (JsonNode item : node) if (!item.isTextual()) return false;
        return true;
    }

    private boolean isEnum(JsonNode node, String... values) {
        if (node == null || !node.isTextual()) return false;
        for (String value : values) if (value.equals(node.asText())) return true;
        return false;
    }

    private List<EvidenceCheck> buildEvidenceChecks(MerchantEvidenceRequest request, JsonNode findings) {
        List<EvidenceCheck> checks = new ArrayList<>();
        String invoiceBuyer = findings.path("invoice").path("buyerName").asText("");
        String invoiceGstin = findings.path("invoice").path("buyerGstin").asText("");
        String nameStatus = compareNames(request.businessName(), invoiceBuyer);
        checks.add(new EvidenceCheck(
                "Merchant name vs invoice buyer",
                nameStatus,
                isMissingExtraction(invoiceBuyer)
                        ? "Invoice buyer name could not be reliably extracted. A reviewer must inspect the original document."
                        : "Compared user-entered business name with the AI-extracted invoice buyer name. This is a text consistency check, not proof of ownership."
        ));
        if (request.gstin() == null || request.gstin().isBlank()) {
            checks.add(new EvidenceCheck("GSTIN comparison", "NOT_CHECKED", "No GSTIN was supplied by the merchant; no government GST registry was queried."));
        } else if (isMissingExtraction(invoiceGstin)) {
            checks.add(new EvidenceCheck("GSTIN comparison", "NOT_EXTRACTED", "The invoice GSTIN was not legible enough for a comparison."));
        } else {
            String left = normalize(request.gstin());
            String right = normalize(invoiceGstin);
            boolean match = left.equals(right);
            checks.add(new EvidenceCheck("GSTIN comparison", match ? "TEXT_MATCH" : "MISMATCH",
                    match ? "The user-entered GSTIN matches the AI-extracted invoice text. This is not an official GST portal verification."
                            : "The user-entered GSTIN differs from the AI-extracted invoice text. Human review is required; OCR may be wrong."));
        }
        checks.add(new EvidenceCheck("Official business verification", "NOT_PERFORMED", "No Paytm merchant account, KYB system, GST portal, bank ledger or government identity database is connected."));
        return checks;
    }


    private List<EvidenceCheck> buildFirChecks(String expectedBusinessName, String incidentType, boolean hasFir, JsonNode firNode) {
        List<EvidenceCheck> checks = new ArrayList<>();
        if (!hasFir) {
            boolean burglaryOrFire = "Burglary / forced entry".equalsIgnoreCase(incidentType) || "Fire".equalsIgnoreCase(incidentType);
            checks.add(new EvidenceCheck(
                    "FIR / Official Incident Report",
                    burglaryOrFire ? "REVIEW" : "NOT_CHECKED",
                    burglaryOrFire
                            ? "No Police FIR or Fire Brigade report was attached. Insurers typically require an FIR for burglary/forced entry claims."
                            : "No optional FIR or official report attached."
            ));
            return checks;
        }
        String firNo = firNode.path("firNumber").asText("");
        String complainant = firNode.path("complainantName").asText("");
        checks.add(new EvidenceCheck(
                "FIR Reference Extracted",
                isMissingExtraction(firNo) ? "NOT_EXTRACTED" : "TEXT_MATCH",
                isMissingExtraction(firNo)
                        ? "FIR number could not be reliably read from the uploaded document. Human reviewer must inspect the original."
                        : "Extracted FIR reference '" + firNo + "' from uploaded document (not verified with police portal)."
        ));
        String compStatus = compareNames(expectedBusinessName, complainant);
        checks.add(new EvidenceCheck(
                "Merchant Name vs FIR Complainant",
                compStatus,
                isMissingExtraction(complainant)
                        ? "Complainant name was not legible enough for comparison."
                        : "Compared baseline merchant name against AI-extracted FIR complainant text (text consistency check only)."
        ));
        return checks;
    }

    private boolean isMissingExtraction(String value) {
        return value == null || value.isBlank() || value.equalsIgnoreCase("NOT_LEGIBLE") || value.equalsIgnoreCase("null");
    }

    private String compareNames(String expected, String observed) {
        if (observed == null || observed.isBlank() || observed.equalsIgnoreCase("NOT_LEGIBLE") || observed.equalsIgnoreCase("null")) return "NOT_CHECKED";
        String a = normalize(expected);
        String b = normalize(observed);
        if (a.equals(b)) return "TEXT_MATCH";
        java.util.Set<String> aTokens = java.util.Arrays.stream(expected.toLowerCase(Locale.ROOT).split("[^a-z0-9]+"))
                .filter(t -> t.length() > 2 && !java.util.Set.of("the", "and", "shop", "store", "traders", "trading", "general", "enterprise", "enterprises", "private", "limited").contains(t))
                .collect(java.util.stream.Collectors.toSet());
        java.util.Set<String> bTokens = java.util.Arrays.stream(observed.toLowerCase(Locale.ROOT).split("[^a-z0-9]+"))
                .filter(t -> t.length() > 2 && !java.util.Set.of("the", "and", "shop", "store", "traders", "trading", "general", "enterprise", "enterprises", "private", "limited").contains(t))
                .collect(java.util.stream.Collectors.toSet());
        if (aTokens.size() >= 2 && bTokens.size() >= 2) {
            long overlap = aTokens.stream().filter(bTokens::contains).count();
            double ratio = (double) overlap / Math.max(aTokens.size(), bTokens.size());
            if (ratio >= 0.75) return "TEXT_MATCH";
        }
        return "REVIEW";
    }

    private String normalize(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    private void requireText(String value, String label) {
        if (value == null || value.isBlank()) throw new IllegalArgumentException("A valid " + label + " is required.");
    }

    private void requireTextLength(String value, String label, int maxLength) {
        requireText(value, label);
        if (value.length() > maxLength) throw new IllegalArgumentException(label + " must be " + maxLength + " characters or fewer.");
    }

    private record StoredAssessment(String businessName, String businessType, String baselineShopPhoto) {}
}
