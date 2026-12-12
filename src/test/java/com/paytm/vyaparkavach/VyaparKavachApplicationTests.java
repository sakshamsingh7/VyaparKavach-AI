package com.paytm.vyaparkavach;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.paytm.vyaparkavach.model.IncidentEvidenceRequest;
import com.paytm.vyaparkavach.model.MerchantEvidenceRequest;
import com.paytm.vyaparkavach.model.Phase2ParametricRequest;
import com.paytm.vyaparkavach.model.Phase2SimulationRequest;
import com.paytm.vyaparkavach.model.Phase2SimulationResponse;
import com.paytm.vyaparkavach.service.EvidenceWorkflowService;
import com.paytm.vyaparkavach.service.GeminiVisionService;
import com.paytm.vyaparkavach.service.Phase2PaytmSimulationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class VyaparKavachApplicationTests {
    @Autowired
    private EvidenceWorkflowService workflow;

    @Autowired
    private Phase2PaytmSimulationService phase2Service;

    @Test
    void assessmentRequiresExplicitConsentBeforeAnyAiCall() {
        MerchantEvidenceRequest request = new MerchantEvidenceRequest(
                "A real merchant", "Kirana retail", "09ABCDE1234F1Z5", "Noida",
                "data:image/jpeg;base64,YWJj", "data:image/jpeg;base64,YWJj", false
        );
        assertThrows(IllegalArgumentException.class, () -> workflow.assessMerchant(request));
    }

    @Test
    void assessmentRequiresActualShopAndInvoiceImages() {
        MerchantEvidenceRequest request = new MerchantEvidenceRequest(
                "A real merchant", "Kirana retail", "", "Noida",
                "", "", true
        );
        assertThrows(IllegalArgumentException.class, () -> workflow.assessMerchant(request));
    }

    @Test
    void geminiIsMandatoryAndThereIsNoOfflineFallback() {
        GeminiVisionService ai = new GeminiVisionService(
                java.net.http.HttpClient.newHttpClient(), new ObjectMapper(), "", "gemini-3.8-flash",
                "https://generativelanguage.googleapis.com/v1beta"
        );
        assertFalse(ai.isConfigured());
        assertThrows(IllegalStateException.class, () -> ai.analyzeMerchantEvidence(
                "Test business", "Retail", "Noida", "", "data:image/jpeg;base64,YWJj", "data:image/jpeg;base64,YWJj"
        ));
    }

    @Test
    void imageContentMustMatchItsDeclaredMimeType() {
        GeminiVisionService ai = new GeminiVisionService(
                java.net.http.HttpClient.newHttpClient(), new ObjectMapper(), "x".repeat(32), "gemini-3.8-flash",
                "https://generativelanguage.googleapis.com/v1beta"
        );
        assertThrows(IllegalArgumentException.class, () -> ai.analyzeMerchantEvidence(
                "Test business", "Retail", "Noida", "",
                "data:image/jpeg;base64,YWJj", "data:image/jpeg;base64,YWJj"
        ));
    }

    @Test
    void invalidModelUpdateDoesNotPartiallySaveAnApiKey() {
        GeminiVisionService ai = new GeminiVisionService(
                java.net.http.HttpClient.newHttpClient(), new ObjectMapper(), "", "gemini-3.8-flash",
                "https://generativelanguage.googleapis.com/v1beta"
        );
        assertThrows(IllegalArgumentException.class, () -> ai.updateConfig("x".repeat(32), "unknown-model"));
        assertFalse(ai.isConfigured());
    }

    @Test
    void currentlyDocumentedGeminiFlashModelsCanBeSelected() {
        GeminiVisionService ai = new GeminiVisionService(
                java.net.http.HttpClient.newHttpClient(), new ObjectMapper(), "", "gemini-3.8-flash",
                "https://generativelanguage.googleapis.com/v1beta"
        );
        ai.updateConfig(null, "gemini-3.6-flash");
        assertEquals("gemini-3.6-flash", ai.getActiveModel());
        ai.updateConfig(null, "gemini-3.5-flash-lite");
        assertEquals("gemini-3.5-flash-lite", ai.getActiveModel());
    }

    @Test
    void unsupportedNonLiteGemini35ModelCannotBeConfigured() {
        GeminiVisionService ai = new GeminiVisionService(
                java.net.http.HttpClient.newHttpClient(), new ObjectMapper(), "", "gemini-3.8-flash",
                "https://generativelanguage.googleapis.com/v1beta"
        );
        assertThrows(IllegalArgumentException.class, () -> ai.updateConfig(null, "gemini-3.5-flash"));
    }

    @Test
    void retiredGeminiModelCannotBeConfigured() {
        GeminiVisionService ai = new GeminiVisionService(
                java.net.http.HttpClient.newHttpClient(), new ObjectMapper(), "", "gemini-3.8-flash",
                "https://generativelanguage.googleapis.com/v1beta"
        );
        assertThrows(IllegalArgumentException.class, () -> ai.updateConfig(null, "gemini-2.5-flash"));
    }

    @Test
    void phase2HonestSimulationPassesGeofenceAndApprovesStp() {
        Phase2SimulationResponse res = phase2Service.runPhase2Simulation(new Phase2SimulationRequest(
                "", "Sharma Kirana & General Store", "Kirana & FMCG Retail", "Sector 62, Noida",
                "HONEST_RANDOM", 22, null, null, 50, true, false
        ));
        assertTrue(res.gpsVerification().geofencePassed());
        assertEquals("STP_APPROVED", res.decisionEngine().decisionStatus());
        assertTrue(res.quote().eligibleForOneTapActivation());
        assertEquals(7, res.settlementLedger().size());
    }

    @Test
    void phase2FraudSpoofSimulationBlocksInstantIssuance() {
        Phase2SimulationResponse res = phase2Service.runPhase2Simulation(new Phase2SimulationRequest(
                "", "Verma Mini-Mart", "Kirana & FMCG Retail", "Noida",
                "FRAUD_SPOOF", 1450, null, null, 100, false, false
        ));
        assertFalse(res.gpsVerification().geofencePassed());
        assertEquals("BLOCKED_SIU_HOLD", res.decisionEngine().decisionStatus());
        assertFalse(res.quote().eligibleForOneTapActivation());
    }

    @Test
    void phase2ParametricMonsoonTriggersAt85MmThreshold() {
        var res = phase2Service.evaluateParametricMonsoon(new Phase2ParametricRequest(
                "", "Sharma Kirana", "SBX-NOIDA-12345", "201309", 115.0
        ));
        assertTrue(res.triggered());
        assertEquals(5000.0, res.illustrativeReliefPayoutInr());
    }

    @Test
    void incidentRejectsInvalidFirMimeTypeWhenProvided() {
        IncidentEvidenceRequest req = new IncidentEvidenceRequest(
                "VK-EVD-NONEXISTENT",
                "Burglary / forced entry",
                "Broken lock",
                "data:image/jpeg;base64,YWJj",
                "data:application/pdf;base64,YWJj",
                true
        );
        assertThrows(IllegalArgumentException.class, () -> workflow.reviewIncident(req));
    }
}
