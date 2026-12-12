package com.paytm.vyaparkavach.model;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;

public record IncidentEvidenceResponse(
        String reviewId,
        String createdAt,
        String assessmentId,
        String businessName,
        String incidentType,
        boolean firDocumentProvided,
        JsonNode aiFindings,
        List<EvidenceCheck> firChecks,
        String aiEngine,
        String decisionBoundary
) {}
