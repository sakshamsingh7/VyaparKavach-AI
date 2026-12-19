const $ = (id) => document.getElementById(id);

const mState = {
  screen: 'home',
  voiceLang: 'en',
  lastVoiceEn: '',
  lastVoiceHi: '',
  shopPhoto: null,
  invoicePhoto: null,
  incidentPhoto: null,
  firPhoto: null,
  incidentType: 'Fire',
  p2Profile: 'HONEST_RANDOM',
  browserLat: null,
  browserLng: null,
  assessment: null,
  phase2: null,
  incident: null,
  parametric: null
};

document.addEventListener('DOMContentLoaded', async () => {
  updateClock();
  setInterval(updateClock, 30000);

  // Navigation buttons (bottom nav, home cards, presenter sidebar)
  document.querySelectorAll('[data-goto]').forEach((el) => {
    el.addEventListener('click', () => gotoScreen(el.dataset.goto));
  });

  // Voice language toggle
  $('mVoiceEn').addEventListener('click', () => setLang('en'));
  $('mVoiceHi').addEventListener('click', () => setLang('hi'));
  $('mReplayVoice').addEventListener('click', () => {
    const txt = mState.voiceLang === 'hi' ? (mState.lastVoiceHi || mState.lastVoiceEn) : mState.lastVoiceEn;
    if (txt) speakVoice(txt);
  });
  $('mCloseVoice').addEventListener('click', () => {
    $('mSoundboxToast').classList.add('hidden');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  });

  // Settings dialog
  const openCfg = () => $('mSettingsDialog').showModal();
  $('stageConfigBtn').addEventListener('click', openCfg);
  $('phoneConfigIcon').addEventListener('click', openCfg);
  $('mSaveKey').addEventListener('click', saveKey);
  $('mClearKey').addEventListener('click', clearKey);

  // Phase 1 file inputs & demo loaders
  $('mShopInput').addEventListener('change', (e) => loadFile(e, 'shopPhoto', 'mShopPrev', 'mShopPh'));
  $('mInvoiceInput').addEventListener('change', (e) => loadFile(e, 'invoicePhoto', 'mInvoicePrev', 'mInvoicePh'));
  $('mLoadSafeDemo').addEventListener('click', () => loadDemoKit('safe'));
  $('mLoadHazardDemo').addEventListener('click', () => loadDemoKit('hazard'));
  $('mAssessForm').addEventListener('submit', runPhase1);

  // Phase 2 controls
  $('mProfHonest').addEventListener('click', () => setP2Profile('HONEST_RANDOM'));
  $('mProfFraud').addEventListener('click', () => setP2Profile('FRAUD_SPOOF'));
  $('mGpsSlider').addEventListener('input', updateSliders);
  $('mSurgeSlider').addEventListener('input', updateSliders);
  $('mRainSlider').addEventListener('input', updateSliders);
  $('mRealGpsBtn').addEventListener('click', grabBrowserGps);
  $('mRunP2Btn').addEventListener('click', runPhase2);
  $('mTriggerRainBtn').addEventListener('click', runMonsoon);

  // Claims controls
  document.querySelectorAll('#mIncTypePills .inc-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#mIncTypePills .inc-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mState.incidentType = btn.dataset.val;
    });
  });
  $('mIncPhotoInput').addEventListener('change', (e) => loadFile(e, 'incidentPhoto', 'mIncPrev', 'mIncPh'));
  $('mFirInput').addEventListener('change', (e) => loadFile(e, 'firPhoto', 'mFirPrev', 'mFirPh'));
  $('mLoadFloodBtn').addEventListener('click', loadFloodDemo);
  $('mLoadFirBtn').addEventListener('click', loadFirDemo);
  $('mIncidentForm').addEventListener('submit', runIncident);

  // Dossier modal
  $('mCloseDossier').addEventListener('click', () => $('mDossierDialog').close());
  $('mPrintDossier').addEventListener('click', () => window.print());

  updateSliders();
  await refreshConfig();
});

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  $('phoneClock').textContent = `${hh}:${mm}`;
}

function gotoScreen(name) {
  mState.screen = name;
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  const target = $('scr-' + name);
  if (target) target.classList.add('active');

  document.querySelectorAll('.bn-item').forEach((b) => b.classList.toggle('active', b.dataset.goto === name));
  document.querySelectorAll('.dg-step').forEach((b) => b.classList.toggle('active', b.dataset.goto === name));
  $('appViewport').scrollTop = 0;
}

function setLang(lang) {
  mState.voiceLang = lang;
  $('mVoiceEn').classList.toggle('active', lang === 'en');
  $('mVoiceHi').classList.toggle('active', lang === 'hi');
  showToast(lang === 'hi' ? 'Soundbox voice set to Hinglish / Hindi' : 'Soundbox voice set to English');
}

