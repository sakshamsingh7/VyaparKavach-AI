package com.paytm.vyaparkavach.model;

import java.util.List;

public record Phase2SimulationResponse(
        String simulationId,
        String generatedAt,
        String simulationBadge,
        boolean groundedInLivePhase1,
        String linkedAssessmentId,
        String businessName,
        String businessType,
        String location,
        PaytmDeviceTelemetry paytmTelemetry,
        GpsVerification gpsVerification,
        TriangulationBreakdown triangulation,
        PaytmDecisionEngine decisionEngine,
        IllustrativeQuote quote,
        List<SettlementLedgerRow> settlementLedger,
        String soundboxVoiceScriptEn,
        String soundboxVoiceScriptHi,
        String sandboxDisclaimer
) {
    public record PaytmDeviceTelemetry(
            String simulatedMid,
            String soundboxDeviceId,
            String soundboxModel,
            int subscriptionTenureMonths,
            String registeredPinCode,
            double monthlyPaytmGmvInr,
            double upiSharePct,
            double grossMarginPct,
            int inventoryTurnoverDays,
            double activeMerchantLoanBalanceInr,
            List<Double> sixMonthGmvSeriesInr
    ) {}

    public record GpsVerification(
            String gpsSource,
            double soundboxRegisteredLat,
            double soundboxRegisteredLng,
            double captureLat,
            double captureLng,
            double distanceMeters,
            double geofenceLimitMeters,
            boolean geofencePassed
    ) {}

    public record TriangulationBreakdown(
            double realExtractedInvoiceInr,
            String invoiceSourceNote,
            int liveAssetsDetectedCount,
            int liveHighOrMedHazardsCount,
            double gmvSignalStockInr,
            double gmvWeightPct,
            double invoiceSignalStockInr,
            double invoiceWeightPct,
            double visionAssetSignalInr,
            double visionWeightPct,
            double triangulatedStockInr,
            double estimatedFixedAssetsInr,
            double totalValueAtRiskInr,
            double invoiceVsGmvVariancePct,
            String formulaSummary
    ) {}

    public record PaytmDecisionEngine(
            String decisionStatus,
            int paytmTrustScore,
            String actionSummary,
            List<DecisionRuleCheck> checks
    ) {}

    public record DecisionRuleCheck(
            String layer,
            String status,
            String detail
    ) {}

    public record IllustrativeQuote(
            String productFramework,
            String brokerEntity,
            String underwritingNote,
            double baseSumInsuredBandInr,
            double festiveTopUpInr,
            double totalIllustrativeCoverInr,
            double annualPremiumInr,
            double dailySettlementDeductionInr,
            double festiveDailyAddOnInr,
            double hazardDiscountAppliedPct,
            double potentialHazardDiscountPct,
            boolean eligibleForOneTapActivation
    ) {}

    public record SettlementLedgerRow(
            String dayLabel,
            double grossSoundboxInflowInr,
            double kavachDeductionInr,
            double netSettledToBankInr
    ) {}
}
