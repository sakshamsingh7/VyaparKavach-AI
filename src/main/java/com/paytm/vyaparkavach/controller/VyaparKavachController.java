package com.paytm.vyaparkavach.controller;

import com.paytm.vyaparkavach.model.EvidenceAssessmentResponse;
import com.paytm.vyaparkavach.model.IncidentEvidenceRequest;
import com.paytm.vyaparkavach.model.IncidentEvidenceResponse;
import com.paytm.vyaparkavach.model.MerchantEvidenceRequest;
import com.paytm.vyaparkavach.model.Phase2ParametricRequest;
import com.paytm.vyaparkavach.model.Phase2ParametricResponse;
import com.paytm.vyaparkavach.model.Phase2SimulationRequest;
import com.paytm.vyaparkavach.model.Phase2SimulationResponse;
import com.paytm.vyaparkavach.service.EvidenceWorkflowService;
import com.paytm.vyaparkavach.service.GeminiVisionService;
import com.paytm.vyaparkavach.service.Phase2PaytmSimulationService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class VyaparKavachController {
    private final GeminiVisionService gemini;
    private final EvidenceWorkflowService workflow;
    private final Phase2PaytmSimulationService phase2Service;

    public VyaparKavachController(
            GeminiVisionService gemini,
            EvidenceWorkflowService workflow,
            Phase2PaytmSimulationService phase2Service
    ) {
        this.gemini = gemini;
        this.workflow = workflow;
        this.phase2Service = phase2Service;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "UP", "service", "VyaparKavach AI Evidence Engine",
                "aiConfigured", gemini.isConfigured(), "activeModel", gemini.getActiveModel(),
                "timestamp", Instant.now().toString());
    }

    @GetMapping("/config")
    public Map<String, Object> config() {
        return Map.of("aiConfigured", gemini.isConfigured(), "activeModel", gemini.getActiveModel());
    }

    @PostMapping("/config/gemini")
    public Map<String, Object> updateConfig(@RequestBody ApiConfigRequest request) {
        gemini.updateConfig(request.apiKey(), request.model());
        return config();
    }

    @PostMapping("/assessments")
    public EvidenceAssessmentResponse assess(@RequestBody MerchantEvidenceRequest request) {
        return workflow.assessMerchant(request);
    }

    @PostMapping("/incidents")
    public IncidentEvidenceResponse incident(@RequestBody IncidentEvidenceRequest request) {
        return workflow.reviewIncident(request);
    }

    @DeleteMapping("/assessments/{assessmentId}")
    public ResponseEntity<Map<String, String>> deleteAssessment(@PathVariable String assessmentId) {
        boolean deleted = workflow.deleteAssessment(assessmentId);
        return deleted ? ResponseEntity.ok(Map.of("status", "deleted", "assessmentId", assessmentId))
                : ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Assessment not found or already deleted."));
    }

    @PostMapping("/phase2/simulate")
    public Phase2SimulationResponse simulatePhase2(@RequestBody Phase2SimulationRequest request) {
        return phase2Service.runPhase2Simulation(request);
    }

    @PostMapping("/phase2/parametric")
    public Phase2ParametricResponse triggerPhase2Parametric(@RequestBody Phase2ParametricRequest request) {
        return phase2Service.evaluateParametricMonsoon(request);
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, String>> handleUnavailable(IllegalStateException ex) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleBadRequest(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
    }
}