function showToast(msg) {
  const el = $('phoneToast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

function playSoundbox(enText, hiText) {
  mState.lastVoiceEn = enText || '';
  mState.lastVoiceHi = hiText || enText || '';
  const activeText = mState.voiceLang === 'hi' ? mState.lastVoiceHi : mState.lastVoiceEn;
  $('mSoundboxText').textContent = activeText;
  $('mSoundboxToast').classList.remove('hidden');
  speakVoice(activeText);
}

function playSampleSoundbox() {
  playSoundbox(
    'Paytm VyaparKavach Active! Your shop Sharma Kirana is protected via Paytm Insurance Broking.',
    'Paytm par 485 rupaye prapt hue. Aapki dukan Sharma Kirana VyaparKavach se surakshit hai.'
  );
}

function speakVoice(text) {
  if (!('speechSynthesis' in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = mState.voiceLang === 'hi' ? 'hi-IN' : 'en-IN';
    u.rate = 0.98;
    window.speechSynthesis.speak(u);
  } catch (_) {}
}

async function refreshConfig() {
  try {
    const res = await fetch('/api/v1/config');
    const cfg = await res.json();
    setEngineBadge(cfg.aiConfigured, cfg.activeModel);
    if (cfg.activeModel) $('mModelSelect').value = cfg.activeModel;
  } catch (_) {
    setEngineBadge(false, '');
  }
}

function setEngineBadge(ready, model) {
  const stage = $('stageEngineBadge');
  const mini = $('phoneAiMini');
  stage.className = `status-pill ${ready ? 'on' : 'off'}`;
  stage.textContent = ready ? `LIVE GEMINI • ${model}` : 'AI KEY REQUIRED';
  mini.className = `ai-mini ${ready ? 'on' : 'off'}`;
  mini.textContent = ready ? 'AI LIVE' : 'AI OFF';
}

async function saveKey() {
  const apiKey = $('mApiKey').value.trim();
  const model = $('mModelSelect').value;
  if (apiKey.length < 20) {
    $('mSettingsMsg').textContent = 'Enter a valid Gemini API key (20+ chars).';
    return;
  }
  try {
    const res = await fetch('/api/v1/config/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, model })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not save key');
    setEngineBadge(data.aiConfigured, data.activeModel);
    $('mApiKey').value = '';
    $('mSettingsMsg').textContent = 'Live Gemini key saved in server memory!';
    setTimeout(() => $('mSettingsDialog').close(), 650);
  } catch (err) {
    $('mSettingsMsg').textContent = err.message;
  }
}

async function clearKey() {
  try {
    const res = await fetch('/api/v1/config/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey: '', model: $('mModelSelect').value })
    });
    const data = await res.json();
    setEngineBadge(data.aiConfigured, data.activeModel);
    $('mSettingsMsg').textContent = 'Key cleared. Workflows will fail closed (HTTP 503).';
  } catch (err) {
    $('mSettingsMsg').textContent = err.message;
  }
}

function setPreview(prevId, phId, dataUrl) {
  const img = $(prevId);
  const ph = $(phId);
  if (dataUrl) {
    img.src = dataUrl;
    img.classList.remove('hidden');
    ph.classList.add('hidden');
  } else {
    img.src = '';
    img.classList.add('hidden');
    ph.classList.remove('hidden');
  }
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read file'));
    r.readAsDataURL(file);
  });
}

async function loadFile(event, key, prevId, phId) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const dataUrl = await readFileAsDataUrl(file);
    mState[key] = dataUrl;
    setPreview(prevId, phId, dataUrl);
  } catch (e) {
    showToast(e.message);
  }
}

async function fetchSample(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load demo sample');
  const blob = await res.blob();
  return readFileAsDataUrl(blob);
}

async function loadDemoKit(variant) {
  const isHaz = variant === 'hazard';
  try {
    showToast('Loading synthetic non-PII demo kit…');
    const [shopData, invData] = await Promise.all([
      fetchSample(isHaz ? '/demo-samples/sharma_kirana_shop_hazard.jpg' : '/demo-samples/sharma_kirana_shop.jpg'),
      fetchSample('/demo-samples/sharma_wholesale_bill.jpg')
    ]);
    $('mBizName').value = 'Sharma Kirana & General Store';
    $('mBizType').value = 'Kirana / General Store';
    $('mLocation').value = 'Sector 62, Noida 201309';
    $('mGstin').value = '09AAACS1234F1Z5';
    $('mConsent').checked = true;
    mState.shopPhoto = shopData;
    mState.invoicePhoto = invData;
    setPreview('mShopPrev', 'mShopPh', shopData);
    setPreview('mInvoicePrev', 'mInvoicePh', invData);
    showToast(isHaz ? 'Hazard shop + GST bill loaded!' : 'Sharma Kirana + GST bill loaded!');
  } catch (e) {
    showToast(e.message);
  }
}

