const state = {
  assessment: null,
  assessmentJson: null,
  shopPhoto: null,
  invoicePhoto: null,
  incidentPhoto: null,
  firDocument: null,
  lastIncident: null,
  lastParametric: null,
  browserLat: null,
  browserLng: null,
  lastPhase2: null,
  voiceLang: 'en',
  lastVoiceText: ''
};
const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr = (n) => '₹' + Math.round(Number(n || 0)).toLocaleString('en-IN');

window.addEventListener('DOMContentLoaded', async () => {
  document.querySelectorAll('.tab').forEach(btn => btn.addEventListener('click', () => switchPanel(btn.dataset.panel, btn)));
  $('openSettings').addEventListener('click', () => $('settingsDialog').showModal());
  $('saveKey').addEventListener('click', saveGeminiConfig);
  $('clearKey').addEventListener('click', clearGeminiConfig);
  $('assessmentForm').addEventListener('submit', submitAssessment);
  $('incidentForm').addEventListener('submit', submitIncident);
  $('shopPhoto').addEventListener('change', (e) => loadImage(e, 'shopPhoto', 'shopFileName', 'shopPreview', 'shopPlaceholder'));
  $('invoicePhoto').addEventListener('change', (e) => loadImage(e, 'invoicePhoto', 'invoiceFileName', 'invoicePreview', 'invoicePlaceholder'));
  $('incidentPhoto').addEventListener('change', (e) => loadImage(e, 'incidentPhoto', 'incidentFileName', 'incidentPreview', 'incidentPlaceholder'));
  $('firDocument').addEventListener('change', (e) => loadImage(e, 'firDocument', 'firFileName', 'firPreview', 'firPlaceholder'));
  if ($('extraShopPhotos')) $('extraShopPhotos').addEventListener('change', handleExtraShopPhotos);
  if ($('shopVideo')) $('shopVideo').addEventListener('change', handleShopVideoSelect);
  $('loadFirDemo').addEventListener('click', loadSyntheticFirDemo);
  $('downloadDossierJson').addEventListener('click', downloadUnifiedClaimDossier);
  $('openDossierModal').addEventListener('click', openClaimDossierModal);
  $('printDossierBtn').addEventListener('click', () => window.print());
  $('downloadDossierFromModal').addEventListener('click', downloadUnifiedClaimDossier);
  $('closeDossierBtn').addEventListener('click', () => $('dossierDialog').close());
  $('downloadAssessment').addEventListener('click', downloadAssessment);
  $('deleteAssessment').addEventListener('click', deleteAssessment);
  $('loadCleanKit').addEventListener('click', () => loadSyntheticDemoKit('clean'));
  $('loadHazardKit').addEventListener('click', () => loadSyntheticDemoKit('hazard'));
  $('loadIncidentDemo').addEventListener('click', loadSyntheticIncidentPhoto);

  // Phase 2 hooks
  $('sendToPhase2Btn').addEventListener('click', () => {
    const p2TabBtn = document.querySelector('.tab[data-panel="phase2Panel"]');
    switchPanel('phase2Panel', p2TabBtn);
    runPhase2Simulation(false);
  });
  $('p2GpsSlider').addEventListener('input', updatePhase2Labels);
  $('p2SurgeSlider').addEventListener('input', updatePhase2Labels);
  $('p2RainSlider').addEventListener('input', updatePhase2Labels);
  $('p2ProfileSelect').addEventListener('change', onPhase2ProfileChange);
  $('runPhase2Btn').addEventListener('click', () => runPhase2Simulation(false));
  $('p2RerollBtn').addEventListener('click', () => runPhase2Simulation(true));
  $('p2RealGpsBtn').addEventListener('click', captureRealBrowserGps);
  $('runParametricBtn').addEventListener('click', runPhase2Parametric);

  // Soundbox Voice controls
  $('voiceEnBtn').addEventListener('click', () => setVoiceLang('en'));
  $('voiceHiBtn').addEventListener('click', () => setVoiceLang('hi'));
  $('replaySoundbox').addEventListener('click', () => { if (state.lastVoiceText) speakText(state.lastVoiceText); });
  $('closeSoundbox').addEventListener('click', closeSoundbox);

  initCustomSelects();
  initLivePhoneMirror();
  updatePhase2Labels();
  await refreshConfig();
});

function switchPanel(id, button) {
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === id));
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b === button));
  if (id === 'phase2Panel') refreshPhase2LinkStatus();
  syncPhoneTabForDesktopPanel(id);
}

function setVoiceLang(lang) {
  state.voiceLang = lang;
  $('voiceEnBtn').classList.toggle('active', lang === 'en');
  $('voiceHiBtn').classList.toggle('active', lang === 'hi');
}

function announceSoundbox(text) {
  state.lastVoiceText = text;
  $('soundboxText').textContent = text;
  $('soundboxBar').classList.remove('hidden');
  speakText(text);
  showPhoneSoundboxToast(text);
}

function closeSoundbox() {
  $('soundboxBar').classList.add('hidden');
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  hidePhoneSoundboxToast();
}

function speakText(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = state.voiceLang === 'hi' ? 'hi-IN' : 'en-IN';
  u.rate = 0.98;
  window.speechSynthesis.speak(u);
}

async function refreshConfig() {
  try {
    const res = await fetch('/api/v1/config');
    const cfg = await res.json();
    updateEngine(cfg.aiConfigured, cfg.activeModel);
    $('geminiModel').value = cfg.activeModel || 'gemini-3.8-flash'; syncCustomSelects();
  } catch (err) { updateEngine(false, ''); }
}

function updateEngine(ready, model) {
  $('engineStatus').className = `status ${ready ? 'status-on' : 'status-off'}`;
  $('engineStatus').textContent = ready ? `LIVE GEMINI READY • ${model}` : 'AI KEY REQUIRED';
  syncPhoneEngineBadge(ready);
}

async function saveGeminiConfig() {
  const apiKey = $('geminiKey').value.trim();
  const model = $('geminiModel').value;
  if (apiKey.length < 20) { $('settingsMessage').textContent = 'Enter a valid-looking Gemini API key, or use Clear key to remove the current key.'; return; }
  try {
    const res = await fetch('/api/v1/config/gemini', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({apiKey, model})});
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not save configuration.');
    updateEngine(data.aiConfigured, data.activeModel);
    $('geminiKey').value = '';
    $('settingsMessage').textContent = data.aiConfigured ? 'Gemini key saved in server memory. Run an assessment to execute live Gemini inference.' : 'No Gemini key is configured.';
  } catch (err) { $('settingsMessage').textContent = err.message; }
}

async function clearGeminiConfig() {
  try {
    const res = await fetch('/api/v1/config/gemini', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({apiKey:'', model:$('geminiModel').value})});
    const data = await res.json();
    updateEngine(data.aiConfigured, data.activeModel);
    $('settingsMessage').textContent = 'Gemini key cleared. Phase 1 AI workflows fail closed until a key is configured.';
  } catch (err) { $('settingsMessage').textContent = err.message; }
}

function setPreview(previewId, placeholderId, dataUrl) {
  const img = $(previewId);
  const ph = $(placeholderId);
  if (dataUrl) {
    img.src = dataUrl;
    img.classList.remove('hidden');
    ph.classList.add('hidden');
  } else {
    img.removeAttribute('src');
    img.classList.add('hidden');
    ph.classList.remove('hidden');
  }
}

async function loadImage(event, stateKey, labelId, previewId, placeholderId) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
    state[stateKey] = null; setPreview(previewId, placeholderId, null);
    alert('Please upload a JPEG, PNG or WEBP image.'); event.target.value = ''; return;
  }
  if (file.size > 9 * 1024 * 1024) {
    state[stateKey] = null; setPreview(previewId, placeholderId, null);
    alert('Each image must be 9 MB or smaller.'); event.target.value = ''; return;
  }
  try {
    const dataUrl = await readDataUrl(file);
    state[stateKey] = dataUrl;
    $(labelId).textContent = `${file.name} • ${(file.size / 1024 / 1024).toFixed(1)} MB`;
    setPreview(previewId, placeholderId, dataUrl);
    if (typeof syncPhoneDraftPhotos === 'function') syncPhoneDraftPhotos();
  } catch (err) {
    state[stateKey] = null; setPreview(previewId, placeholderId, null);
    event.target.value = ''; alert(`Could not read image: ${err.message}`);
  }
}

