package com.paytm.vyaparkavach.model;

public record Phase2ParametricResponse(
        String triggerId,
        String businessName,
        String soundboxDeviceId,
        String pinCode,
        double rainfallMm24Hr,
        double thresholdMm,
        boolean triggered,
        double illustrativeReliefPayoutInr,
        String linkedIncidentContinuity,
        String explanation,
        String soundboxVoiceScriptEn,
        String soundboxVoiceScriptHi,
        String sandboxDisclaimer
) {}