async function postJson(url, payload) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({ error: 'Invalid server response' }));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ==================== PHASE 1: LIVE GEMINI SCAN ====================
async function runPhase1(e) {
  e.preventDefault();
  $('mAssessError').classList.add('hidden');
  if (!mState.shopPhoto || !mState.invoicePhoto) {
    $('mAssessError').textContent = 'Upload both a shop photo and wholesale GST bill (or tap "Safe Kirana" above).';
    $('mAssessError').classList.remove('hidden');
    return;
  }
  $('mAssessSubmit').disabled = true;
  $('mAssessLoading').classList.remove('hidden');
  $('mAssessResults').classList.add('hidden');

  try {
    const data = await postJson('/api/v1/assessments', {
      businessName: $('mBizName').value.trim(),
      businessType: $('mBizType').value.trim(),
      gstin: $('mGstin').value.trim(),
      location: $('mLocation').value.trim(),
      shopPhotoBase64: mState.shopPhoto,
      invoicePhotoBase64: mState.invoicePhoto,
      consentToAiProcessing: $('mConsent').checked
    });
    mState.assessment = data;
    renderPhase1Results(data);
    updateLinkedBanners();
    showToast('Live Gemini Phase 1 scan complete!');
  } catch (err) {
    $('mAssessError').textContent = err.message;
    $('mAssessError').classList.remove('hidden');
  } finally {
    $('mAssessSubmit').disabled = false;
    $('mAssessLoading').classList.add('hidden');
  }
}


function prettyKey(k) {
  return String(k || '').replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
}

function formatReadableFallback(obj) {
  if (obj == null) return '';
  if (typeof obj !== 'object') return esc(obj);
  if (Array.isArray(obj)) return obj.map(formatReadableFallback).join(', ');
  return Object.entries(obj)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `<div><strong>${esc(prettyKey(k))}:</strong> ${formatReadableFallback(v)}</div>`)
    .join('');
}

function condClass(val) {
  const s = String(val || '').toUpperCase();
  if (s === 'GOOD' || s === 'LOW' || s === 'CLEAR' || s === 'PASS' || s === 'TEXT_MATCH') return 'pass';
  if (s === 'POOR' || s === 'HIGH' || s === 'FAIL' || s === 'MISMATCH') return 'fail';
  return 'warn';
}

function renderAssetCards(assets) {
  if (!Array.isArray(assets) || !assets.length) {
    return '<div class="obs-card"><div class="obs-head"><strong>Standard retail fixtures</strong><span class="chk-badge neutral">INFO</span></div></div>';
  }
  return assets.map((a) => {
    if (typeof a === 'string') {
      return `<div class="obs-card"><div class="obs-head"><strong>${esc(a)}</strong></div></div>`;
    }
    const title = a.item || a.name || a.asset || a.label || 'Detected Asset';
    const cond = a.condition || a.status || '';
    const detail = a.visualEvidence || a.evidence || a.description || '';
    if (!a.item && !a.name && !a.asset) {
      return `<div class="obs-card"><div class="obs-body">${formatReadableFallback(a)}</div></div>`;
    }
    return `<div class="obs-card">
      <div class="obs-head">
        <strong>${esc(title)}</strong>
        ${cond ? `<span class="chk-badge ${condClass(cond)}">${esc(cond)}</span>` : ''}
      </div>
      ${detail ? `<div class="obs-body">${esc(detail)}</div>` : ''}
    </div>`;
  }).join('');
}

function renderSafetyCards(hazards) {
  if (!Array.isArray(hazards) || !hazards.length) {
    return '<div class="obs-card ok"><div class="obs-head"><strong>No major hazards flagged</strong><span class="chk-badge pass">SAFE</span></div></div>';
  }
  return hazards.map((h) => {
    if (typeof h === 'string') {
      const isRisk = /high|medium|exposed|wire|hazard|no fire/i.test(h);
      return `<div class="obs-card ${isRisk ? 'haz' : ''}"><div class="obs-body">${esc(h)}</div></div>`;
    }
    const issue = h.issue || h.hazard || h.observation || h.title || 'Safety Observation';
    const sev = h.severity || h.level || '';
    const ev = h.visualEvidence || h.evidence || '';
    const act = h.suggestedAction || h.action || '';
    const isRisk = /high|medium/i.test(sev);
    if (!h.issue && !h.hazard && !h.observation) {
      return `<div class="obs-card"><div class="obs-body">${formatReadableFallback(h)}</div></div>`;
    }
    return `<div class="obs-card ${isRisk ? 'haz' : ''}">
      <div class="obs-head">
        <strong>${esc(issue)}</strong>
        ${sev ? `<span class="chk-badge ${condClass(sev)}">${esc(sev)}</span>` : ''}
      </div>
      ${ev ? `<div class="obs-body">${esc(ev)}</div>` : ''}
      ${act ? `<div class="obs-action">💡 ${esc(act)}</div>` : ''}
    </div>`;
  }).join('');
}

function renderDamageCards(changes) {
  if (!Array.isArray(changes) || !changes.length) {
    return '<div class="obs-card"><div class="obs-body">See summary below.</div></div>';
  }
  return changes.map((c) => {
    if (typeof c === 'string') {
      return `<div class="obs-card haz"><div class="obs-body">${esc(c)}</div></div>`;
    }
    const area = c.area || c.item || c.location || 'Observed Damage';
    const conf = c.confidence || c.severity || '';
    const obs = c.observation || c.detail || c.description || '';
    if (!c.area && !c.observation) {
      return `<div class="obs-card haz"><div class="obs-body">${formatReadableFallback(c)}</div></div>`;
    }
    return `<div class="obs-card haz">
      <div class="obs-head">
        <strong>${esc(area)}</strong>
        ${conf ? `<span class="chk-badge ${condClass(conf)}">${esc(conf)}</span>` : ''}
      </div>
      ${obs ? `<div class="obs-body">${esc(obs)}</div>` : ''}
    </div>`;
  }).join('');
}