async function fetchSampleAsDataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load demo asset (${res.status})`);
  const blob = await res.blob();
  return readDataUrl(blob);
}

async function loadSyntheticDemoKit(variant) {
  const shopFile = variant === 'hazard' ? 'sharma_kirana_shop_hazard.jpg' : 'sharma_kirana_shop.jpg';
  const btn = variant === 'hazard' ? $('loadHazardKit') : $('loadCleanKit');
  const origTxt = btn.textContent;
  btn.disabled = true; btn.textContent = 'Loading photos…';
  try {
    const [shopData, invoiceData] = await Promise.all([
      fetchSampleAsDataUrl('/demo-samples/' + shopFile),
      fetchSampleAsDataUrl('/demo-samples/sharma_wholesale_bill.jpg')
    ]);
    $('businessName').value = 'Sharma Kirana & General Store';
    $('businessType').value = 'Kirana & FMCG Retail';
    $('gstin').value = '09AAACS1234F1Z5';
    $('location').value = 'Sector 62, Noida, Uttar Pradesh';
    state.shopPhoto = shopData;
    state.invoicePhoto = invoiceData;
    setPreview('shopPreview', 'shopPlaceholder', shopData);
    setPreview('invoicePreview', 'invoicePlaceholder', invoiceData);
    $('shopFileName').textContent = `${shopFile} (photorealistic non-PII)`;
    $('invoiceFileName').textContent = 'sharma_wholesale_bill.jpg (photorealistic non-PII)';
    syncPhoneDraftPhotos();
    $('assessmentState').textContent = 'Photorealistic kit loaded — tick consent & run live AI';
  } catch (err) { alert(err.message); }
  finally { btn.disabled = false; btn.textContent = origTxt; }
}

async function loadSyntheticIncidentPhoto() {
  const btn = $('loadIncidentDemo');
  const origTxt = btn.textContent;
  btn.disabled = true; btn.textContent = 'Loading incident photo…';
  try {
    const incidentData = await fetchSampleAsDataUrl('/demo-samples/sharma_damaged_shop.jpg');
    $('incidentType').value = 'Fire'; syncCustomSelects();
    $('incidentDescription').value = 'Monsoon water ingress combined with electrical short-circuit near MCB box; fire extinguisher used and lower cartons waterlogged.';
    state.incidentPhoto = incidentData;
    setPreview('incidentPreview', 'incidentPlaceholder', incidentData);
    $('incidentFileName').textContent = 'sharma_damaged_shop.jpg (photorealistic non-PII)';
  } catch (err) { alert(err.message); }
  finally { btn.disabled = false; btn.textContent = origTxt; }
}


async function loadSyntheticFirDemo() {
  const btn = $('loadFirDemo');
  const origTxt = btn.textContent;
  btn.disabled = true; btn.textContent = 'Loading FIR…';
  try {
    const firData = await fetchSampleAsDataUrl('/demo-samples/sharma_incident_fir.jpg');
    $('incidentType').value = 'Burglary / forced entry'; syncCustomSelects();
    if (!$('incidentDescription').value.trim()) {
      $('incidentDescription').value = 'Front rolling shutter locks pried open overnight; reported missing FMCG cartons, damaged counter, water seepage, and discharged fire extinguisher. Police FIR-0412/2026-SEC58-NOIDA attached.';
    }
    state.firDocument = firData;
    setPreview('firPreview', 'firPlaceholder', firData);
    $('firFileName').textContent = 'sharma_incident_fir.jpg (synthetic non-PII FIR)';
  } catch (err) { alert(err.message); }
  finally { btn.disabled = false; btn.textContent = origTxt; }
}

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

// -----------------------------------------------------------------------------
// PHASE 1: LIVE GEMINI WORKFLOWS
// -----------------------------------------------------------------------------
async function submitAssessment(event) {
  event.preventDefault();
  if (!state.shopPhoto || !state.invoicePhoto) { alert('Upload both a shop photo and supplier invoice (or click Load Safe/Hazard Kit).'); return; }
  if (!$('assessmentConsent').checked) { alert('Consent is required before sending images to the AI processor.'); return; }
  setBusy('assessment', true);
  mirrorPhoneScanning('scan', 'Analyzing shop & GST bill via Live Gemini…');
  try {
    const payload = {
      businessName:$('businessName').value.trim(),
      businessType:$('businessType').value.trim(), gstin:$('gstin').value.trim(), location:$('location').value.trim(),
      shopPhotoBase64:state.shopPhoto, invoicePhotoBase64:state.invoicePhoto, consentToAiProcessing:true
    };
    const previousAssessmentId = state.assessment?.assessmentId;
    const data = await postJson('/api/v1/assessments', payload);
    if (previousAssessmentId && previousAssessmentId !== data.assessmentId) {
      fetch(`/api/v1/assessments/${encodeURIComponent(previousAssessmentId)}`, {method:'DELETE'}).catch(() => {});
    }
    state.incidentPhoto = null;
    state.firDocument = null;
    state.lastIncident = null;
    $('incidentForm').reset();
    setPreview('incidentPreview', 'incidentPlaceholder', null);
    setPreview('firPreview', 'firPlaceholder', null);
    $('incidentActions').classList.add('hidden');
    $('firFileName').textContent = 'Recommended for Burglary / Fire claims';
    setPreview('firPreview', 'firPlaceholder', null);
    $('incidentFileName').textContent = 'Upload a clear post-incident image';
    $('firFileName').textContent = 'Recommended for Burglary / Fire claims';
    $('incidentActions').classList.add('hidden');
    $('incidentOutput').innerHTML = '';
    $('incidentEmpty').classList.remove('hidden');
    $('incidentOutput').classList.add('hidden');
    $('incidentState').textContent = 'Waiting for incident evidence';
    state.assessment = data;
    state.assessmentJson = data;
    $('assessmentOutput').innerHTML = renderAssessment(data);
    showOnly('assessment', 'output');
    $('assessmentState').textContent = 'Live AI evidence report ready';
    $('assessmentActions').classList.remove('hidden');
    $('incidentAssessmentId').value = data.assessmentId;
    $('incidentButton').disabled = false;
    $('incidentState').textContent = 'Baseline available';
    $('incidentEmpty').innerHTML = '<div class="empty-symbol">◫</div><strong>Baseline image stored</strong><span>Upload an incident photo or click <b>Load Photorealistic Flood/Fire Incident</b>.</span>';
    refreshPhase2LinkStatus();
    syncPhonePhase1(data);
  } catch (err) { showError('assessment', err.message); mirrorPhoneError('scan', err.message); }
  finally { setBusy('assessment', false); }
}

async function submitIncident(event) {
  event.preventDefault();
  if (!state.assessment) { alert('Complete Phase 1 first.'); return; }
  if (!state.incidentPhoto) { alert('Upload an incident photograph.'); return; }
  if (!$('incidentConsent').checked) { alert('Consent is required before sending both images to the AI processor.'); return; }
  setBusy('incident', true);
  mirrorPhoneScanning('claims', 'Comparing Before vs. After & Police FIR via Live Gemini…');
  try {
    const data = await postJson('/api/v1/incidents', {
      assessmentId:state.assessment.assessmentId, incidentType:$('incidentType').value,
      incidentDescription:$('incidentDescription').value.trim(), incidentPhotoBase64:state.incidentPhoto,
      firDocumentBase64:state.firDocument || '', consentToAiProcessing:true
    });
    state.lastIncident = data;
    $('incidentOutput').innerHTML = renderIncident(data);
    showOnly('incident', 'output');
    $('incidentActions').classList.remove('hidden');
    $('incidentState').textContent = data.firDocumentProvided ? 'Live AI diff + FIR OCR ready' : 'Live AI comparison ready';
    syncPhoneIncident(data);
  } catch (err) { showError('incident', err.message); mirrorPhoneError('claims', err.message); }
  finally { setBusy('incident', false); }
}

// -----------------------------------------------------------------------------
// PHASE 2: PAYTM SOUNDBOX, GPS & GMV UNDERWRITING SANDBOX
// -----------------------------------------------------------------------------
function refreshPhase2LinkStatus() {
  if (state.assessment) {
    const invTotal = state.assessment.aiFindings?.invoice?.totalAmountInr || 'N/A';
    $('p2LinkStatus').innerHTML = `Grounded LIVE in Phase 1 Assessment <code>${esc(state.assessment.assessmentId)}</code> (${esc(state.assessment.businessName)} • Live OCR Invoice: <b>${esc(invTotal)}</b>)`;
  } else {
    $('p2LinkStatus').textContent = 'Standalone preview mode — Run Phase 1 Live AI first to ground Phase 2 automatically on your real shop photo & wholesale bill!';
  }
}

function onPhase2ProfileChange() {
  const isFraud = $('p2ProfileSelect').value === 'FRAUD_SPOOF';
  $('p2GpsSlider').value = isFraud ? 1450 : 18;
  updatePhase2Labels();
}

function updatePhase2Labels() {
  const gps = Number($('p2GpsSlider').value);
  const gLbl = $('p2GpsOffsetVal');
  gLbl.textContent = gps <= 120 ? `${gps} m (Inside 120m Fence)` : `${gps} m (OUTSIDE 120m FENCE!)`;
  gLbl.className = gps <= 120 ? 'txt-green' : 'txt-red';

  const surge = Number($('p2SurgeSlider').value);
  $('p2SurgeVal').textContent = surge === 0 ? '0% (Base Cover Only)' : `+${surge}% Diwali / Festive Surge`;

  const mm = Number($('p2RainSlider').value);
  const rLbl = $('p2RainVal');
  rLbl.textContent = mm >= 130 ? `${mm} mm (Cloudburst ₹10k)` : (mm >= 85 ? `${mm} mm (Monsoon Trigger ₹5k)` : `${mm} mm (Safe / Below 85mm)`);
  rLbl.className = mm >= 85 ? 'txt-red' : 'txt-green';
}

window.setPhase2Rain = function(mm) {
  $('p2RainSlider').value = mm;
  updatePhase2Labels();
};

function captureRealBrowserGps() {
  if (!navigator.geolocation) {
    alert('Geolocation is not supported by this browser.');
    return;
  }
  $('p2RealGpsBtn').disabled = true;
  $('p2RealGpsBtn').textContent = 'Locating…';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.browserLat = pos.coords.latitude;
      state.browserLng = pos.coords.longitude;
      $('p2GpsModeDisplay').value = `LIVE GPS: ${state.browserLat.toFixed(5)}, ${state.browserLng.toFixed(5)}`;
      $('p2RealGpsBtn').disabled = false;
      $('p2RealGpsBtn').textContent = '📍 Real GPS Locked ✓';
      runPhase2Simulation(false);
    },
    (err) => {
      alert('Could not access browser GPS (' + err.message + '). Continuing with simulated Soundbox GPS.');
      $('p2RealGpsBtn').disabled = false;
      $('p2RealGpsBtn').textContent = '📍 Use My Real Browser GPS';
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

async function runPhase2Simulation(randomize) {
  const btn = $('runPhase2Btn');
  btn.disabled = true;
  $('p2StatusBadge').textContent = 'Running Paytm Engine…';
  try {
    const payload = {
      assessmentId: state.assessment ? state.assessment.assessmentId : '',
      businessName: $('businessName').value.trim() || 'Sharma Kirana & General Store',
      businessType: $('businessType').value.trim() || 'Kirana & FMCG Retail',
      location: $('location').value.trim() || 'Sector 62, Noida, Uttar Pradesh',
      simulationProfile: $('p2ProfileSelect').value,
      gpsOffsetMetersOverride: Number($('p2GpsSlider').value),
      browserLat: state.browserLat,
      browserLng: state.browserLng,
      festiveSurgePct: Number($('p2SurgeSlider').value),
      applyHazardMitigationPledge: $('p2HazardPledge').checked,
      randomizeTelemetry: randomize
    };
    const data = await postJson('/api/v1/phase2/simulate', payload);
    state.lastPhase2 = data;
    renderPhase2(data);
    syncPhonePhase2(data);
    $('p2Empty').classList.add('hidden');
    $('p2Output').classList.remove('hidden');
    $('p2StatusBadge').textContent = `${data.decisionEngine.decisionStatus === 'STP_APPROVED' ? 'AUTO_APPROVED (Eligible)' : data.decisionEngine.decisionStatus} • Trust ${data.decisionEngine.paytmTrustScore}/100`;
  } catch (err) {
    alert('Phase 2 simulation failed: ' + err.message);
  } finally {
    btn.disabled = false;
  }
}

function renderPhase2(d) {
  const dec = d.decisionEngine;
  const tel = d.paytmTelemetry;
  const gps = d.gpsVerification;
  const tri = d.triangulation;
  const q = d.quote;
  const decLabel = dec.decisionStatus === 'STP_APPROVED' ? 'AUTO_APPROVED (Eligible)' : dec.decisionStatus;
  const decClass = dec.decisionStatus === 'STP_APPROVED' ? 'dec-pass' : (dec.decisionStatus === 'CAPPED_TO_GMV' ? 'dec-warn' : 'dec-fail');
  const maxGmv = Math.max(...tel.sixMonthGmvSeriesInr, 1);
  const months = ['M-5','M-4','M-3','M-2','M-1','Now'];
  const totalDaily = q.dailySettlementDeductionInr + q.festiveDailyAddOnInr;

  $('p2Output').innerHTML = `
    <div class="decision-hero ${decClass}">
      <div>
        <div style="font-size:9.5px; font-weight:800; letter-spacing:.5px;">${esc(d.simulationBadge)}</div>
        <div style="font-size:15px; font-weight:800; margin-top:3px;">${esc(decLabel)} — ${esc(d.businessName)}</div>
        <div style="font-size:11px; margin-top:2px;">${esc(dec.actionSummary)}</div>
      </div>
      <div class="trust-pill">${dec.paytmTrustScore}<small>TRUST</small></div>
    </div>

    <section class="report-section">
      <h4>1. Paytm Soundbox Telemetry &amp; GPS Geo-Lock (Simulated)</h4>
      <div class="p2-kpi-grid">
        <div class="p2-kpi"><span>Paytm Merchant ID</span><strong>${esc(tel.simulatedMid)}</strong></div>
        <div class="p2-kpi"><span>Soundbox Device ID</span><strong>${esc(tel.soundboxDeviceId)}</strong></div>
        <div class="p2-kpi"><span>Soundbox Tenure &amp; Pin</span><strong>${tel.subscriptionTenureMonths} mo • ${esc(tel.registeredPinCode)}</strong></div>
        <div class="p2-kpi"><span>Monthly Soundbox GMV</span><strong>${inr(tel.monthlyPaytmGmvInr)}/mo</strong></div>
        <div class="p2-kpi"><span>Active Merchant Loan</span><strong>${inr(tel.activeMerchantLoanBalanceInr)}</strong></div>
        <div class="p2-kpi"><span>GPS vs Soundbox Distance</span><strong class="${gps.geofencePassed ? 'txt-green' : 'txt-red'}">${gps.distanceMeters} m (${gps.geofencePassed ? 'LOCKED ✓' : 'FAIL ✕'})</strong></div>
      </div>
      <div class="fineprint" style="margin-top:4px;">
        <strong>GPS Source:</strong> ${esc(gps.gpsSource)} |
        Soundbox Pin: <code>${gps.soundboxRegisteredLat}, ${gps.soundboxRegisteredLng}</code> → Capture: <code>${gps.captureLat}, ${gps.captureLng}</code>
      </div>
      <div class="gmv-bars" title="6-Month Simulated Paytm Soundbox GMV Trend">
        ${tel.sixMonthGmvSeriesInr.map((v, idx) => `
          <div class="gmv-bar-col">
            <div class="gmv-bar-fill" style="height:${Math.max(14, Math.round((v / maxGmv) * 44))}px" title="${inr(v)}"></div>
            <span>${months[idx]}</span>
          </div>
        `).join('')}
      </div>
    </section>

    <section class="report-section">
      <h4>2. 4-Layer Paytm Anti-Fraud &amp; Decision Rules</h4>
      <div class="checks">
        ${dec.checks.map(c => `
          <div class="check">
            <span class="check-state ${c.status === 'PASS' ? 'match' : 'review'}">${esc(c.status)}</span>
            <div><b>${esc(c.layer)}</b><p>${esc(c.detail)}</p></div>
          </div>
        `).join('')}
      </div>
    </section>

    <section class="report-section">
      <h4>3. 3-Signal Stock Triangulation (Grounded on Your Phase 1 Inputs)</h4>
      <div class="notice" style="margin:0 0 8px;">${esc(tri.formulaSummary)}<br/><strong>Invoice Anchor:</strong> ${esc(tri.invoiceSourceNote)}</div>
      <div class="p2-kpi-grid">
        <div class="p2-kpi"><span>Soundbox GMV (${tri.gmvWeightPct}%)</span><strong>${inr(tri.gmvSignalStockInr)}</strong></div>
        <div class="p2-kpi"><span>Live Invoice (${tri.invoiceWeightPct}%)</span><strong>${inr(tri.invoiceSignalStockInr)}</strong></div>
        <div class="p2-kpi"><span>Vision Assets (${tri.visionWeightPct}%)</span><strong>${inr(tri.visionAssetSignalInr)}</strong></div>
        <div class="p2-kpi"><span>Triangulated Stock</span><strong>${inr(tri.triangulatedStockInr)}</strong></div>
        <div class="p2-kpi"><span>Fixed Assets (${tri.liveAssetsDetectedCount} detected)</span><strong>${inr(tri.estimatedFixedAssetsInr)}</strong></div>
        <div class="p2-kpi"><span>Total Value at Risk</span><strong>${inr(tri.totalValueAtRiskInr)}</strong></div>
      </div>
    </section>

    <div class="p2-quote-card">
      <div class="p2-quote-top">
        <div>
          <div style="font-size:10px; color:#7dd3fc; font-weight:700;">${esc(q.productFramework)}</div>
          <div class="p2-cover-big">${inr(q.totalIllustrativeCoverInr)} Cover</div>
          <div style="font-size:11px; color:#cbd5e1;">Base BSUS Band: ${inr(q.baseSumInsuredBandInr)} ${q.festiveTopUpInr > 0 ? `+ Festive Top-Up: ${inr(q.festiveTopUpInr)}` : ''}</div>
          <div style="font-size:10px; color:#94a3b8; margin-top:4px;">${esc(q.brokerEntity)}</div>
        </div>
        <div>
          <div class="p2-daily-big">${inr(totalDaily)} / day</div>
          <div style="font-size:10.5px; color:#cbd5e1; text-align:right;">
            Illustrative Annual: ${inr(q.annualPremiumInr)}/yr
            ${q.hazardDiscountAppliedPct > 0 ? `<br/><span style="color:#34d399;">✓ ${q.hazardDiscountAppliedPct}% Safety Discount Applied</span>` : ''}
            ${q.potentialHazardDiscountPct > 0 ? `<br/><span style="color:#fbbf24;">Fix hazards to save ${q.potentialHazardDiscountPct}%</span>` : ''}
          </div>
        </div>
      </div>
      <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
        <button class="button button-primary" type="button" onclick="playPhase2Soundbox('en')">🔊 Announce on Soundbox (EN)</button>
        <button class="button button-light" type="button" onclick="playPhase2Soundbox('hi')">🔊 Announce on Soundbox (हिं / Hinglish)</button>
      </div>
    </div>

    <section class="report-section">
      <h4>4. Simulated 7-Day Paytm Daily Settlement Ledger</h4>
      <table class="ledger-tbl">
        <thead><tr><th>Day</th><th>Gross Soundbox Inflow</th><th>VyaparKavach Deduction</th><th>Net Settled to Bank</th></tr></thead>
        <tbody>
          ${d.settlementLedger.map(r => `
            <tr>
              <td><strong>${esc(r.dayLabel)}</strong></td>
              <td>${inr(r.grossSoundboxInflowInr)}</td>
              <td class="txt-red">- ${inr(r.kavachDeductionInr)}</td>
              <td class="txt-green"><strong>${inr(r.netSettledToBankInr)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </section>

    <div class="fineprint boundary-note">${esc(d.sandboxDisclaimer)}</div>
  `;
}

window.playPhase2Soundbox = function(lang) {
  if (!state.lastPhase2) return;
  setVoiceLang(lang);
  const text = lang === 'hi' ? state.lastPhase2.soundboxVoiceScriptHi : state.lastPhase2.soundboxVoiceScriptEn;
  announceSoundbox(text);
};

async function runPhase2Parametric() {
  const p2 = state.lastPhase2;
  const payload = {
    assessmentId: state.assessment ? state.assessment.assessmentId : '',
    businessName: p2 ? p2.businessName : ($('businessName').value.trim() || 'Sharma Kirana & General Store'),
    soundboxDeviceId: p2 ? p2.paytmTelemetry.soundboxDeviceId : 'SBX-NOIDA-88412',
    pinCode: p2 ? p2.paytmTelemetry.registeredPinCode : '201309',
    rainfallMm24Hr: Number($('p2RainSlider').value)
  };
  try {
    const res = await postJson('/api/v1/phase2/parametric', payload);
    state.lastParametric = res;
    const out = $('p2ParametricOutput');
    out.classList.remove('hidden');
    out.innerHTML = `
      <div class="decision-hero ${res.triggered ? 'dec-pass' : 'dec-warn'}" style="margin-bottom:0;">
        <div>
          <div style="font-size:10px; font-weight:800;">${res.triggered ? '⚡ PARAMETRIC RELIEF TRIGGERED' : 'NO TRIGGER FIRED'} • ${esc(res.triggerId)}</div>
          <div style="font-size:14px; font-weight:800; margin-top:2px;">
            ${res.triggered ? `${inr(res.illustrativeReliefPayoutInr)} Illustrative Zero-Paperwork Payout` : 'Rainfall Below 85 mm Threshold'}
          </div>
          <div style="font-size:11px; margin-top:3px;">${esc(res.explanation)}</div>
          <div style="font-size:10px; margin-top:4px; opacity:.85;"><strong>Linked Phase 1 Incident Diff:</strong> ${esc(res.linkedIncidentContinuity)}</div>
        </div>
      </div>
    `;
    const voice = state.voiceLang === 'hi' ? res.soundboxVoiceScriptHi : res.soundboxVoiceScriptEn;
    announceSoundbox(voice);
    syncPhoneParametric(res);
  } catch (err) { alert(err.message); }
}

// -----------------------------------------------------------------------------
// Shared Helpers & Phase 1 Renderers
// -----------------------------------------------------------------------------
async function postJson(url, payload) {
  const res = await fetch(url, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload)});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function setBusy(type, busy) {
  if (type === 'assessment') {
    $('assessButton').disabled = busy;
    $('incidentButton').disabled = busy || !state.assessment;
    $('assessmentEmpty').classList.toggle('hidden', busy || !!state.assessment);
    $('assessmentLoading').classList.toggle('hidden', !busy);
    if (busy) $('assessmentState').textContent = 'Processing with Gemini';
  } else {
    $('incidentButton').disabled = busy || !state.assessment;
    $('incidentEmpty').classList.toggle('hidden', busy);
    $('incidentLoading').classList.toggle('hidden', !busy);
    if (busy) $('incidentState').textContent = 'Processing with Gemini';
  }
}

