package com.paytm.vyaparkavach.model;

public record Phase2SimulationRequest(
        String assessmentId,
        String businessName,
        String businessType,
        String location,
        String simulationProfile,
        Integer gpsOffsetMetersOverride,
        Double browserLat,
        Double browserLng,
        int festiveSurgePct,
        boolean applyHazardMitigationPledge,
        boolean randomizeTelemetry
) {}