function renderPhase1Results(d) {
  const f = d.aiFindings || {};
  const shop = f.shop || {};
  const inv = f.invoice || {};
  const assets = Array.isArray(shop.visibleAssets) ? shop.visibleAssets : [];
  const hazards = Array.isArray(shop.safetyObservations) ? shop.safetyObservations : [];
  const checks = Array.isArray(d.evidenceChecks) ? d.evidenceChecks : [];

  const checksHtml = checks.map((c) => {
    const cls = c.status === 'TEXT_MATCH' ? 'pass' : (c.status === 'MISMATCH' || c.status === 'REVIEW' ? 'fail' : 'neutral');
    const title = c.check || c.label || 'Check';
    const detail = c.explanation || c.detail || '';
    return `<div class="check-row">
      <div><strong>${esc(title)}</strong><div style="color:#64748b;font-size:10px;margin-top:2px;">${esc(detail)}</div></div>
      <span class="chk-badge ${cls}">${esc(c.status)}</span>
    </div>`;
  }).join('');

  $('mAssessResults').innerHTML = `
    <div class="res-block">
      <div class="p-card" style="border-color:#34d399;background:#f0fdf4;">
        <div class="res-head">
          <strong style="font-size:13px;color:#065f46;">✓ Live AI Evidence Ready</strong>
          <span class="res-id">${esc(d.assessmentId)}</span>
        </div>
        <div style="font-size:11.5px;color:#0f172a;line-height:1.4;">${esc(f.summary || 'Shop & wholesale bill extracted via Live Gemini.')}</div>
      </div>

      <div class="p-card">
        <div class="sec-title">Wholesale GST Invoice (Live OCR)</div>
        <div class="kv-grid">
          <div class="kv-box"><small>Extracted Total</small><strong>${esc(inv.totalAmountInr || 'Not legible')}</strong></div>
          <div class="kv-box"><small>Buyer GSTIN</small><strong>${esc(inv.buyerGstin || 'N/A')}</strong></div>
          <div class="kv-box"><small>Supplier</small><strong>${esc(inv.supplierName || 'N/A')}</strong></div>
          <div class="kv-box"><small>Signage Visible</small><strong>${esc(shop.visibleBusinessName || 'Verified')}</strong></div>
        </div>
      </div>

      <div class="p-card">
        <div class="sec-title">Detected Shop Assets (${assets.length})</div>
        <div class="obs-list">${renderAssetCards(assets)}</div>
        <div class="sec-title" style="margin-top:12px;">Safety &amp; Hazard Observations (${hazards.length})</div>
        <div class="obs-list">${renderSafetyCards(hazards)}</div>
      </div>

      <div class="p-card">
        <div class="sec-title">Deterministic Spring Boot Checks</div>
        ${checksHtml}
      </div>

      <button class="paytm-cta green" type="button" id="mProceedToP2">
        Continue to 4-Layer Fraud Shield &amp; Quote →
      </button>
    </div>
  `;
  $('mAssessResults').classList.remove('hidden');
  $('mProceedToP2').addEventListener('click', () => {
    gotoScreen('protect');
    runPhase2();
  });
}

function updateLinkedBanners() {
  if (mState.assessment) {
    const invAmt = mState.assessment.aiFindings?.invoice?.totalAmountInr || 'extracted';
    $('mP2LinkBanner').className = 'm-alert ok';
    $('mP2LinkBanner').innerHTML = `<strong>✓ Grounded on Live Phase 1 (${esc(mState.assessment.assessmentId)}):</strong> Using live Gemini GST bill (${esc(invAmt)}) &amp; detected shop assets + simulated Paytm telemetry.`;
    $('mClaimBaseBanner').className = 'm-alert ok';
    $('mClaimBaseBanner').innerHTML = `<strong>✓ Baseline Shop Locked (${esc(mState.assessment.assessmentId)}):</strong> Ready to run live Before-vs-After damage comparison for ${esc(mState.assessment.businessName)}.`;
  }
}

// ==================== PHASE 2: FRAUD SHIELD, QUOTE & MONSOON ====================
function setP2Profile(prof) {
  mState.p2Profile = prof;
  $('mProfHonest').classList.toggle('active', prof === 'HONEST_RANDOM');
  $('mProfFraud').classList.toggle('active', prof === 'FRAUD_SPOOF');
  $('mGpsSlider').value = prof === 'FRAUD_SPOOF' ? 1450 : 18;
  mState.browserLat = null;
  mState.browserLng = null;
  updateSliders();
}