function showOnly(type, view) {
  const prefix = type === 'assessment' ? 'assessment' : 'incident';
  $(`${prefix}Empty`).classList.toggle('hidden', view !== 'empty');
  $(`${prefix}Loading`).classList.toggle('hidden', view !== 'loading');
  $(`${prefix}Output`).classList.toggle('hidden', view !== 'output');
}

function showError(type, message) {
  const id = type === 'assessment' ? 'assessmentOutput' : 'incidentOutput';
  showOnly(type, 'output');
  $(id).innerHTML = `<div class="error-box"><strong>Analysis failed</strong><p>${esc(message)}</p><span>No simulated or hard-coded result was substituted. Configure your Gemini API key or retry.</span></div>`;
  $(`${type}State`).textContent = 'Request failed';
}

function renderAssessment(data) {
  const f = data.aiFindings || {};
  const shop = f.shop || {};
  const invoice = f.invoice || {};
  return `<div class="report-meta"><strong>${esc(data.businessName)}</strong><span>${esc(data.assessmentId)}</span><small>${esc(data.aiEngine)} • ${esc(data.createdAt)}</small></div>
    <div class="notice"><strong>Human review required.</strong> This is live AI-extracted evidence, not official verification or an insurance decision.</div>
    <section class="report-section"><h4>AI summary</h4><p>${esc(f.summary || 'No summary returned.')}</p></section>
    <section class="report-section"><h4>Shop observations</h4><dl>
      ${row('Observed business type', shop.observedBusinessType)}${row('Visible business name', shop.visibleBusinessName)}${row('Storefront', shop.storefrontSummary)}${row('Shelf / storage', listText(shop.shelfAndStorageObservations))}${row('Image quality', shop.imageQuality)}
    </dl>${renderArray('Visible assets', shop.visibleAssets)}${renderArray('Safety observations', shop.safetyObservations)}${renderArray('Image limitations', shop.imageLimitations)}</section>
    <section class="report-section"><h4>Invoice extraction</h4><dl>${row('Supplier',invoice.supplierName)}${row('Buyer',invoice.buyerName)}${row('Buyer GSTIN',invoice.buyerGstin)}${row('Invoice number',invoice.invoiceNumber)}${row('Invoice date',invoice.invoiceDate)}${row('Total (AI extracted)',invoice.totalAmountInr)}${row('Categories',listText(invoice.lineItemCategories))}${row('Document quality',invoice.documentQuality)}</dl>${renderArray('Extraction limitations',invoice.extractionLimitations)}</section>
    <section class="report-section"><h4>Server-side evidence checks</h4>${renderChecks(data.evidenceChecks)}</section>
    <section class="report-section"><h4>Evidence gaps for reviewer</h4>${renderArray('Follow-up evidence',f.evidenceGaps)}${renderArray('Privacy observations',f.privacyObservations)}</section>
    <div class="fineprint boundary-note">${esc(data.decisionBoundary)} ${esc(data.retentionNotice)}</div>`;
}

