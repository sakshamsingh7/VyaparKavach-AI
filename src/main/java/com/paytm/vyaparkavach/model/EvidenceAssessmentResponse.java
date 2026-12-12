package com.paytm.vyaparkavach.model;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;

public record EvidenceAssessmentResponse(
        String assessmentId,
        String createdAt,
        String businessName,
        String businessType,
        String location,
        JsonNode aiFindings,
        List<EvidenceCheck> evidenceChecks,
        String aiEngine,
        String decisionBoundary,
        String retentionNotice
) {}