function updateSliders() {
  const gps = Number($('mGpsSlider').value);
  const gpsEl = $('mGpsVal');
  gpsEl.textContent = gps <= 120 ? `${gps} m (Inside)` : `${gps} m (Outside!)`;
  gpsEl.className = gps <= 120 ? 'txt-green' : 'txt-red';

  const surge = Number($('mSurgeSlider').value);
  $('mSurgeVal').textContent = surge > 0 ? `+${surge}% Festive Surge` : '0% (Base Cover)';

  const rain = Number($('mRainSlider').value);
  $('mRainVal').textContent = `${rain} mm ${rain >= 85 ? '• TRIGGER!' : ''}`;
  $('mRainVal').className = rain >= 85 ? 'txt-red' : 'txt-green';
}

function grabBrowserGps() {
  if (!navigator.geolocation) {
    showToast('Geolocation not supported in this browser.');
    return;
  }
  showToast('Requesting phone/browser GPS…');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      mState.browserLat = pos.coords.latitude;
      mState.browserLng = pos.coords.longitude;
      $('mGpsSrc').textContent = `Live GPS: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`;
      showToast('Real GPS coordinates captured!');
    },
    () => showToast('GPS permission denied — using slider offset.')
  );
}

async function runPhase2() {
  $('mP2Error').classList.add('hidden');
  $('mRunP2Btn').disabled = true;
  $('mRunP2Btn').textContent = 'Running 4-Layer Fraud Shield…';

  try {
    const data = await postJson('/api/v1/phase2/simulate', {
      assessmentId: mState.assessment ? mState.assessment.assessmentId : null,
      businessName: mState.assessment ? mState.assessment.businessName : ($('mBizName').value.trim() || 'Sharma Kirana & General Store'),
      businessType: mState.assessment ? mState.assessment.businessType : ($('mBizType').value.trim() || 'Kirana / General Store'),
      location: mState.assessment ? mState.assessment.location : ($('mLocation').value.trim() || 'Sector 62, Noida 201309'),
      simulationProfile: mState.p2Profile,
      gpsOffsetMetersOverride: mState.browserLat != null ? null : Number($('mGpsSlider').value),
      browserLat: mState.browserLat,
      browserLng: mState.browserLng,
      festiveSurgePct: Number($('mSurgeSlider').value),
      applyHazardMitigationPledge: $('mPledgeCheck').checked,
      randomizeTelemetry: false
    });
    mState.phase2 = data;
    renderPhase2(data);
    updateHomeFromPhase2(data);
    playSoundbox(data.soundboxVoiceScriptEn, data.soundboxVoiceScriptHi);
  } catch (err) {
    $('mP2Error').textContent = err.message;
    $('mP2Error').classList.remove('hidden');
  } finally {
    $('mRunP2Btn').disabled = false;
    $('mRunP2Btn').textContent = 'Run 4-Layer Fraud Shield & Quote →';
  }
}

function fmtInr(v) {
  return '₹' + Math.round(Number(v || 0)).toLocaleString('en-IN');
}

function updateHomeFromPhase2(d) {
  const q = d.quote;
  const dec = d.decisionEngine;
  $('mRainPin').textContent = d.paytmTelemetry?.registeredPinCode || '201309';
  if (dec.paytmTrustScore >= 55) {
    $('homeActivePolicyCard').classList.remove('hidden');
    $('homeTrustChip').textContent = `Trust ${dec.paytmTrustScore}/100`;
    $('homeCoverAmt').textContent = `${fmtInr(q.totalIllustrativeCoverInr)} BSUS Cover`;
    const totalDaily = Math.round((q.dailySettlementDeductionInr || 0) + (q.festiveDailyAddOnInr || 0));
    $('homeDailyAmt').textContent = `~₹${totalDaily}/day settlement deduction • PIBPL`;
    const net = Math.max(0, 11722 - totalDaily);
    $('homeSettlementNote').innerHTML = `Next Settlement: <strong>₹${net.toLocaleString('en-IN')}</strong> (after ₹${totalDaily} Kavach)`;
  }
}