function renderIncident(data) {
  const f = data.aiFindings || {};
  const fir = f.firExtraction && typeof f.firExtraction === 'object' ? f.firExtraction : null;
  const firSection = fir ? `
    <section class="report-section">
      <h4>Police FIR / Supporting Document Extraction (Live OCR)</h4>
      <dl>
        ${row('FIR / GD Number', fir.firNumber)}
        ${row('Police Station', fir.policeStation)}
        ${row('Report Date', fir.reportDate)}
        ${row('Complainant Name', fir.complainantName)}
        ${row('Incident Category', fir.incidentCategory)}
        ${row('Document Quality', fir.documentQuality)}
      </dl>
      <p style="margin-top:8px;"><strong>Reported Loss Summary:</strong> ${esc(fir.reportedLossSummary || 'Not extracted')}</p>
    </section>` : '';
  const firChecksSection = Array.isArray(data.firChecks) && data.firChecks.length ? `
    <section class="report-section">
      <h4>Server-side FIR &amp; Claim Readiness Checks</h4>
      ${renderChecks(data.firChecks)}
    </section>` : '';

  return `<div class="report-meta"><strong>${esc(data.businessName)} • ${esc(data.incidentType)}</strong><span>${esc(data.reviewId)} ${data.firDocumentProvided ? '• FIR ATTACHED ✓' : ''}</span><small>${esc(data.aiEngine)} • ${esc(data.createdAt)}</small></div>
    <div class="notice"><strong>Evidence comparison only.</strong> The insurer's claims team retains all coverage, liability, quantum and settlement decisions.</div>
    <section class="report-section"><h4>Visual continuity assessment</h4><div class="assessment-chip">${esc(f.visualContinuityAssessment || 'REVIEW')}</div><p>${esc(f.continuityReasoning || '')}</p></section>
    <section class="report-section"><h4>Visible changes</h4>${renderArray('Observed differences',f.visibleChanges)}${renderArray('Possible damage observations',f.possibleDamageObservations)}</section>
    ${firSection}
    ${firChecksSection}
    <section class="report-section"><h4>Image quality</h4><dl>${row('Baseline',f.imageQuality?.baseline)}${row('Incident',f.imageQuality?.incident)}</dl></section>
    <section class="report-section"><h4>Evidence gaps and limitations</h4>${renderArray('Additional evidence',f.evidenceGaps)}${renderArray('Limitations',f.limitations)}</section>
    <section class="report-section"><h4>Summary</h4><p>${esc(f.summary || '')}</p></section>
    <div class="fineprint boundary-note">${esc(data.decisionBoundary)}</div>`;
}

