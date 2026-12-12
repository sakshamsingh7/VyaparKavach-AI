package com.paytm.vyaparkavach.model;

public record MerchantEvidenceRequest(
        String businessName,
        String businessType,
        String gstin,
        String location,
        String shopPhotoBase64,
        String invoicePhotoBase64,
        boolean consentToAiProcessing
) {}