function renderPhase2(d) {
  const dec = d.decisionEngine;
  const tri = d.triangulation;
  const q = d.quote;
  const tel = d.paytmTelemetry;
  const ledger = Array.isArray(d.settlementLedger) ? d.settlementLedger.slice(0, 5) : [];

  const bannerCls = dec.paytmTrustScore >= 80 ? 'ok' : (dec.paytmTrustScore >= 55 ? 'warn' : 'bad');
  const checksHtml = (dec.checks || []).map((c) => `
    <div class="check-row">
      <div><strong>${esc(c.layer)}</strong><div style="color:#64748b;font-size:10px;margin-top:2px;">${esc(c.detail)}</div></div>
      <span class="chk-badge ${c.status === 'PASS' ? 'pass' : 'fail'}">${esc(c.status)}</span>
    </div>
  `).join('');

  const ledgerRows = ledger.map((r) => `
    <tr>
      <td>${esc(r.dayLabel)}</td>
      <td>${fmtInr(r.grossSoundboxInflowInr)}</td>
      <td style="color:#c81e1e;font-weight:700;">−${fmtInr(r.kavachDeductionInr)}</td>
      <td style="color:#0d875f;font-weight:700;">${fmtInr(r.netSettledToBankInr)}</td>
    </tr>
  `).join('');

  const totalDaily = Math.round((q.dailySettlementDeductionInr || 0) + (q.festiveDailyAddOnInr || 0));

  $('mP2Results').innerHTML = `
    <div class="res-block">
      <div class="trust-banner ${bannerCls}">
        <div>
          <div class="tb-status">${esc(dec.decisionStatus)}</div>
          <div class="tb-desc">${esc(dec.actionSummary)}</div>
        </div>
        <div class="tb-score">${dec.paytmTrustScore}<span style="font-size:12px;opacity:.85;">/100</span></div>
      </div>

      <div class="quote-hero">
        <div style="font-size:10px;font-weight:800;letter-spacing:.5px;color:#7dd3fc;">${esc(q.brokerEntity)} • ILLUSTRATIVE QUOTE</div>
        <div class="qh-row" style="margin-top:4px;">
          <div class="qh-cover">${fmtInr(q.totalIllustrativeCoverInr)}</div>
          <div class="qh-daily">~₹${totalDaily}/day</div>
        </div>
        <div class="qh-meta">
          ${esc(q.productFramework)} • Annual ~${fmtInr(q.annualPremiumInr)} • Safety discount: ${q.hazardDiscountAppliedPct}%
        </div>
        <div class="qh-actions">
          <button type="button" class="qh-btn voice" id="mPlayQuoteVoice">🔊 Soundbox Alert</button>
          <button type="button" class="qh-btn next" id="mGoClaimsBtn">Test Claim Diff →</button>
        </div>
      </div>

      <div class="p-card">
        <div class="sec-title">4-Layer Anti-Fraud Shield</div>
        ${checksHtml}
      </div>

      <div class="p-card">
        <div class="sec-title">3-Signal Stock Triangulation</div>
        <div class="kv-grid">
          <div class="kv-box"><small>Paytm Sales (${tri.gmvWeightPct}%)</small><strong>${fmtInr(tri.gmvSignalStockInr)}</strong></div>
          <div class="kv-box"><small>Bill ×3 (${tri.invoiceWeightPct}%)</small><strong>${fmtInr(tri.invoiceSignalStockInr)}</strong></div>
          <div class="kv-box"><small>Vision (${tri.visionWeightPct}%)</small><strong>${fmtInr(tri.visionAssetSignalInr)}</strong></div>
          <div class="kv-box"><small>Bill vs. Paytm Gap</small><strong class="${tri.invoiceVsGmvVariancePct <= 65 ? 'txt-green' : 'txt-red'}">${tri.invoiceVsGmvVariancePct}% ${tri.invoiceVsGmvVariancePct <= 65 ? '(PASS)' : '(CAPPED)'}</strong></div>
        </div>
        <div style="margin-top:8px;padding:8px;background:#eff6ff;border-radius:9px;font-size:11px;color:#002970;">
          <strong>Total Value at Risk: ${fmtInr(tri.totalValueAtRiskInr)}</strong> (Blended Stock ${fmtInr(tri.triangulatedStockInr)} + Fixed Assets ${fmtInr(tri.estimatedFixedAssetsInr)})
        </div>
      </div>

      <div class="p-card">
        <div class="sec-row">
          <span class="sec-title">Daily Settlement Preview</span>
          <span class="sec-muted">MID ${esc(tel.simulatedMid)}</span>
        </div>
        <table class="ledger-tbl">
          <thead><tr><th>Day</th><th>Inflow</th><th>Kavach</th><th>Net Bank</th></tr></thead>
          <tbody>${ledgerRows}</tbody>
        </table>
      </div>
    </div>
  `;
  $('mP2Results').classList.remove('hidden');
  $('mPlayQuoteVoice').addEventListener('click', () => playSoundbox(d.soundboxVoiceScriptEn, d.soundboxVoiceScriptHi));
  $('mGoClaimsBtn').addEventListener('click', () => gotoScreen('claims'));
}

async function runMonsoon() {
  $('mTriggerRainBtn').disabled = true;
  try {
    const data = await postJson('/api/v1/phase2/parametric', {
      assessmentId: mState.assessment ? mState.assessment.assessmentId : null,
      businessName: mState.phase2 ? mState.phase2.businessName : 'Sharma Kirana & General Store',
      soundboxDeviceId: mState.phase2?.paytmTelemetry?.soundboxDeviceId || 'SBX-NCR-88412',
      pinCode: mState.phase2?.paytmTelemetry?.registeredPinCode || '201309',
      rainfallMm24Hr: Number($('mRainSlider').value)
    });
    mState.parametric = data;
    $('mRainResult').className = `m-alert ${data.triggered ? 'ok' : 'info'}`;
    $('mRainResult').style.marginTop = '10px';
    $('mRainResult').innerHTML = `
      <strong>${data.triggered ? `⚡ TRIGGERED — ${fmtInr(data.illustrativeReliefPayoutInr)} Instant Relief` : 'Below 85mm Threshold — Monitoring Active'}</strong>
      <div style="margin-top:4px;font-size:11px;">${esc(data.explanation)}</div>
    `;
    $('mRainResult').classList.remove('hidden');
    playSoundbox(data.soundboxVoiceScriptEn, data.soundboxVoiceScriptHi);
  } catch (err) {
    showToast(err.message);
  } finally {
    $('mTriggerRainBtn').disabled = false;
  }
}