function row(label, value) {
  if (Array.isArray(value)) value = value.join(', ');
  if (value === undefined || value === null || value === '') value = 'Not provided / not extracted';
  return `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
}
function listText(value) { return Array.isArray(value) ? value.join('; ') : value; }
function flatVal(v) {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.map(flatVal).join(', ');
  if (typeof v === 'object') return Object.entries(v).map(([k, val]) => `${pretty(k)}: ${flatVal(val)}`).join(' • ');
  return String(v);
}
function renderArray(title, arr) {
  if (!Array.isArray(arr) || !arr.length) return '';
  const items = arr.map(item => {
    if (item && typeof item === 'object') return `<li>${Object.entries(item).map(([k,v]) => `<span><b>${esc(pretty(k))}:</b> ${esc(flatVal(v))}</span>`).join('')}</li>`;
    return `<li>${esc(item)}</li>`;
  }).join('');
  return `<div class="sublist"><b>${esc(title)}</b><ul>${items}</ul></div>`;
}
function renderChecks(checks) {
  if (!Array.isArray(checks)) return '<p>Checks unavailable.</p>';
  return `<div class="checks">${checks.map(c => `<div class="check"><span class="check-state ${statusClass(c.status)}">${esc(c.status)}</span><div><b>${esc(c.check)}</b><p>${esc(c.explanation)}</p></div></div>`).join('')}</div>`;
}
function statusClass(s) { return s === 'TEXT_MATCH' ? 'match' : (s === 'MISMATCH' || s === 'REVIEW' ? 'review' : 'neutral'); }
function pretty(value) { return String(value).replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase()); }

function downloadAssessment() {
  if (!state.assessmentJson) return;
  const blob = new Blob([JSON.stringify(state.assessmentJson, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `${state.assessment.assessmentId}.json`; a.click();
  URL.revokeObjectURL(url);
}

async function deleteAssessment() {
  if (!state.assessment) return;
  if (!confirm('Delete this assessment and its stored baseline image from server memory?')) return;
  try {
    const res = await fetch(`/api/v1/assessments/${encodeURIComponent(state.assessment.assessmentId)}`, {method:'DELETE'});
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Delete failed.');
    state.assessment = null; state.assessmentJson = null; state.shopPhoto = null;
    state.invoicePhoto = null; state.incidentPhoto = null; state.firDocument = null; state.lastIncident = null;
    $('incidentForm').reset(); $('incidentPhoto').value = '';
    setPreview('shopPreview', 'shopPlaceholder', null);
    setPreview('invoicePreview', 'invoicePlaceholder', null);
    setPreview('incidentPreview', 'incidentPlaceholder', null);
    setPreview('firPreview', 'firPlaceholder', null);
    $('incidentActions').classList.add('hidden');
    $('firFileName').textContent = 'Recommended for Burglary / Fire claims';
    $('incidentAssessmentId').value = ''; $('incidentButton').disabled = true;
    $('assessmentOutput').innerHTML = ''; $('assessmentOutput').classList.add('hidden'); $('assessmentActions').classList.add('hidden');
    $('assessmentEmpty').classList.remove('hidden'); $('assessmentState').textContent = 'Assessment deleted';
    $('incidentOutput').innerHTML = ''; $('incidentOutput').classList.add('hidden'); $('incidentEmpty').classList.remove('hidden'); $('incidentState').textContent = 'Waiting for baseline';
    $('assessmentForm').reset(); $('shopFileName').textContent = 'Upload a clear interior or storefront image';
    $('invoiceFileName').textContent = 'Upload a recent distributor / supplier invoice';
    $('incidentFileName').textContent = 'Upload a clear post-incident image';
    refreshPhase2LinkStatus();
    resetLivePhoneMirror();
  } catch (err) { alert(err.message); }
}


function buildUnifiedClaimDossier() {
  return {
    dossierId: 'VK-CLAIM-DOSSIER-' + (state.lastIncident?.reviewId || state.assessment?.assessmentId || Date.now()),
    generatedAt: new Date().toISOString(),
    brokerDistributionEntity: 'Paytm Insurance Broking Pvt. Ltd. (IRDAI Direct Broker Reg. No. 700)',
    regulatoryBoundary: 'Prepared by AI for human broker/insurer claims review. The licensed general insurer retains sole authority over coverage, liability, quantum, and claim settlement.',
    tab1_phase1BaselineEvidence: state.assessment || 'NOT_RUN',
    tab2_phase1IncidentAndFirComparison: state.lastIncident || 'NOT_RUN',
    phase2_paytmEcosystemSandbox: state.lastPhase2 || 'NOT_RUN (Run Phase 2 to include simulated Paytm Soundbox/GPS/GMV data)',
    tab3_phase2ParametricMonsoonTrigger: state.lastParametric || 'NOT_RUN'
  };
}

function downloadUnifiedClaimDossier() {
  const dossier = buildUnifiedClaimDossier();
  const blob = new Blob([JSON.stringify(dossier, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${dossier.dossierId}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function openClaimDossierModal() {
  const d = buildUnifiedClaimDossier();
  const t1 = state.assessment;
  const t2 = state.lastIncident;
  const t3 = state.lastPhase2;
  const par = state.lastParametric;
  const fir = t2?.aiFindings?.firExtraction && typeof t2.aiFindings.firExtraction === 'object' ? t2.aiFindings.firExtraction : null;

  $('dossierPrintableBody').innerHTML = `
    <div class="dossier-head-banner">
      <div>
        <h4>PAYTM VYAPARKAVACH AI — UNIFIED CLAIM FILING DOSSIER</h4>
        <small>Dossier ID: ${esc(d.dossierId)} • Generated: ${esc(d.generatedAt)}</small>
      </div>
      <div style="text-align:right; font-size:10.5px;">
        <strong>PIBPL Reg. No. 700</strong><br/>
        <small>For Licensed Insurer Review</small>
      </div>
    </div>

    <div class="dossier-sec">
      <h5>Section 1 — Phase 1: Pre-Incident Baseline Evidence (100% Live Gemini AI)</h5>
      ${t1 ? `
        <div class="dossier-grid">
          <div><b>Assessment ID:</b> ${esc(t1.assessmentId)}</div>
          <div><b>AI Engine:</b> ${esc(t1.aiEngine)}</div>
          <div><b>Business Name:</b> ${esc(t1.businessName)}</div>
          <div><b>Business Type:</b> ${esc(t1.businessType)}</div>
          <div><b>Location:</b> ${esc(t1.location || 'N/A')}</div>
          <div><b>Shop Image Quality:</b> ${esc(t1.aiFindings?.shop?.imageQuality)}</div>
          <div><b>Supplier Invoice:</b> ${esc(t1.aiFindings?.invoice?.invoiceNumber)} (${esc(t1.aiFindings?.invoice?.invoiceDate)})</div>
          <div><b>Invoice Total (OCR):</b> ₹${esc(t1.aiFindings?.invoice?.totalAmountInr)}</div>
          <div><b>Extracted GSTIN:</b> ${esc(t1.aiFindings?.invoice?.buyerGstin)}</div>
          <div><b>Server Checks:</b> ${(t1.evidenceChecks || []).map(c => `${esc(c.check)}: ${esc(c.status)}`).join(' | ')}</div>
        </div>
        <p style="margin-top:6px;"><b>AI Baseline Summary:</b> ${esc(t1.aiFindings?.summary)}</p>
      ` : '<p>Phase 1 Baseline Assessment not yet run.</p>'}
    </div>

    <div class="dossier-sec">
      <h5>Section 2 — Claim &amp; Dossier: Incident Visual Diff &amp; FIR Extraction (100% Live Gemini AI)</h5>
      ${t2 ? `
        <div class="dossier-grid">
          <div><b>Incident Review ID:</b> ${esc(t2.reviewId)}</div>
          <div><b>Incident Type:</b> ${esc(t2.incidentType)}</div>
          <div><b>Visual Continuity:</b> <strong>${esc(t2.aiFindings?.visualContinuityAssessment)}</strong></div>
          <div><b>FIR Attached:</b> ${t2.firDocumentProvided ? 'YES ✓' : 'NO'}</div>
          ${fir ? `
            <div><b>FIR / GD Number:</b> ${esc(fir.firNumber)}</div>
            <div><b>Police Station:</b> ${esc(fir.policeStation)}</div>
            <div><b>FIR Date:</b> ${esc(fir.reportDate)}</div>
            <div><b>FIR Complainant:</b> ${esc(fir.complainantName)}</div>
          ` : ''}
        </div>
        <p style="margin-top:6px;"><b>Continuity &amp; Damage Summary:</b> ${esc(t2.aiFindings?.summary)}</p>
        ${Array.isArray(t2.aiFindings?.visibleChanges) ? `<ul style="margin:4px 0 0 16px;">${t2.aiFindings.visibleChanges.map(v => `<li>${esc(v)}</li>`).join('')}</ul>` : ''}
      ` : '<p>Claim &amp; Dossier Incident Comparison not yet run.</p>'}
    </div>

    <div class="dossier-sec">
      <h5>Section 3 — Phase 2: Paytm Soundbox, Sales &amp; Location Check (Sandbox Simulation)</h5>
      ${t3 ? `
        <div class="dossier-grid">
          <div><b>Simulated Paytm MID:</b> ${esc(t3.paytmTelemetry.simulatedMid)}</div>
          <div><b>Soundbox Device ID:</b> ${esc(t3.paytmTelemetry.soundboxDeviceId)} (Pin ${esc(t3.paytmTelemetry.registeredPinCode)})</div>
          <div><b>Monthly Soundbox GMV:</b> ${inr(t3.paytmTelemetry.monthlyPaytmGmvInr)}/mo</div>
          <div><b>GPS Geo-Lock:</b> ${t3.gpsVerification.distanceMeters} m (${t3.gpsVerification.geofencePassed ? 'PASS ✓' : 'FAIL ✕'})</div>
          <div><b>Paytm Trust Decision:</b> ${esc(t3.decisionEngine.decisionStatus === 'STP_APPROVED' ? 'AUTO_APPROVED (Eligible)' : t3.decisionEngine.decisionStatus)} (${t3.decisionEngine.paytmTrustScore}/100)</div>
          <div><b>Triangulated Value at Risk:</b> ${inr(t3.triangulation.totalValueAtRiskInr)}</div>
          <div><b>Illustrative BSUS Cover:</b> ${inr(t3.quote.totalIllustrativeCoverInr)}</div>
          <div><b>Parametric Monsoon:</b> ${par ? (par.triggered ? `TRIGGERED (${par.rainfallMm24Hr}mm → ${inr(par.illustrativeReliefPayoutInr)} relief)` : `Below threshold (${par.rainfallMm24Hr}mm)`) : 'Not evaluated'}</div>
        </div>
        <p class="fineprint" style="margin-top:6px;">${esc(t3.sandboxDisclaimer)}</p>
      ` : '<p>Phase 2 Paytm Sandbox has not been run in this session yet (run Phase 2 first to include simulated Soundbox/sales/location telemetry in this dossier).</p>'}
    </div>

    <div class="fineprint boundary-note">${esc(d.regulatoryBoundary)}</div>
  `;
  $('dossierDialog').showModal();
}


function handleExtraShopPhotos(e) {
  const files = Array.from(e.target.files || []);
  const strip = $('extraPhotosThumbs');
  if (!files.length) {
    $('extraPhotosFileName').textContent = 'Add storage room, shutter, wiring angles';
    if (strip) { strip.innerHTML = ''; strip.classList.add('hidden'); }
    return;
  }
  $('extraPhotosFileName').textContent = `${files.length} extra photo(s) queued (multi-angle)`;
  if (strip) {
    strip.innerHTML = '';
    files.slice(0, 6).forEach((f) => {
      const img = document.createElement('img');
      img.src = URL.createObjectURL(f);
      img.alt = f.name;
      strip.appendChild(img);
    });
    strip.classList.remove('hidden');
  }
}

function handleShopVideoSelect(e) {
  const file = e.target.files?.[0];
  if (!file) {
    $('shopVideoFileName').textContent = 'MP4 / MOV / WebM (15–30s shop pan)';
    return;
  }
  const mb = (file.size / (1024 * 1024)).toFixed(1);
  $('shopVideoFileName').textContent = `${file.name} (${mb} MB) — Enterprise video ready`;
}

// Custom Dropdown Enhancement (replaces buggy Windows Chromium tiny native <option> popups)
function initCustomSelects() {
  document.querySelectorAll('select').forEach((sel) => {
    if (sel.dataset.cselectInit === '1') return;
    sel.dataset.cselectInit = '1';

    const wrap = document.createElement('div');
    wrap.className = 'cselect';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cselect-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    const labelSpan = document.createElement('span');
    labelSpan.className = 'cselect-label';

    const chevron = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chevron.setAttribute('class', 'cselect-chevron');
    chevron.setAttribute('viewBox', '0 0 24 24');
    chevron.setAttribute('fill', 'none');
    chevron.setAttribute('stroke', 'currentColor');
    chevron.setAttribute('stroke-width', '2.4');
    chevron.setAttribute('stroke-linecap', 'round');
    chevron.setAttribute('stroke-linejoin', 'round');
    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    poly.setAttribute('points', '6 9 12 15 18 9');
    chevron.appendChild(poly);

    trigger.appendChild(labelSpan);
    trigger.appendChild(chevron);

    const menu = document.createElement('div');
    menu.className = 'cselect-menu';
    menu.setAttribute('role', 'listbox');

    const syncOne = () => {
      const activeOpt = sel.options[sel.selectedIndex] || sel.options[0];
      labelSpan.textContent = activeOpt ? activeOpt.textContent : '';
      menu.innerHTML = '';
      Array.from(sel.options).forEach((opt) => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'cselect-option' + (opt.value === sel.value ? ' selected' : '');
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', opt.value === sel.value ? 'true' : 'false');
        item.innerHTML = `<span>${esc(opt.textContent)}</span><span class="cselect-check">✓</span>`;
        item.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (sel.value !== opt.value) {
            sel.value = opt.value;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
          }
          syncOne();
          wrap.classList.remove('open');
          trigger.setAttribute('aria-expanded', 'false');
        });
        menu.appendChild(item);
      });
    };

    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = !wrap.classList.contains('open');
      closeAllCustomSelects();
      if (willOpen) {
        syncOne();
        wrap.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });

    sel.addEventListener('change', syncOne);
    sel._syncCustomSelect = syncOne;

    sel.parentNode.insertBefore(wrap, sel);
    sel.classList.add('cselect-native');
    wrap.appendChild(sel);
    wrap.appendChild(trigger);
    wrap.appendChild(menu);
    syncOne();
  });

  if (!window._cselectGlobalsBound) {
    window._cselectGlobalsBound = true;
    document.addEventListener('click', () => closeAllCustomSelects());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllCustomSelects();
    });
  }
}

function closeAllCustomSelects() {
  document.querySelectorAll('.cselect.open').forEach((w) => {
    w.classList.remove('open');
    const t = w.querySelector('.cselect-trigger');
    if (t) t.setAttribute('aria-expanded', 'false');
  });
}

function syncCustomSelects() {
  document.querySelectorAll('select').forEach((sel) => {
    if (typeof sel._syncCustomSelect === 'function') sel._syncCustomSelect();
  });
}

// =============================================================================
// SIDE-BY-SIDE LIVE PAYTM FOR BUSINESS PHONE MIRROR (v6)
// =============================================================================
function initLivePhoneMirror() {
  const shell = $('workbenchShell');
  const toggleBtn = $('togglePhoneMirror');
  if (!shell || !toggleBtn) return;

  const updateClock = () => {
    const now = new Date();
    const el = $('lpClock');
    if (el) el.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };
  updateClock();
  setInterval(updateClock, 30000);

  toggleBtn.addEventListener('click', () => {
    const on = shell.classList.toggle('mirror-on');
    toggleBtn.textContent = on ? '📱 Live Phone: ON' : '📱 Live Phone: OFF';
  });

  document.querySelectorAll('[data-lp-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchPhoneTab(btn.dataset.lpTab));
  });

  const sbxClose = $('lpSbxClose');
  if (sbxClose) sbxClose.addEventListener('click', () => hidePhoneSoundboxToast());

  const testVoice = $('lpTestVoiceBtn');
  if (testVoice) {
    testVoice.addEventListener('click', () => {
      const msg = state.voiceLang === 'hi'
        ? 'Paytm par 485 rupaye prapt hue. Aapki dukan VyaparKavach se surakshit hai.'
        : 'Paytm Soundbox Active! Sharma Kirana is protected by VyaparKavach AI via PIBPL.';
      announceSoundbox(msg);
    });
  }

  // Sync merchant name & location live as user types or loads demo kits
  ['businessName', 'location'].forEach((id) => {
    const inp = $(id);
    if (inp) inp.addEventListener('input', syncPhoneMerchantHeader);
  });
}

function syncPhoneMerchantHeader() {
  const name = ($('businessName')?.value || '').trim() || 'Sharma Kirana & General Store';
  const loc = ($('location')?.value || '').trim() || 'Sector 62, Noida';
  const nameEl = $('lpShopName');
  const locEl = $('lpShopLoc');
  const avEl = $('lpAvatar');
  if (nameEl) nameEl.textContent = name;
  if (locEl) locEl.textContent = `${loc} • Soundbox 4G Live`;
  if (avEl) {
    const parts = name.split(/\s+/).filter(Boolean);
    avEl.textContent = ((parts[0]?.[0] || 'S') + (parts[1]?.[0] || 'K')).toUpperCase();
  }
}

function syncPhoneEngineBadge(ready) {
  const b = $('lpAiBadge');
  if (!b) return;
  b.className = `lp-ai-pill ${ready ? 'on' : 'off'}`;
  b.textContent = ready ? 'AI LIVE' : 'AI OFF';
}

function switchPhoneTab(tabName) {
  document.querySelectorAll('.lp-screen').forEach((s) => s.classList.remove('active'));
  const scr = $('lp-scr-' + tabName);
  if (scr) scr.classList.add('active');
  document.querySelectorAll('.lp-nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.lpTab === tabName));
  const vp = $('lpViewport');
  if (vp) vp.scrollTop = 0;
}

function syncPhoneTabForDesktopPanel(panelId) {
  if (panelId === 'assessmentPanel') switchPhoneTab(state.assessment ? 'scan' : 'home');
  else if (panelId === 'phase2Panel') switchPhoneTab(state.lastPhase2 ? 'cover' : 'home');
  else if (panelId === 'incidentPanel') switchPhoneTab('claims');
  else switchPhoneTab('home');
}

function showPhoneSoundboxToast(text) {
  const t = $('lpSbxToast');
  const txt = $('lpSbxText');
  if (!t || !txt) return;
  txt.textContent = text;
  t.classList.remove('hidden');
}

function hidePhoneSoundboxToast() {
  const t = $('lpSbxToast');
  if (t) t.classList.add('hidden');
}

function lpBadgeClass(val) {
  const s = String(val || '').toUpperCase();
  if (s === 'GOOD' || s === 'LOW' || s === 'CLEAR' || s === 'PASS' || s === 'TEXT_MATCH') return 'pass';
  if (s === 'POOR' || s === 'HIGH' || s === 'FAIL' || s === 'MISMATCH') return 'fail';
  if (s === 'FAIR' || s === 'MEDIUM' || s === 'REVIEW' || s === 'PARTLY_OBSTRUCTED') return 'warn';
  return 'neutral';
}

function mirrorPhoneScanning(tab, msg) {
  syncPhoneMerchantHeader();
  switchPhoneTab(tab);
  const stepEl = tab === 'scan' ? $('lpStep1') : $('lpStep3');
  if (stepEl) stepEl.className = 'lp-step busy';
  const target = tab === 'scan' ? $('lpScanContent') : $('lpClaimsContent');
  if (target) {
    target.innerHTML = `<div class="lp-card" style="text-align:center;padding:24px 12px;">
      <div class="spinner" style="margin:0 auto 10px;"></div>
      <strong style="font-size:12px;color:#002970;">${esc(msg)}</strong>
      <div style="font-size:10px;color:#64748b;margin-top:4px;">Live fail-closed Gemini 3 Flash inference</div>
    </div>`;
  }
}

function mirrorPhoneError(tab, errMsg) {
  const target = tab === 'scan' ? $('lpScanContent') : $('lpClaimsContent');
  if (target) {
    target.innerHTML = `<div class="lp-obs haz">
      <div class="lp-obs-h"><strong>AI Call Failed Closed</strong><span class="lp-b fail">ERROR</span></div>
      <div class="lp-obs-b">${esc(errMsg)}</div>
    </div>`;
  }
}

function renderLpAssets(assets) {
  if (!Array.isArray(assets) || !assets.length) {
    return '<div class="lp-obs"><div class="lp-obs-h"><strong>Standard retail fixtures</strong></div></div>';
  }
  return assets.map((a) => {
    if (typeof a === 'string') return `<div class="lp-obs"><div class="lp-obs-h"><strong>${esc(a)}</strong></div></div>`;
    const title = a.item || a.name || a.asset || 'Detected Asset';
    const cond = a.condition || a.status || '';
    const ev = a.visualEvidence || a.evidence || a.description || '';
    if (!a.item && !a.name && !a.asset) return `<div class="lp-obs"><div class="lp-obs-b">${esc(flatVal(a))}</div></div>`;
    return `<div class="lp-obs">
      <div class="lp-obs-h"><strong>${esc(title)}</strong>${cond ? `<span class="lp-b ${lpBadgeClass(cond)}">${esc(cond)}</span>` : ''}</div>
      ${ev ? `<div class="lp-obs-b">${esc(ev)}</div>` : ''}
    </div>`;
  }).join('');
}

function renderLpHazards(hazards) {
  if (!Array.isArray(hazards) || !hazards.length) {
    return '<div class="lp-obs ok"><div class="lp-obs-h"><strong>No major hazards detected</strong><span class="lp-b pass">SAFE</span></div></div>';
  }
  return hazards.map((h) => {
    if (typeof h === 'string') return `<div class="lp-obs"><div class="lp-obs-b">${esc(h)}</div></div>`;
    const issue = h.issue || h.hazard || h.observation || 'Safety Observation';
    const sev = h.severity || h.level || '';
    const ev = h.visualEvidence || h.evidence || '';
    const act = h.suggestedAction || h.action || '';
    const isHaz = /high|medium/i.test(sev);
    if (!h.issue && !h.hazard && !h.observation) return `<div class="lp-obs"><div class="lp-obs-b">${esc(flatVal(h))}</div></div>`;
    return `<div class="lp-obs ${isHaz ? 'haz' : ''}">
      <div class="lp-obs-h"><strong>${esc(issue)}</strong>${sev ? `<span class="lp-b ${lpBadgeClass(sev)}">${esc(sev)}</span>` : ''}</div>
      ${ev ? `<div class="lp-obs-b">${esc(ev)}</div>` : ''}
      ${act ? `<div class="lp-obs-a">💡 ${esc(act)}</div>` : ''}
    </div>`;
  }).join('');
}

function renderLpDamages(items) {
  if (!Array.isArray(items) || !items.length) {
    return '<div class="lp-obs"><div class="lp-obs-b">See summary for details.</div></div>';
  }
  return items.map((c) => {
    if (typeof c === 'string') return `<div class="lp-obs haz"><div class="lp-obs-b">${esc(c)}</div></div>`;
    const area = c.area || c.item || 'Observed Damage';
    const conf = c.confidence || c.severity || '';
    const obs = c.observation || c.detail || '';
    if (!c.area && !c.observation) return `<div class="lp-obs haz"><div class="lp-obs-b">${esc(flatVal(c))}</div></div>`;
    return `<div class="lp-obs haz">
      <div class="lp-obs-h"><strong>${esc(area)}</strong>${conf ? `<span class="lp-b ${lpBadgeClass(conf)}">${esc(conf)}</span>` : ''}</div>
      ${obs ? `<div class="lp-obs-b">${esc(obs)}</div>` : ''}
    </div>`;
  }).join('');
}

function syncPhonePhase1(d) {
  syncPhoneMerchantHeader();
  const f = d.aiFindings || {};
  const shop = f.shop || {};
  const inv = f.invoice || {};
  const assets = Array.isArray(shop.visibleAssets) ? shop.visibleAssets : [];
  const hazards = Array.isArray(shop.safetyObservations) ? shop.safetyObservations : [];
  const checks = Array.isArray(d.evidenceChecks) ? d.evidenceChecks : [];

  const target = $('lpScanContent');
  if (target) {
    target.innerHTML = `
      <div class="lp-banner ok">
        <div>
          <strong>LIVE AI EVIDENCE READY</strong>
          <small>${esc(d.assessmentId)} • ${esc(d.aiEngine)}</small>
        </div>
        <div class="sc">✓</div>
      </div>

      <div class="lp-card">
        <div class="lp-sec-h">Wholesale GST Bill (Live OCR)</div>
        <div class="lp-kv">
          <div><small>Extracted Total</small><strong>${esc(inv.totalAmountInr || 'Not legible')}</strong></div>
          <div><small>Buyer GSTIN</small><strong>${esc(inv.buyerGstin || 'N/A')}</strong></div>
          <div><small>Supplier</small><strong>${esc(inv.supplierName || 'N/A')}</strong></div>
          <div><small>Signage</small><strong>${esc(shop.visibleBusinessName || 'Verified')}</strong></div>
        </div>
      </div>

      <div class="lp-card">
        <div class="lp-sec-h">Detected Shop Assets (${assets.length})</div>
        <div class="lp-obs-list">${renderLpAssets(assets)}</div>
      </div>

      <div class="lp-card">
        <div class="lp-sec-h">Safety Observations (${hazards.length})</div>
        <div class="lp-obs-list">${renderLpHazards(hazards)}</div>
      </div>

      <div class="lp-card">
        <div class="lp-sec-h">Spring Boot Checks</div>
        ${checks.map((c) => `
          <div class="lp-chk">
            <div><b>${esc(c.check || 'Check')}</b><span class="d">${esc(c.explanation || '')}</span></div>
            <span class="lp-b ${lpBadgeClass(c.status)}">${esc(c.status)}</span>
          </div>`).join('')}
      </div>
    `;
  }

  // Update Home timeline & card
  const s1 = $('lpStep1');
  if (s1) { s1.className = 'lp-step done'; $('lpStep1Txt').textContent = `${assets.length} assets • Bill ${inv.totalAmountInr || 'extracted'}`; }
  const card = $('lpLiveStatusCard');
  if (card && !state.lastPhase2) {
    card.className = 'lp-card lp-status-card ok';
    $('lpStatusPill').textContent = '✓ PHASE 1 AI SCAN COMPLETE';
    $('lpStatusScore').textContent = `${assets.length} ASSETS`;
    $('lpStatusTitle').textContent = `Bill OCR: ${inv.totalAmountInr || 'Verified'}`;
    $('lpStatusSub').textContent = 'Ready for Phase 2 4-Layer Fraud Shield & daily BSUS quote.';
  }
  switchPhoneTab('scan');
}

function syncPhonePhase2(d) {
  syncPhoneMerchantHeader();
  const dec = d.decisionEngine;
  const tri = d.triangulation;
  const q = d.quote;
  const cls = dec.paytmTrustScore >= 80 ? 'ok' : (dec.paytmTrustScore >= 55 ? 'warn' : 'bad');
  const label = dec.decisionStatus === 'STP_APPROVED' ? 'AUTO_APPROVED (Eligible)' : dec.decisionStatus;
  const totalDaily = Math.round((q.dailySettlementDeductionInr || 0) + (q.festiveDailyAddOnInr || 0));

  const target = $('lpCoverContent');
  if (target) {
    target.innerHTML = `
      <div id="lpMonsoonSlot"></div>
      <div class="lp-banner ${cls}">
        <div>
          <strong>${esc(label)}</strong>
          <small>${esc(dec.actionSummary)}</small>
        </div>
        <div class="sc">${dec.paytmTrustScore}/100</div>
      </div>

      <div class="lp-quote">
        <div style="font-size:8.5px;font-weight:800;color:#7dd3fc;letter-spacing:.4px;">${esc(q.brokerEntity)} • BSUS QUOTE</div>
        <div class="lp-quote-top" style="margin-top:3px;">
          <b>${inr(q.totalIllustrativeCoverInr)}</b>
          <span>~₹${totalDaily}/day</span>
        </div>
        <small>Annual ~${inr(q.annualPremiumInr)} • Safety discount ${q.hazardDiscountAppliedPct}% • Value at Risk ${inr(tri.totalValueAtRiskInr)}</small>
      </div>

      <div class="lp-card">
        <div class="lp-sec-h">4-Layer Anti-Fraud Shield</div>
        ${(dec.checks || []).map((c) => `
          <div class="lp-chk">
            <div><b>${esc(c.layer)}</b><span class="d">${esc(c.detail)}</span></div>
            <span class="lp-b ${c.status === 'PASS' ? 'pass' : 'fail'}">${esc(c.status)}</span>
          </div>`).join('')}
      </div>

      <div class="lp-card">
        <div class="lp-sec-h">3-Signal Stock Triangulation</div>
        <div class="lp-kv">
          <div><small>Paytm (${tri.gmvWeightPct}%)</small><strong>${inr(tri.gmvSignalStockInr)}</strong></div>
          <div><small>Bill ×3 (${tri.invoiceWeightPct}%)</small><strong>${inr(tri.invoiceSignalStockInr)}</strong></div>
          <div><small>Vision (${tri.visionWeightPct}%)</small><strong>${inr(tri.visionAssetSignalInr)}</strong></div>
          <div><small>Bill vs Paytm Gap</small><strong class="${tri.invoiceVsGmvVariancePct <= 65 ? 'txt-green' : 'txt-red'}">${tri.invoiceVsGmvVariancePct}%</strong></div>
        </div>
      </div>
    `;
  }

  // Update Home Screen live!
  const s2 = $('lpStep2');
  if (s2) { s2.className = 'lp-step done'; $('lpStep2Txt').textContent = `Trust ${dec.paytmTrustScore}/100 • ${inr(q.totalIllustrativeCoverInr)} (~₹${totalDaily}/day)`; }

  const card = $('lpLiveStatusCard');
  if (card) {
    card.className = `lp-card lp-status-card ${cls}`;
    $('lpStatusPill').textContent = dec.paytmTrustScore >= 55 ? '🛡️ VYAPARKAVACH ACTIVE (SANDBOX)' : '🚨 INSTANT COVER BLOCKED (SIU)';
    $('lpStatusScore').textContent = `${dec.paytmTrustScore}/100`;
    $('lpStatusTitle').textContent = dec.paytmTrustScore >= 55 ? `${inr(q.totalIllustrativeCoverInr)} BSUS Cover` : 'Routed to Human Insurer Review';
    $('lpStatusSub').textContent = dec.paytmTrustScore >= 55 ? `~₹${totalDaily}/day settlement deduction • PIBPL Reg. 700` : dec.actionSummary;
  }

  const settleEl = $('lpSettlementLine');
  if (settleEl && dec.paytmTrustScore >= 55) {
    const net = Math.max(0, 11722 - totalDaily);
    settleEl.innerHTML = `Next Settlement: <strong>₹${net.toLocaleString('en-IN')}</strong> (after ₹${totalDaily} Kavach)`;
  }

  switchPhoneTab('cover');
}

function syncPhoneParametric(res) {
  const slot = $('lpMonsoonSlot');
  const html = `
    <div class="lp-banner ${res.triggered ? 'ok' : 'warn'}">
      <div>
        <strong>${res.triggered ? '⚡ MONSOON RELIEF TRIGGERED' : 'WEATHER MONITORING ACTIVE'}</strong>
        <small>${res.triggered ? `${inr(res.illustrativeReliefPayoutInr)} auto-payout (${res.rainfallMm24Hr} mm at Pin ${res.pinCode})` : `${res.rainfallMm24Hr} mm (below 85 mm threshold)`}</small>
      </div>
      <div class="sc">🌧️</div>
    </div>
  `;
  if (slot) slot.innerHTML = html;
  else if ($('lpCoverContent')) $('lpCoverContent').innerHTML = html;
  switchPhoneTab('cover');
}

function syncPhoneIncident(d) {
  const f = d.aiFindings || {};
  const cont = f.visualContinuityAssessment || 'REVIEW';
  const ok = /consistent/i.test(cont) && !/inconsistent/i.test(cont);
  const dmg = Array.isArray(f.possibleDamageObservations) ? f.possibleDamageObservations : [];
  const vis = Array.isArray(f.visibleChanges) ? f.visibleChanges : [];
  const fir = f.firExtraction && typeof f.firExtraction === 'object' ? f.firExtraction : null;

  const target = $('lpClaimsContent');
  if (target) {
    target.innerHTML = `
      <div class="lp-banner ${ok ? 'ok' : 'warn'}">
        <div>
          <strong>CONTINUITY: ${esc(cont)}</strong>
          <small>${esc(f.continuityReasoning || f.summary || '')}</small>
        </div>
        <div class="sc">${ok ? '✓' : '⚠️'}</div>
      </div>

      <div class="lp-card">
        <div class="lp-sec-h">AI Damage Observations (${dmg.length || vis.length})</div>
        <div class="lp-obs-list">${renderLpDamages(dmg.length ? dmg : vis)}</div>
      </div>

      ${fir ? `<div class="lp-card">
        <div class="lp-sec-h">Police FIR Live OCR</div>
        <div class="lp-kv">
          <div><small>FIR Number</small><strong>${esc(fir.firNumber || 'N/A')}</strong></div>
          <div><small>Police Station</small><strong>${esc(fir.policeStation || 'N/A')}</strong></div>
          <div><small>Category</small><strong>${esc(fir.incidentCategory || 'N/A')}</strong></div>
          <div><small>Reported Loss</small><strong>${esc(fir.reportedLossSummary || 'N/A')}</strong></div>
        </div>
      </div>` : ''}
    `;
  }

  const s3 = $('lpStep3');
  if (s3) { s3.className = 'lp-step done'; $('lpStep3Txt').textContent = `${cont} • ${d.firDocumentProvided ? 'FIR OCR attached' : 'Photo diff ready'}`; }
  switchPhoneTab('claims');
}

function resetLivePhoneMirror() {
  state.lastPhase2 = null;
  state.lastParametric = null;
  $('lpScanContent').innerHTML = '<div class="lp-empty-box"><div style="font-size:24px;">📷</div><strong>Assessment Deleted (DPDP)</strong><p>Baseline image wiped from server RAM. Run a new scan on the left.</p></div>';
  $('lpClaimsContent').innerHTML = '<div class="lp-empty-box"><div style="font-size:24px;">📋</div><strong>No Incident Claim Yet</strong><p>Run Claim &amp; Dossier on the left panel.</p></div>';
  $('lpStep1').className = 'lp-step'; $('lpStep1Txt').textContent = 'Waiting for shop + GST bill';
  $('lpStep2').className = 'lp-step'; $('lpStep2Txt').textContent = 'Waiting for 4-layer check';
  $('lpStep3').className = 'lp-step'; $('lpStep3Txt').textContent = 'Waiting for incident diff';
  const card = $('lpLiveStatusCard');
  if (card) {
    card.className = 'lp-card lp-status-card idle';
    $('lpStatusPill').textContent = '🛡️ SHOP INSURANCE • NOT ACTIVE';
    $('lpStatusScore').textContent = 'NEW';
    $('lpStatusTitle').textContent = 'Insure shop stock from ₹7–₹10/day';
    $('lpStatusSub').textContent = 'Baseline wiped. Run Phase 1 on the left to start again.';
  }
  $('lpSettlementLine').innerHTML = 'Next Settlement: <strong>₹11,722</strong> → HDFC ••4821';
  switchPhoneTab('home');
}

function syncPhoneDraftPhotos() {
  syncPhoneMerchantHeader();
  if (state.assessment) return;
  if (!state.shopPhoto && !state.invoicePhoto) return;
  const target = $('lpScanContent');
  if (!target) return;
  target.innerHTML = `
    <div class="lp-card">
      <div class="lp-sec-h">Captured Photos Ready for Live Gemini</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;text-align:center;">
          ${state.shopPhoto ? `<img src="${state.shopPhoto}" style="width:100%;height:88px;object-fit:cover;display:block;" alt="Shop">` : '<div style="height:88px;display:grid;place-items:center;font-size:10px;color:#64748b;">Shop photo pending</div>'}
          <div style="font-size:9.5px;font-weight:700;padding:4px;color:#002970;">Shop Photo</div>
        </div>
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;text-align:center;">
          ${state.invoicePhoto ? `<img src="${state.invoicePhoto}" style="width:100%;height:88px;object-fit:cover;display:block;" alt="Invoice">` : '<div style="height:88px;display:grid;place-items:center;font-size:10px;color:#64748b;">GST bill pending</div>'}
          <div style="font-size:9.5px;font-weight:700;padding:4px;color:#002970;">Wholesale GST Bill</div>
        </div>
      </div>
      <div style="font-size:10px;color:#0d875f;font-weight:700;margin-top:8px;">✓ Ready — click "Run live AI evidence assessment" on the left</div>
    </div>
  `;
  const s1 = $('lpStep1');
  if (s1) { s1.className = 'lp-step busy'; $('lpStep1Txt').textContent = 'Photos loaded — ready to scan'; }
}
