package com.paytm.vyaparkavach.model;

public record IncidentEvidenceRequest(
        String assessmentId,
        String incidentType,
        String incidentDescription,
        String incidentPhotoBase64,
        String firDocumentBase64,
        boolean consentToAiProcessing
) {}