// ==================== SCREEN 4: LIVE INCIDENT & FIR DOSSIER ====================
async function loadFloodDemo() {
  try {
    showToast('Loading flood-damaged shop photo…');
    const img = await fetchSample('/demo-samples/sharma_damaged_shop.jpg');
    mState.incidentPhoto = img;
    setPreview('mIncPrev', 'mIncPh', img);
    selectIncType('Flood / water ingress');
    $('mIncDesc').value = 'Monsoon water ingress & electrical short-circuit near MCB; lower FMCG cartons waterlogged.';
    showToast('Damaged shop photo loaded!');
  } catch (e) { showToast(e.message); }
}

async function loadFirDemo() {
  try {
    showToast('Loading synthetic Police FIR…');
    const img = await fetchSample('/demo-samples/sharma_incident_fir.jpg');
    mState.firPhoto = img;
    setPreview('mFirPrev', 'mFirPh', img);
    selectIncType('Burglary / forced entry');
    if (!$('mIncDesc').value.trim()) {
      $('mIncDesc').value = 'Rolling shutter locks pried open overnight; missing cartons & water damage. FIR-0412/2026-SEC58-NOIDA attached.';
    }
    showToast('Police FIR loaded!');
  } catch (e) { showToast(e.message); }
}

function selectIncType(val) {
  mState.incidentType = val;
  document.querySelectorAll('#mIncTypePills .inc-pill').forEach((b) => b.classList.toggle('active', b.dataset.val === val));
}

async function runIncident(e) {
  e.preventDefault();
  $('mIncError').classList.add('hidden');
  if (!mState.assessment) {
    $('mIncError').textContent = 'Please complete Step 1 (AI Shop Scan) first so we have a baseline photo to compare against.';
    $('mIncError').classList.remove('hidden');
    return;
  }
  if (!mState.incidentPhoto) {
    $('mIncError').textContent = 'Upload a post-incident photo (or tap "Flood Photo" above).';
    $('mIncError').classList.remove('hidden');
    return;
  }

  $('mIncSubmit').disabled = true;
  $('mIncLoading').classList.remove('hidden');
  $('mIncResults').classList.add('hidden');

  try {
    const data = await postJson('/api/v1/incidents', {
      assessmentId: mState.assessment.assessmentId,
      incidentType: mState.incidentType,
      incidentDescription: $('mIncDesc').value.trim(),
      incidentPhotoBase64: mState.incidentPhoto,
      firDocumentBase64: mState.firPhoto,
      consentToAiProcessing: $('mIncConsent').checked
    });
    mState.incident = data;
    renderIncidentResults(data);
    showToast('Before vs. After AI comparison complete!');
  } catch (err) {
    $('mIncError').textContent = err.message;
    $('mIncError').classList.remove('hidden');
  } finally {
    $('mIncSubmit').disabled = false;
    $('mIncLoading').classList.add('hidden');
  }
}

function renderIncidentResults(d) {
  const f = d.aiFindings || {};
  const continuity = f.visualContinuityAssessment || 'REVIEW';
  const isConsistent = /consistent/i.test(continuity) && !/inconsistent/i.test(continuity);
  const dmg = Array.isArray(f.possibleDamageObservations) ? f.possibleDamageObservations : [];
  const visChanges = Array.isArray(f.visibleChanges) ? f.visibleChanges : [];
  const fir = f.firExtraction && typeof f.firExtraction === 'object' ? f.firExtraction : null;
  const firChecks = Array.isArray(d.firChecks) ? d.firChecks : [];

  const firCard = fir ? `
    <div class="p-card">
      <div class="sec-title">Police FIR Live OCR</div>
      <div class="kv-grid">
        <div class="kv-box"><small>FIR Number</small><strong>${esc(fir.firNumber || 'N/A')}</strong></div>
        <div class="kv-box"><small>Police Station</small><strong>${esc(fir.policeStation || 'N/A')}</strong></div>
        <div class="kv-box"><small>Category</small><strong>${esc(fir.incidentCategory || 'N/A')}</strong></div>
        <div class="kv-box"><small>Reported Loss</small><strong>${esc(fir.reportedLossSummary || 'N/A')}</strong></div>
      </div>
    </div>
  ` : '';

  const firChecksHtml = firChecks.length ? `
    <div class="p-card">
      <div class="sec-title">FIR &amp; Claim Readiness Checks</div>
      ${firChecks.map((c) => {
        const cls = c.status === 'TEXT_MATCH' ? 'pass' : (c.status === 'MISMATCH' || c.status === 'REVIEW' ? 'fail' : 'neutral');
        return `<div class="check-row">
          <div><strong>${esc(c.check || c.label || 'Check')}</strong><div style="color:#64748b;font-size:10px;margin-top:2px;">${esc(c.explanation || c.detail || '')}</div></div>
          <span class="chk-badge ${cls}">${esc(c.status)}</span>
        </div>`;
      }).join('')}
    </div>
  ` : '';

  $('mIncResults').innerHTML = `
    <div class="res-block">
      <div class="trust-banner ${isConsistent ? 'ok' : 'warn'}">
        <div>
          <div class="tb-status">PREMISES CONTINUITY: ${esc(continuity)}</div>
          <div class="tb-desc">${esc(f.continuityReasoning || f.summary || '')}</div>
        </div>
        <div style="font-size:22px;">${isConsistent ? '✓' : '⚠️'}</div>
      </div>

      <div class="p-card">
        <div class="sec-title">AI Damage Observations (${dmg.length})</div>
        <div class="obs-list">${renderDamageCards(dmg.length ? dmg : visChanges)}</div>
        ${visChanges.length && dmg.length ? `
          <div class="sec-title" style="margin-top:10px;">Visible Before vs. After Changes</div>
          <ul class="mini-ul">${visChanges.map((v) => `<li>${typeof v === 'object' ? formatReadableFallback(v) : esc(v)}</li>`).join('')}</ul>
        ` : ''}
      </div>

      ${firCard}
      ${firChecksHtml}

      <div class="p-card" style="background:#eff6ff;border-color:#93c5fd;">
        <div class="sec-title">Insurer Claim Dossier Ready (&lt;₹1L No-Survey Rule)</div>
        <p class="m-muted-p">Combines Phase 1 live scan, Phase 2 Paytm trust score, and Before/After + FIR diff into one insurer-reviewable file.</p>
        <div class="ds-btns">
          <button type="button" class="chip-btn primary" id="mOpenDossierBtn">📄 Open / Print PDF</button>
          <button type="button" class="chip-btn warn" id="mDownloadDossierBtn">⬇ Export JSON</button>
        </div>
      </div>
    </div>
  `;
  $('mIncResults').classList.remove('hidden');
  $('mOpenDossierBtn').addEventListener('click', openDossier);
  $('mDownloadDossierBtn').addEventListener('click', downloadDossier);
}

function openDossier() {
  const a = mState.assessment;
  const p2 = mState.phase2;
  const inc = mState.incident;
  const f = inc?.aiFindings || {};
  $('mDossierBody').innerHTML = `
    <div class="dossier-sec">
      <h4>1. Merchant &amp; Policy Reference (PIBPL • IRDAI Reg. No. 700)</h4>
      <div><strong>Shop:</strong> ${esc(a?.businessName || 'Sharma Kirana')} • <strong>Assessment ID:</strong> ${esc(a?.assessmentId || 'N/A')}</div>
      <div><strong>Phase 2 Trust Score:</strong> ${p2 ? `${p2.decisionEngine.paytmTrustScore}/100 (${p2.decisionEngine.decisionStatus}) • Cover ${fmtInr(p2.quote.totalIllustrativeCoverInr)}` : 'Not run yet'}</div>
    </div>
    <div class="dossier-sec">
      <h4>2. Live Before-vs-After AI Comparison (${esc(inc?.reviewId || '')})</h4>
      <div><strong>Incident Type:</strong> ${esc(inc?.incidentType || '')} • <strong>Continuity:</strong> ${esc(f.visualContinuityAssessment || 'REVIEW')}</div>
      <div style="margin-top:4px;">${esc(f.summary || '')}</div>
    </div>
    ${f.firExtraction ? `<div class="dossier-sec">
      <h4>3. Police FIR Extraction (Live OCR)</h4>
      <div><strong>FIR No:</strong> ${esc(f.firExtraction.firNumber || 'N/A')} • <strong>Station:</strong> ${esc(f.firExtraction.policeStation || 'N/A')}</div>
      <div><strong>Reported Loss:</strong> ${esc(f.firExtraction.reportedLossSummary || 'N/A')}</div>
    </div>` : ''}
    <div class="dossier-sec">
      <h4>4. Regulatory Boundary</h4>
      <div>AI-prepared evidence dossier via Paytm Insurance Broking Pvt. Ltd. (PIBPL Reg. No. 700). Licensed general insurer retains 100% authority over underwriting, liability, quantum &amp; claim settlement.</div>
    </div>
  `;
  $('mDossierDialog').showModal();
}

function downloadDossier() {
  const payload = {
    dossierGeneratedAt: new Date().toISOString(),
    broker: 'Paytm Insurance Broking Pvt. Ltd. (PIBPL, IRDAI Reg. No. 700)',
    phase1LiveAssessment: mState.assessment,
    phase2SandboxQuote: mState.phase2,
    phase3ParametricMonsoon: mState.parametric,
    liveIncidentReview: mState.incident
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `vyaparkavach-claim-dossier-${mState.assessment?.assessmentId || 'demo'}.json`;
  a.click();
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
