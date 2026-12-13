/**
 * app.js
 * ------
 * Interactive bilingual (English / Hindi) Rabi Crop Doctor controller.
 * Powered exclusively by Google Gemini Vision AI for leaf & crop disease diagnosis,
 * with native Android camera/gallery/flashlight bridges, multi-model Gemini comparison lab,
 * plot-level Disease Incidence / Wheeler PDI survey persistence, and India Rabi surveillance guide.
 */
(function () {
  "use strict";

  const STORAGE_KEY = "rabi_crop_doctor_survey_v1";
  const SNAPSHOTS_STORAGE_KEY = "rabi_crop_doctor_pdi_snapshots_v1";
  const MAX_PDI_SNAPSHOTS = 30;
  let currentLang = "en";
  let selectedCrop = "all";
  let activeSampleId = null;
  let currentScan = null;
  let lastCapturedDataUrl = null;
  let surveyItems = [];
  let pdiSnapshots = [];
  let pdiChartMode = "scans";
  let historyItems = [];
  let toastTimer = null;
  let scanLaserTimer = null;
  const statAnimFrames = new WeakMap();
  let torchState = { enabled: false, available: true };
  let webTorchStream = null;
  let localWeather = null;
  let weatherLoading = false;
  let weatherError = "";
  let autoWeatherTried = false;
  let aiConfig = window.RabiAIVision
    ? window.RabiAIVision.loadConfig()
    : {
        enabled: true,
        apiKey: "",
        rememberKey: true,
        selectedModels: ["gemini-3.8-flash"],
        customModels: [],
        discoveredModels: [],
      };
  aiConfig.enabled = true;

  const UI_TEXT = {
    en: {
      heroCam: "Check My Crop",
      how1: "Take photo",
      how2: "AI checks",
      how3: "Get cure",
      aiAdvanced: "Advanced: choose AI models",
      listen: "Listen to advice",
      listenStop: "Stop",
      verdictHealthy: "Your crop looks healthy",
      verdictMild: "Small disease found",
      verdictSevere: "Serious disease — act now",
      verdictUnknown: "Leaf not clear — take photo again",
      verdictWait: "Checking your leaf…",
      verdictLevel: "Disease level",
      appTitle: "Rabi Crop Doctor",
      appSub: "Your crop health helper",
      langBtn: "हिन्दी",
      heroKicker: "Namaste, Farmer!",
      heroHeading: "Is your crop sick?",
      heroCaption:
        "Take a photo of one leaf. Get the medicine advice in seconds.",
      step1: "Which crop is it?",
      step2: "Take a clear photo of the leaf",
      btnCam: "Camera",
      btnGal: "Gallery",
      torchTitle: "Torch light",
      torchSubOff: "Turn on if it is dark",
      torchSubOn: "Flashlight active — tap to turn off",
      torchSubUnavailable: "Flashlight unavailable on this device",
      torchOn: "ON",
      torchOff: "OFF",
      torchNa: "N/A",
      samplesLbl: "Try with an example photo",
      aiTitle: "AI Setup (one time)",
      aiEnable:
        "The app uses Google Gemini AI to check leaves. Add your free AI key once — it stays only on this phone.",
      aiSummary: "Add or change AI key",
      aiKeyLbl: "Your Gemini AI key (saved only on this phone)",
      aiRemember: "Remember key on this device",
      aiVerifyBtn: "Check key",
      aiModelsLbl: "Select 1 or more AI models (multi-model consensus)",
      btnClearKey: "Clear",
      aiGetKey: "Get free key ↗",
      btnAddModel: "+ Add",
      customModelPlaceholder: "Custom model ID (e.g. gemini-4-carbon)",
      keyNeededTitle: "One-time setup needed",
      keyNeededDesc:
        "To check your leaf, please add your free Gemini AI key first. You only do this once.",
      btnFocusKey: "Add AI key now",
      capOrig: "Your leaf photo",
      aiAgree: "How sure is the AI?",
      advisoryTitle: "What to do now",
      addSurvey: "Save to my field",
      viewLab: "AI details",
      recheckAi: "Check this photo again",
      surveyTitle: "My Field Health Report",
      surveyDesc:
        "Check 5–20 leaves from different places in your field. The app tells you how much of the field is sick.",
      stTotal: "Leaves checked",
      stInc: "Sick leaves",
      stPdi: "Disease level",
      btnDemo: "See example",
      btnSnapshot: "Save today",
      btnCsv: "Export CSV",
      btnJson: "Export JSON",
      btnShare: "Share",
      btnPrint: "Print PDF",
      btnClear: "Clear",
      pdiChartTitle: "Historical PDI Progression",
      chartScans: "Scan Trend",
      chartSnapshots: "Plot Snapshots",
      legPdi: "Wheeler PDI (%)",
      legInc: "Incidence (%)",
      legEtl: "ETL 25%",
      emptySurveyTitle: "Start checking your field",
      emptySurveyDesc:
        "Check a leaf, then tap \"Save to my field\". Or tap \"See example\" above.",
      aiLabTitle: "Gemini Multi-Model Comparison",
      aiLabSub:
        "Live per-model diagnosis, latency, confidence, and visual reasoning from your selected Gemini models.",
      labEmptyTitle: "No AI check yet",
      labEmptyDesc:
        "Take a leaf photo on the Check tab to see the AI details here.",
      btnLabScan: "Check a leaf",
      labActiveModels: "Selected Gemini Models",
      labActiveSub:
        "Select multiple Gemini models on the Scan tab to run parallel multi-model consensus diagnosis on every photo.",
      btnLabConfig: "Configure API Key & Models",
      historyTitle: "My Past Checks",
      historyDesc:
        "Your last 10 leaf checks are saved on this phone. Tap any one to see it again.",
      btnClearHistory: "Clear History",
      historyEmptyTitle: "No checks saved yet",
      historyEmptyDesc:
        "Every leaf you check is saved here automatically, so you can see it again later — even without internet.",
      btnHistoryScan: "Check a leaf",
      guideHot: "Crop Disease Guide for India",
      thGuideState: "State",
      thGuideDisease: "Crop & Disease",
      thGuidePeak: "Peak",
      thGuideWeather: "Weather",
      thGuideInc: "Incidence",
      thGuidePdi: "PDI",
      nav_scan: "Check",
      nav_history: "History",
      nav_survey: "My Field",
      nav_lab: "AI Lab",
      nav_guide: "Guide",
      crop_all: "Auto Detect",
      crop_wheat: "Wheat",
      crop_mustard: "Mustard",
      crop_chickpea: "Chickpea",
      crop_potato: "Potato",
    },
    hi: {
      heroCam: "मेरी फसल जांचें",
      how1: "फोटो लें",
      how2: "AI जांचे",
      how3: "इलाज पाएं",
      aiAdvanced: "उन्नत: AI मॉडल चुनें",
      listen: "सलाह सुनें",
      listenStop: "रोकें",
      verdictHealthy: "आपकी फसल स्वस्थ दिख रही है",
      verdictMild: "हल्का रोग मिला है",
      verdictSevere: "गंभीर रोग — तुरंत उपाय करें",
      verdictUnknown: "पत्ती साफ नहीं — फिर से फोटो लें",
      verdictWait: "आपकी पत्ती जांची जा रही है…",
      verdictLevel: "रोग का स्तर",
      appTitle: "फसल मित्र (रबी डॉक्टर)",
      appSub: "आपकी फसल का सेहत साथी",
      langBtn: "English",
      heroKicker: "नमस्ते, किसान भाई!",
      heroHeading: "क्या आपकी फसल बीमार है?",
      heroCaption:
        "एक पत्ती की फोटो लें। कुछ ही सेकंड में दवा और उपाय जानें।",
      step1: "कौन सी फसल है?",
      step2: "पत्ती की साफ फोटो लें",
      btnCam: "कैमरा",
      btnGal: "गैलरी",
      torchTitle: "टॉर्च लाइट",
      torchSubOff: "अंधेरा हो तो चालू करें",
      torchSubOn: "फ्लैशलाइट चालू है — बंद करने के लिए टैप करें",
      torchSubUnavailable: "इस डिवाइस पर फ्लैशलाइट उपलब्ध नहीं है",
      torchOn: "चालू",
      torchOff: "बंद",
      torchNa: "उपलब्ध नहीं",
      samplesLbl: "उदाहरण फोटो से आज़माएं",
      aiTitle: "AI सेटअप (सिर्फ एक बार)",
      aiEnable:
        "यह ऐप पत्ती जांचने के लिए गूगल जेमिनी AI का उपयोग करता है। अपनी मुफ्त AI कुंजी एक बार डालें — यह सिर्फ इसी फोन में रहती है।",
      aiSummary: "AI कुंजी डालें या बदलें",
      aiKeyLbl: "आपकी जेमिनी AI कुंजी (सिर्फ इस फोन में सुरक्षित)",
      aiRemember: "इस डिवाइस पर कुंजी याद रखें",
      aiVerifyBtn: "कुंजी जांचें",
      aiModelsLbl: "1 या अधिक AI मॉडल चुनें (मल्टी-मॉडल सहमति)",
      btnClearKey: "साफ़ करें",
      aiGetKey: "मुफ्त कुंजी पाएं ↗",
      btnAddModel: "+ जोड़ें",
      customModelPlaceholder: "कस्टम मॉडल ID (जैसे gemini-4-carbon)",
      keyNeededTitle: "एक बार सेटअप ज़रूरी है",
      keyNeededDesc:
        "पत्ती जांचने के लिए पहले अपनी मुफ्त जेमिनी AI कुंजी डालें। यह सिर्फ एक बार करना है।",
      btnFocusKey: "अभी AI कुंजी डालें",
      capOrig: "आपकी पत्ती की फोटो",
      aiAgree: "AI कितना पक्का है?",
      advisoryTitle: "अब क्या करें",
      addSurvey: "मेरे खेत में सहेजें",
      viewLab: "AI जानकारी",
      recheckAi: "यह फोटो फिर से जांचें",
      surveyTitle: "मेरे खेत की सेहत रिपोर्ट",
      surveyDesc:
        "खेत की अलग-अलग जगहों से 5–20 पत्तियां जांचें। ऐप बताएगा कि खेत का कितना हिस्सा बीमार है।",
      stTotal: "जांची पत्तियां",
      stInc: "बीमार पत्तियां",
      stPdi: "रोग का स्तर",
      btnDemo: "उदाहरण देखें",
      btnSnapshot: "आज का सहेजें",
      btnCsv: "CSV निर्यात",
      btnJson: "JSON निर्यात",
      btnShare: "साझा करें",
      btnPrint: "PDF प्रिंट",
      btnClear: "साफ़ करें",
      pdiChartTitle: "ऐतिहासिक PDI प्रगति चार्ट",
      chartScans: "जांच प्रगति",
      chartSnapshots: "खेत स्नैपशॉट",
      legPdi: "व्हीलर PDI (%)",
      legInc: "प्रकोप (%)",
      legEtl: "ETL 25%",
      emptySurveyTitle: "अपने खेत की जांच शुरू करें",
      emptySurveyDesc:
        "पत्ती जांचें, फिर \"मेरे खेत में सहेजें\" दबाएं। या ऊपर \"उदाहरण देखें\" दबाएं।",
      aiLabTitle: "जेमिनी मल्टी-मॉडल तुलना",
      aiLabSub:
        "वर्तमान पत्ती की फोटो पर आपके द्वारा चुने गए सभी जेमिनी मॉडल के लाइव परिणाम, गति व तर्क।",
      labEmptyTitle: "अभी कोई AI जांच नहीं",
      labEmptyDesc:
        "AI जानकारी देखने के लिए जांच टैब पर पत्ती की फोटो लें।",
      btnLabScan: "पत्ती जांचें",
      labActiveModels: "चुने गए जेमिनी मॉडल",
      labActiveSub:
        "हर फोटो पर समानांतर मल्टी-मॉडल सहमति जांच के लिए जांच टैब पर एक से अधिक जेमिनी मॉडल चुनें।",
      btnLabConfig: "API कुंजी व मॉडल सेटिंग्स",
      historyTitle: "मेरी पुरानी जांचें",
      historyDesc:
        "आपकी पिछली 10 पत्ती जांचें इसी फोन में सहेजी हैं। दोबारा देखने के लिए किसी पर भी दबाएं।",
      btnClearHistory: "इतिहास साफ़ करें",
      historyEmptyTitle: "अभी कोई जांच सहेजी नहीं",
      historyEmptyDesc:
        "आप जो भी पत्ती जांचेंगे, वह यहाँ अपने-आप सहेजी जाएगी — बिना इंटरनेट के भी देख सकेंगे।",
      btnHistoryScan: "पत्ती जांचें",
      guideHot: "भारत में फसल रोग गाइड",
      thGuideState: "राज्य",
      thGuideDisease: "फसल व रोग",
      thGuidePeak: "चरम माह",
      thGuideWeather: "मौसम",
      thGuideInc: "प्रकोप",
      thGuidePdi: "PDI",
      nav_scan: "जांच",
      nav_history: "पुरानी जांच",
      nav_survey: "मेरा खेत",
      nav_lab: "AI लैब",
      nav_guide: "गाइड",
      crop_all: "स्वतः पहचान",
      crop_wheat: "गेहूँ",
      crop_mustard: "सरसों",
      crop_chickpea: "चना",
      crop_potato: "आलू",
    },
  };

  function getBundle() {
    return window.RABI_BUNDLE;
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function findClassInfo(clsId) {
    const classes = getBundle().knowledge.classes;
    return classes.find((c) => c.id === clsId) || null;
  }

  function hapticTap() {
    if (window.AndroidBridge && window.AndroidBridge.hapticTap) {
      try {
        window.AndroidBridge.hapticTap();
      } catch {}
    }
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function spawnRipple(e) {
    if (prefersReducedMotion()) return;
    const target =
      e.target && e.target.closest
        ? e.target.closest(".btn, .crop-chip, .filter-pill, .nav-btn, .sample-pill, .history-item, .pdi-mode-btn")
        : null;
    if (!target || target.disabled || target.classList.contains("unavailable")) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const wave = document.createElement("span");
    wave.className = "ripple-wave";
    wave.style.width = `${size}px`;
    wave.style.height = `${size}px`;
    wave.style.left = `${e.clientX - rect.left - size / 2}px`;
    wave.style.top = `${e.clientY - rect.top - size / 2}px`;
    target.appendChild(wave);
    setTimeout(() => wave.remove(), 580);
  }

  function setScanLaserActive(active, autoStopMs) {
    const split = document.getElementById("preview-split");
    if (!split) return;
    if (scanLaserTimer) {
      clearTimeout(scanLaserTimer);
      scanLaserTimer = null;
    }
    split.classList.toggle("is-scanning", Boolean(active));
    if (active && autoStopMs && autoStopMs > 0) {
      scanLaserTimer = setTimeout(() => {
        if (!currentScan || !currentScan.aiPending) {
          split.classList.remove("is-scanning");
        }
        scanLaserTimer = null;
      }, autoStopMs);
    }
  }

  function animateStatNumber(el, targetValue, suffix, decimals) {
    if (!el) return;
    const numericTarget = Number(targetValue);
    const fmt = (v) =>
      (decimals > 0 ? v.toFixed(decimals) : String(Math.round(v))) + (suffix || "");
    if (!Number.isFinite(numericTarget) || prefersReducedMotion()) {
      el.textContent = fmt(Number.isFinite(numericTarget) ? numericTarget : 0);
      return;
    }
    const prevId = statAnimFrames.get(el);
    if (prevId) cancelAnimationFrame(prevId);
    const startVal = parseFloat(String(el.textContent || "0").replace(/[^0-9.-]/g, "")) || 0;
    const delta = numericTarget - startVal;
    if (Math.abs(delta) < 0.05) {
      el.textContent = fmt(numericTarget);
      return;
    }
    const duration = 460;
    const startTime = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt(startVal + delta * eased);
      if (t < 1) {
        statAnimFrames.set(el, requestAnimationFrame(step));
      } else {
        el.textContent = fmt(numericTarget);
        statAnimFrames.delete(el);
      }
    };
    statAnimFrames.set(el, requestAnimationFrame(step));
  }

  function updateConfidenceRing(confPct, stateClass) {
    const ring = document.getElementById("conf-ring-progress");
    const valEl = document.getElementById("conf-ring-value");
    const clamped = Math.max(0, Math.min(100, Number(confPct) || 0));
    const circumference = 163.36;
    if (ring) {
      ring.setAttribute("class", `ring-progress ${stateClass || "ring-safe"}`);
      ring.style.strokeDashoffset = String(circumference * (1 - clamped / 100));
    }
    if (valEl) {
      animateStatNumber(valEl, Math.round(clamped), "%", 0);
    }
  }

  function moveNavSlider(index) {
    const pill = document.getElementById("nav-slider-pill");
    if (!pill) return;
    const safeIdx = Math.max(0, Math.min(4, Number(index) || 0));
    pill.style.transform = `translateX(${safeIdx * 100}%)`;
  }

  function dismissSplash() {
    const splash = document.getElementById("app-splash");
    if (splash && !splash.classList.contains("fade-out")) {
      splash.classList.add("fade-out");
    }
  }

  function showToast(msg) {
    const toastEl = document.getElementById("app-toast");
    if (toastEl) {
      toastEl.textContent = msg;
      toastEl.classList.add("show");
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toastEl.classList.remove("show");
      }, 2400);
      return;
    }
    if (window.AndroidBridge && window.AndroidBridge.showToast) {
      window.AndroidBridge.showToast(msg);
    } else {
      console.log("[Toast]", msg);
    }
  }

  function isAiReady() {
    return Boolean(
      window.RabiAIVision &&
        String(aiConfig.apiKey || "").trim().length > 0 &&
        Array.isArray(aiConfig.selectedModels) &&
        aiConfig.selectedModels.length > 0
    );
  }

  function getAllSelectableModels() {
    if (!window.RabiAIVision) return [];
    const byId = new Map();
    window.RabiAIVision.DEFAULT_MODELS.forEach((m) => byId.set(m.id, { ...m }));
    (aiConfig.discoveredModels || []).forEach((m) => {
      if (!byId.has(m.id)) {
        byId.set(m.id, { id: m.id, label: m.label || m.id, tier: "live" });
      }
    });
    (aiConfig.customModels || []).forEach((id) => {
      const clean = window.RabiAIVision.normalizeModelId(id);
      if (clean && !byId.has(clean)) {
        byId.set(clean, { id: clean, label: `${clean} (Custom)`, tier: "custom" });
      }
    });
    (aiConfig.selectedModels || []).forEach((id) => {
      const clean = window.RabiAIVision.normalizeModelId(id);
      if (clean && !byId.has(clean)) {
        byId.set(clean, { id: clean, label: clean, tier: "custom" });
      }
    });
    return Array.from(byId.values());
  }

  function persistAiConfig() {
    aiConfig.enabled = true;
    if (window.RabiAIVision) {
      window.RabiAIVision.saveConfig(aiConfig);
    }
    updateAiStatusUI();
    renderActiveModelsSummary();
  }

  function updateAiStatusUI() {
    const pill = document.getElementById("ai-status-pill");
    const recheckBtn = document.getElementById("btn-recheck-ai");
    const keyNeededCard = document.getElementById("card-key-needed");
    const hasKey = String(aiConfig.apiKey || "").trim().length > 0;
    const count = (aiConfig.selectedModels || []).length;

    if (pill) {
      if (hasKey) {
        pill.className = "pill-tag pill-safe";
        pill.textContent =
          currentLang === "hi"
            ? `जेमिनी सक्रिय · ${count} मॉडल`
            : `Gemini Ready · ${count} Model${count === 1 ? "" : "s"}`;
      } else {
        pill.className = "pill-tag pill-watch";
        pill.textContent =
          currentLang === "hi" ? "API कुंजी आवश्यक" : "API Key Required";
      }
    }

    if (keyNeededCard && hasKey) {
      keyNeededCard.classList.add("hidden");
    }

    if (recheckBtn) {
      if (currentScan && isAiReady() && !currentScan.aiPending) {
        recheckBtn.classList.remove("hidden");
      } else {
        recheckBtn.classList.add("hidden");
      }
    }
  }

  function focusAiKeyInput() {
    const scanNav = document.querySelector('.nav-btn[data-tab="tab-scan"]');
    if (scanNav && !scanNav.classList.contains("active")) {
      scanNav.click();
    }
    const detailsEl = document.getElementById("ai-settings-details");
    if (detailsEl) detailsEl.open = true;
    const cardEl = document.getElementById("ai-settings-card");
    if (cardEl && cardEl.scrollIntoView) {
      cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const inpKey = document.getElementById("input-ai-key");
    if (inpKey) {
      setTimeout(() => inpKey.focus(), 220);
    }
  }

  function renderAiModelsGrid() {
    const container = document.getElementById("ai-models-list");
    if (!container) return;
    const models = getAllSelectableModels();
    const selectedSet = new Set(aiConfig.selectedModels || []);
    container.innerHTML = "";

    models.forEach((m) => {
      const isChecked = selectedSet.has(m.id);
      const label = document.createElement("label");
      label.className = "ai-model-chip" + (isChecked ? " checked" : "");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = isChecked;
      checkbox.value = m.id;
      checkbox.addEventListener("change", () => {
        const next = new Set(aiConfig.selectedModels || []);
        if (checkbox.checked) {
          next.add(m.id);
        } else if (next.size > 1) {
          next.delete(m.id);
        } else {
          checkbox.checked = true;
          showToast(
            currentLang === "hi"
              ? "कम से कम 1 जेमिनी मॉडल चुना होना चाहिए।"
              : "Select at least 1 Gemini model."
          );
          return;
        }
        aiConfig.selectedModels = Array.from(next);
        label.classList.toggle("checked", checkbox.checked);
        persistAiConfig();
      });

      const meta = document.createElement("span");
      meta.innerHTML = `<strong>${escapeHtml(m.label)}</strong><code>${escapeHtml(m.id)}</code>`;
      label.appendChild(checkbox);
      label.appendChild(meta);
      container.appendChild(label);
    });
    renderActiveModelsSummary();
  }

  function renderActiveModelsSummary() {
    const container = document.getElementById("active-models-summary");
    if (!container) return;
    const selected = aiConfig.selectedModels || [];
    container.innerHTML = "";
    selected.forEach((id) => {
      const pill = document.createElement("span");
      pill.className = "active-model-pill";
      pill.textContent = id;
      container.appendChild(pill);
    });
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function applyLanguage() {
    const t = UI_TEXT[currentLang];
    setText("app-title", t.appTitle);
    setText("app-subtitle", t.appSub);
    setText("lbl-btn-lang", t.langBtn);
    setText("lbl-hero-kicker", t.heroKicker);
    setText("lbl-hero-heading", t.heroHeading);
    setText("lbl-hero-caption", t.heroCaption);
    setText("lbl-hero-cam", t.heroCam);
    setText("lbl-ai-advanced", t.aiAdvanced);
    setText("lbl-btn-listen", t.listen);
    document.documentElement.lang = currentLang === "hi" ? "hi" : "en";
    setText("lbl-step1", t.step1);
    setText("lbl-step2", t.step2);
    setText("lbl-btn-camera", t.btnCam);
    setText("lbl-btn-gallery", t.btnGal);
    setText("lbl-samples", t.samplesLbl);
    setText("lbl-ai-title", t.aiTitle);
    setText("lbl-ai-enable", t.aiEnable);
    setText("lbl-ai-summary", t.aiSummary);
    setText("lbl-ai-key", t.aiKeyLbl);
    setText("lbl-ai-remember", t.aiRemember);
    setText("lbl-btn-ai-verify", t.aiVerifyBtn);
    setText("lbl-ai-models", t.aiModelsLbl);
    setText("lbl-btn-clear-key", t.btnClearKey);
    setText("lbl-ai-get-key", t.aiGetKey);
    setText("lbl-btn-add-model", t.btnAddModel);
    const customInput = document.getElementById("input-custom-model");
    if (customInput) customInput.placeholder = t.customModelPlaceholder;
    setText("lbl-keyneeded-title", t.keyNeededTitle);
    setText("lbl-keyneeded-desc", t.keyNeededDesc);
    setText("lbl-btn-focus-key", t.btnFocusKey);
    setText("cap-orig", t.capOrig);
    setText("lbl-model-agree", t.aiAgree);
    setText("lbl-advisory", t.advisoryTitle);
    setText("lbl-btn-add-survey", t.addSurvey);
    setText("lbl-btn-goto-lab", t.viewLab);
    setText("lbl-btn-recheck-ai", t.recheckAi);
    setText("lbl-survey-title", t.surveyTitle);
    setText("lbl-survey-desc", t.surveyDesc);
    setText("lbl-st-total", t.stTotal);
    setText("lbl-st-inc", t.stInc);
    setText("lbl-st-pdi", t.stPdi);
    setText("lbl-btn-demo", t.btnDemo);
    setText("lbl-btn-snapshot", t.btnSnapshot);
    setText("lbl-btn-csv", t.btnCsv);
    setText("lbl-btn-json", t.btnJson);
    setText("lbl-btn-share", t.btnShare);
    setText("lbl-btn-print", t.btnPrint);
    setText("lbl-btn-clear", t.btnClear);
    setText("lbl-pdi-chart-title", t.pdiChartTitle);
    setText("lbl-chart-scans", t.chartScans);
    setText("lbl-chart-snapshots", t.chartSnapshots);
    setText("lbl-leg-pdi", t.legPdi);
    setText("lbl-leg-inc", t.legInc);
    setText("lbl-leg-etl", t.legEtl);
    setText("lbl-empty-survey-title", t.emptySurveyTitle);
    setText("lbl-empty-survey-desc", t.emptySurveyDesc);
    setText("lbl-ai-lab-title", t.aiLabTitle);
    setText("lbl-ai-lab-sub", t.aiLabSub);
    setText("lbl-lab-empty-title", t.labEmptyTitle);
    setText("lbl-lab-empty-desc", t.labEmptyDesc);
    setText("lbl-btn-lab-scan", t.btnLabScan);
    setText("lbl-lab-active-models", t.labActiveModels);
    setText("lbl-lab-active-sub", t.labActiveSub);
    setText("lbl-btn-lab-config", t.btnLabConfig);
    setText("lbl-history-title", t.historyTitle);
    setText("lbl-history-desc", t.historyDesc);
    setText("lbl-btn-clear-history", t.btnClearHistory);
    setText("lbl-history-empty-title", t.historyEmptyTitle);
    setText("lbl-history-empty-desc", t.historyEmptyDesc);
    setText("lbl-btn-history-scan", t.btnHistoryScan);
    setText("lbl-guide-hotspots", t.guideHot);
    setText("th-guide-state", t.thGuideState);
    setText("th-guide-disease", t.thGuideDisease);
    setText("th-guide-peak", t.thGuidePeak);
    setText("th-guide-weather", t.thGuideWeather);
    setText("th-guide-inc", t.thGuideInc);
    setText("th-guide-pdi", t.thGuidePdi);

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (t[k]) el.textContent = t[k];
    });

    updateTorchUI();
    updateAiStatusUI();
    renderSampleStrip();
    if (currentScan) {
      renderScanResult(currentScan);
    } else {
      renderLiveLab(null);
    }
    renderHistory();
    renderSurvey();
    renderGuide();
  }

  function renderSampleStrip() {
    const strip = document.getElementById("sample-strip");
    if (!strip) return;
    strip.innerHTML = "";
    const samples = getBundle().samples;
    samples.forEach((smp) => {
      if (selectedCrop !== "all" && smp.crop !== selectedCrop) return;
      const clsInfo = findClassInfo(smp.id) || getBundle().knowledge.classes[0];
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "sample-pill" + (activeSampleId === smp.id ? " active-sample" : "");
      const label = currentLang === "hi" ? clsInfo.name_hi : clsInfo.name_en;
      pill.innerHTML = `<img src="${smp.data_url}" alt="${escapeHtml(label)}" /><div class="sample-pill-lbl">${escapeHtml(label)}</div>`;
      pill.addEventListener("click", () => {
        hapticTap();
        activeSampleId = smp.id;
        renderSampleStrip();
        analyzeImageUrl(smp.data_url, { sampleId: smp.id });
      });
      strip.appendChild(pill);
    });
  }

  async function runAiInspectionForScan(scan) {
    if (!scan) return;
    if (!isAiReady()) {
      const keyCard = document.getElementById("card-key-needed");
      if (keyCard) keyCard.classList.remove("hidden");
      renderScanResult(scan);
      focusAiKeyInput();
      return;
    }
    const keyCard = document.getElementById("card-key-needed");
    if (keyCard) keyCard.classList.add("hidden");

    scan.aiPending = true;
    scan.aiError = null;
    renderScanResult(scan);

    try {
      const knownClasses = getBundle().knowledge.classes.map((c) => c.id);
      const outcome = await window.RabiAIVision.analyzeLeafMultiModel({
        apiKey: aiConfig.apiKey,
        models: aiConfig.selectedModels,
        dataUrl: scan.dataUrl,
        cropHint: selectedCrop,
        knownClasses,
      });
      if (currentScan !== scan) return;
      scan.aiPending = false;
      scan.ai = outcome;
      scan.fromHistory = false;
      if (!outcome.consensus) {
        const errs = outcome.results
          .filter((r) => !r.ok)
          .map((r) => `${r.modelId}: ${r.error}`)
          .join(" | ");
        scan.aiError =
          errs ||
          (currentLang === "hi"
            ? "जेमिनी AI जांच असफल रही। कृपया API कुंजी या इंटरनेट कनेक्शन जांचें।"
            : "Gemini AI analysis failed. Please check your API key or internet connection.");
      } else {
        scan.timestamp = new Date().toISOString();
        saveScanToHistory(scan);
      }
      renderScanResult(scan);
    } catch (err) {
      if (currentScan !== scan) return;
      scan.aiPending = false;
      scan.aiError = err && err.message ? err.message : String(err);
      renderScanResult(scan);
    }
  }

  function analyzeImageUrl(dataUrl, options) {
    const opts = options || {};
    lastCapturedDataUrl = dataUrl;
    if (!opts.sampleId) {
      activeSampleId = null;
      renderSampleStrip();
    }

    const scan = {
      dataUrl,
      cropFilterAtScan: selectedCrop,
      timestamp: new Date().toISOString(),
      ai: null,
      aiPending: false,
      aiError: null,
    };
    currentScan = scan;

    const resultCard = document.getElementById("card-result");
    const keyNeededCard = document.getElementById("card-key-needed");
    if (resultCard) resultCard.classList.remove("hidden");

    if (!isAiReady()) {
      if (keyNeededCard) keyNeededCard.classList.remove("hidden");
      renderScanResult(scan);
      if (keyNeededCard && keyNeededCard.scrollIntoView) {
        keyNeededCard.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      showToast(
        currentLang === "hi"
          ? "पत्ती की जांच के लिए अपनी जेमिनी API कुंजी दर्ज करें।"
          : "Enter your Gemini API key to analyze this photo."
      );
      return;
    }

    if (keyNeededCard) keyNeededCard.classList.add("hidden");
    scan.aiPending = true;
    renderScanResult(scan);
    setScanLaserActive(true, 0);

    if (resultCard && resultCard.scrollIntoView) {
      resultCard.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    runAiInspectionForScan(scan);
  }

  function renderHelpline() {
    const box = document.getElementById("box-helpline");
    if (!box) return;
    const helpline = getBundle().knowledge.helpline;
    const telNum = String(helpline.kisan_call_centre || "1800-180-1551").replace(/[^0-9+]/g, "");
    box.innerHTML =
      `<div><strong>Kisan Call Centre: <a class="helpline-call-link" href="tel:${telNum}">${escapeHtml(helpline.kisan_call_centre)}</a></strong></div>` +
      `<div style="margin-top:3px;">${escapeHtml(currentLang === "hi" ? helpline.note_hi : helpline.note_en)}</div>`;
  }

  let lastSpeakText = "";

  function canSpeak() {
    return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
  }

  function stopSpeaking() {
    if (canSpeak()) window.speechSynthesis.cancel();
    const btn = document.getElementById("btn-listen");
    if (btn) btn.classList.remove("speaking");
    setText("lbl-btn-listen", UI_TEXT[currentLang].listen);
  }

  function toggleSpeakAdvice() {
    if (!canSpeak() || !lastSpeakText) return;
    const btn = document.getElementById("btn-listen");
    if (window.speechSynthesis.speaking) {
      stopSpeaking();
      return;
    }
    const u = new SpeechSynthesisUtterance(lastSpeakText);
    u.lang = currentLang === "hi" ? "hi-IN" : "en-IN";
    u.rate = 0.92;
    const voices = window.speechSynthesis.getVoices() || [];
    const match = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(u.lang.slice(0, 2)));
    if (match) u.voice = match;
    u.onend = stopSpeaking;
    u.onerror = stopSpeaking;
    if (btn) btn.classList.add("speaking");
    setText("lbl-btn-listen", UI_TEXT[currentLang].listenStop);
    window.speechSynthesis.speak(u);
  }

  // Big, picture-first health verdict for farmers: state = wait | healthy | mild | severe | unknown | hidden
  function renderHealthVerdict(state, grade, speakParts) {
    const t = UI_TEXT[currentLang];
    const box = document.getElementById("health-verdict");
    const listenBtn = document.getElementById("btn-listen");
    if (!box) return;
    stopSpeaking();
    if (state === "hidden") {
      box.classList.add("hidden");
      if (listenBtn) listenBtn.classList.add("hidden");
      lastSpeakText = "";
      return;
    }
    const map = {
      wait: { emoji: "🔍", title: t.verdictWait },
      healthy: { emoji: "✅", title: t.verdictHealthy },
      mild: { emoji: "⚠️", title: t.verdictMild },
      severe: { emoji: "🚨", title: t.verdictSevere },
      unknown: { emoji: "📷", title: t.verdictUnknown },
    };
    const v = map[state] || map.unknown;
    box.className = "health-verdict verdict-" + state;
    // restart pop animation
    void box.offsetWidth;
    box.classList.add("verdict-pop");
    setText("verdict-emoji", v.emoji);
    setText("verdict-title", v.title);
    const level = state === "healthy" ? 0 : Math.max(0, Math.min(5, Math.round(Number(grade) || 0)));
    const meter = document.getElementById("verdict-meter");
    if (meter) {
      meter.classList.toggle("hidden", state === "wait" || state === "unknown");
      meter.setAttribute("aria-label", `${t.verdictLevel}: ${level} / 5`);
      Array.from(meter.children).forEach((dot, i) => {
        dot.classList.toggle("on", i < level);
        dot.style.setProperty("--i", String(i));
      });
    }
    setText(
      "verdict-sub",
      state === "wait" || state === "unknown" ? "" : `${t.verdictLevel}: ${level} / 5`
    );
    lastSpeakText = [v.title].concat(speakParts || []).filter(Boolean).join(". ");
    if (listenBtn) listenBtn.classList.toggle("hidden", !canSpeak() || state === "wait" || !lastSpeakText);
  }

  function renderScanResult(scan) {
    const t = UI_TEXT[currentLang];
    const previewImg = document.getElementById("img-input-preview");
    if (previewImg) previewImg.src = scan.dataUrl;

    const loadingBar = document.getElementById("ai-loading-bar");
    if (loadingBar) {
      loadingBar.classList.toggle("hidden", !scan.aiPending);
      const loadingText =
        currentLang === "hi"
          ? `चुने गए ${aiConfig.selectedModels.length} जेमिनी AI मॉडल से फोटो की जांच हो रही है...`
          : `Analyzing leaf across ${aiConfig.selectedModels.length} selected Gemini AI model(s)...`;
      const lblLoading = document.getElementById("lbl-ai-loading-text");
      if (lblLoading) {
        lblLoading.textContent = loadingText;
      } else {
        loadingBar.textContent = loadingText;
      }
    }

    if (scan.aiPending) {
      setScanLaserActive(true, 0);
    } else {
      setScanLaserActive(false, 0);
    }

    const aiConsensus = scan.ai && scan.ai.consensus ? scan.ai.consensus : null;
    const banner = document.getElementById("diag-banner");
    const sourceBadge = document.getElementById("badge-diag-source");
    const historyTimeBadge = document.getElementById("badge-diag-history-time");
    const reasoningEl = document.getElementById("diag-ai-reasoning");
    const errorEl = document.getElementById("ai-error-box");
    const meterBox = document.getElementById("confidence-meter-box");
    const advisoryBox = document.getElementById("advisory-section-box");
    const weatherBox = document.getElementById("weather-risk-box");
    const addSurveyBtn = document.getElementById("btn-add-survey");

    if (historyTimeBadge) {
      if (scan.fromHistory && scan.timestamp) {
        historyTimeBadge.classList.remove("hidden");
        historyTimeBadge.textContent =
          (currentLang === "hi" ? "इतिहास · " : "Saved · ") + formatHistoryTime(scan.timestamp);
      } else {
        historyTimeBadge.classList.add("hidden");
      }
    }

    renderHelpline();

    // State 1: Gemini analysis currently in progress
    if (scan.aiPending) {
      if (banner) {
        banner.classList.remove("hidden");
        banner.className = "diag-banner watch";
      }
      if (sourceBadge) {
        sourceBadge.className = "pill-tag pill-watch";
        sourceBadge.textContent =
          currentLang === "hi" ? "जेमिनी AI विश्लेषण जारी..." : "Gemini AI Analyzing...";
      }
      setText(
        "diag-name",
        currentLang === "hi" ? "पत्ती की जांच हो रही है..." : "Inspecting Leaf with Gemini AI..."
      );
      setText(
        "diag-pathogen",
        currentLang === "hi"
          ? `${aiConfig.selectedModels.join(", ")}`
          : `Running: ${aiConfig.selectedModels.join(", ")}`
      );
      setText("badge-conf", (currentLang === "hi" ? "सटीकता: " : "Confidence: ") + "…");
      setText("badge-sev", (currentLang === "hi" ? "संक्रमण: " : "Lesion Area: ") + "…");
      setText("badge-grade", (currentLang === "hi" ? "ग्रेड: " : "Scale: ") + "…");
      setText(
        "diag-symptoms",
        currentLang === "hi"
          ? "कृपया कुछ सेकंड प्रतीक्षा करें, जेमिनी विज़न पत्ती के लक्षणों और रोग की पहचान कर रहा है।"
          : "Please wait a moment while Gemini Vision evaluates leaf symptoms, severity, and IPM care."
      );
      updateConfidenceRing(0, "ring-watch");
      renderHealthVerdict("wait", 0);
      if (reasoningEl) reasoningEl.classList.add("hidden");
      if (errorEl) errorEl.classList.add("hidden");
      if (meterBox) meterBox.classList.add("hidden");
      if (advisoryBox) advisoryBox.classList.add("hidden");
      if (weatherBox) weatherBox.classList.add("hidden");
      if (addSurveyBtn) addSurveyBtn.disabled = true;

      updateAiStatusUI();
      renderLiveLab(scan);
      return;
    }

    // State 2: Gemini succeeded with consensus
    if (aiConsensus) {
      if (banner) banner.classList.remove("hidden");
      if (meterBox) meterBox.classList.remove("hidden");
      if (advisoryBox) advisoryBox.classList.remove("hidden");
      if (errorEl) errorEl.classList.add("hidden");

      if (sourceBadge) {
        sourceBadge.className = "pill-tag pill-safe";
        sourceBadge.textContent =
          currentLang === "hi"
            ? `जेमिनी AI सहमति (${aiConsensus.agreementCount}/${aiConsensus.totalModelsSucceeded} मॉडल)`
            : `Gemini AI Consensus (${aiConsensus.agreementCount}/${aiConsensus.totalModelsSucceeded} Model${aiConsensus.totalModelsSucceeded === 1 ? "" : "s"})`;
      }

      let isHealthy = false;
      let sevPct = 0;
      let grade = 0;
      let confPct = aiConsensus.confidencePct;
      let titleText = "";
      let pathogenText = "";
      let symptomsText = "";
      let actions = [];

      if (!aiConsensus.isPlantLeaf) {
        isHealthy = false;
        sevPct = 0;
        grade = 0;
        const aiDiag = currentLang === "hi" ? aiConsensus.diagnosisHi : aiConsensus.diagnosisEn;
        const fallbackLabel =
          currentLang === "hi" ? "पत्ती या फसल स्पष्ट नहीं मिली" : "Not Clearly a Crop Leaf";
        titleText =
          aiDiag &&
          aiDiag.toLowerCase() !== "non_leaf" &&
          aiDiag.toLowerCase() !== "unknown_condition"
            ? `${fallbackLabel} — ${aiDiag}`
            : fallbackLabel;
        pathogenText =
          aiConsensus.imageQualityNote ||
          (currentLang === "hi" ? "जेमिनी AI छवि पहचान" : "Gemini AI image identification");
        symptomsText = currentLang === "hi" ? aiConsensus.symptomsHi : aiConsensus.symptomsEn;
        actions = currentLang === "hi" ? aiConsensus.actionHi : aiConsensus.actionEn;
        if (addSurveyBtn) addSurveyBtn.disabled = true;
      } else {
        isHealthy = Boolean(aiConsensus.isHealthy);
        sevPct = aiConsensus.estimatedSeverityPct;
        grade = aiConsensus.severityGrade;
        const kbMatch = findClassInfo(aiConsensus.canonicalClassId);
        titleText =
          currentLang === "hi"
            ? aiConsensus.diagnosisHi || (kbMatch ? kbMatch.name_hi : aiConsensus.canonicalClassId)
            : aiConsensus.diagnosisEn || (kbMatch ? kbMatch.name_en : aiConsensus.canonicalClassId);
        pathogenText = aiConsensus.pathogen || (kbMatch ? kbMatch.pathogen : "");
        symptomsText =
          (currentLang === "hi" ? aiConsensus.symptomsHi : aiConsensus.symptomsEn) ||
          (kbMatch ? (currentLang === "hi" ? kbMatch.symptoms_hi : kbMatch.symptoms_en) : "");
        actions =
          (currentLang === "hi" ? aiConsensus.actionHi : aiConsensus.actionEn) ||
          (kbMatch ? (currentLang === "hi" ? kbMatch.action_hi : kbMatch.action_en) : []);
        if (addSurveyBtn) addSurveyBtn.disabled = false;
      }

      if (reasoningEl) {
        if (aiConsensus.reasoningEn) {
          reasoningEl.classList.remove("hidden");
          reasoningEl.textContent = `Gemini Vision (${aiConsensus.modelId}): ${aiConsensus.reasoningEn}`;
        } else {
          reasoningEl.classList.add("hidden");
        }
      }

      if (banner) {
        banner.className = "diag-banner";
        let ringStateClass = "ring-safe";
        if (!aiConsensus.isPlantLeaf) {
          banner.classList.add("watch");
          ringStateClass = "ring-watch";
        } else if (!isHealthy) {
          const severe = grade >= 2;
          banner.classList.add(severe ? "diseased" : "watch");
          ringStateClass = severe ? "ring-diseased" : "ring-watch";
        }
        updateConfidenceRing(confPct, ringStateClass);
      }

      setText("diag-name", titleText);
      setText("diag-pathogen", pathogenText);
      setText("badge-conf", (currentLang === "hi" ? "सटीकता: " : "Confidence: ") + `${confPct}%`);
      setText("badge-sev", (currentLang === "hi" ? "संक्रमण: " : "Lesion Area: ") + `${sevPct}%`);
      setText("badge-grade", (currentLang === "hi" ? "ग्रेड: " : "Scale: ") + `${grade} / 5`);
      setText("diag-symptoms", symptomsText);

      let verdictState = "healthy";
      if (!aiConsensus.isPlantLeaf) verdictState = "unknown";
      else if (!isHealthy) verdictState = grade >= 2 ? "severe" : "mild";
      renderHealthVerdict(verdictState, grade, [titleText, symptomsText, t.advisoryTitle].concat(actions || []));

      setText("lbl-model-agree", t.aiAgree);
      setText("lbl-conf-pct", `${confPct}%`);
      const fill = document.getElementById("bar-conf-fill");
      if (fill) {
        fill.style.width = `${Math.min(100, confPct)}%`;
        fill.className = "bar-fill" + (isHealthy ? "" : " warn");
      }

      const advList = document.getElementById("advisory-list");
      if (advList) {
        advList.innerHTML = "";
        (actions || []).forEach((step, idx) => {
          const li = document.createElement("li");
          li.style.setProperty("--stagger", String(idx));
          li.textContent = step;
          advList.appendChild(li);
        });
      }

      renderWeatherRiskAlert(scan);
      updateAiStatusUI();
      renderLiveLab(scan);
      return;
    }

    // State 3: Gemini error or awaiting API key
    renderHealthVerdict("hidden", 0);
    if (meterBox) meterBox.classList.add("hidden");
    if (advisoryBox) advisoryBox.classList.add("hidden");
    if (weatherBox) weatherBox.classList.add("hidden");
    if (addSurveyBtn) addSurveyBtn.disabled = true;
    if (reasoningEl) reasoningEl.classList.add("hidden");

    if (scan.aiError) {
      if (banner) {
        banner.classList.remove("hidden");
        banner.className = "diag-banner diseased";
      }
      if (sourceBadge) {
        sourceBadge.className = "pill-tag pill-critical";
        sourceBadge.textContent = currentLang === "hi" ? "जेमिनी AI त्रुटि" : "Gemini AI Error";
      }
      setText(
        "diag-name",
        currentLang === "hi" ? "विश्लेषण पूरा नहीं हो सका" : "Could Not Complete Analysis"
      );
      setText(
        "diag-pathogen",
        currentLang === "hi"
          ? "कृपया अपनी API कुंजी, मॉडल चयन और इंटरनेट जांचें"
          : "Verify your Gemini API key, selected model, and connection"
      );
      setText("badge-conf", (currentLang === "hi" ? "सटीकता: " : "Confidence: ") + "—");
      setText("badge-sev", (currentLang === "hi" ? "संक्रमण: " : "Lesion Area: ") + "—");
      setText("badge-grade", (currentLang === "hi" ? "ग्रेड: " : "Scale: ") + "—");
      setText("diag-symptoms", "");
      updateConfidenceRing(0, "ring-diseased");

      if (errorEl) {
        errorEl.classList.remove("hidden");
        errorEl.textContent =
          (currentLang === "hi" ? "⚠️ जेमिनी AI त्रुटि: " : "⚠️ Gemini AI error: ") +
          scan.aiError;
      }
    } else {
      // Waiting for API key (callout card #card-key-needed is visible above)
      if (banner) banner.classList.add("hidden");
      if (errorEl) errorEl.classList.add("hidden");
    }

    updateAiStatusUI();
    renderLiveLab(scan);
  }

  function renderLiveLab(scan) {
    renderActiveModelsSummary();
    const emptyEl = document.getElementById("ai-lab-empty");
    const aiBars = document.getElementById("ai-model-bars");
    if (!aiBars) return;

    const winnerId =
      scan && scan.ai && scan.ai.consensus ? scan.ai.consensus.canonicalClassId : null;
    const hi = currentLang === "hi";

    if (scan && scan.ai && Array.isArray(scan.ai.results) && scan.ai.results.length > 0) {
      if (emptyEl) emptyEl.classList.add("hidden");
      aiBars.innerHTML = "";
      scan.ai.results.forEach((r) => {
        const card = document.createElement("div");
        const isWinner = r.ok && winnerId && r.canonicalClassId === winnerId;
        card.className =
          "ai-model-card" +
          (!r.ok ? " ai-model-card-error" : isWinner ? " ai-model-card-winner" : "");
        if (!r.ok) {
          card.innerHTML = `
            <div class="ai-model-head">
              <div class="ai-model-id-group">
                <code>${escapeHtml(r.modelId)}</code>
              </div>
              <span class="pill-tag pill-critical">${hi ? "त्रुटि" : "Error"}</span>
            </div>
            <div class="muted" style="margin-bottom:0;">${escapeHtml(r.error || "Request failed")}</div>
          `;
        } else {
          const title = hi ? r.diagnosisHi : r.diagnosisEn;
          const sevLabel = r.isHealthy ? "0%" : `${r.estimatedSeverityPct}% (G${r.severityGrade})`;
          const matchBadge = isWinner
            ? `<span class="pill-tag pill-safe">${hi ? "सहमति मेल" : "Consensus"}</span>`
            : `<span class="pill-tag pill-watch">${hi ? "वैकल्पिक" : "Alternate"}</span>`;
          const reasonHtml = r.reasoningEn
            ? `<div class="ai-model-reason">${escapeHtml(r.reasoningEn)}</div>`
            : "";
          card.innerHTML = `
            <div class="ai-model-head">
              <div class="ai-model-id-group">
                <code>${escapeHtml(r.modelId)}</code>
                <span class="ai-model-latency">${r.latencyMs} ms</span>
              </div>
              ${matchBadge}
            </div>
            <div class="ai-model-diag-row">
              <strong>${escapeHtml(title)}</strong>
              <span><strong>${r.confidencePct}%</strong></span>
            </div>
            <div class="bar-track">
              <div class="bar-fill ai-model" style="width:${Math.min(100, r.confidencePct)}%"></div>
            </div>
            <div class="ai-model-chips">
              <span class="history-chip">${hi ? "फसल" : "Crop"}: <strong>${escapeHtml(r.detectedCrop)}</strong></span>
              <span class="history-chip">${hi ? "वर्ग" : "Class"}: <code>${escapeHtml(r.canonicalClassId)}</code></span>
              <span class="history-chip">${hi ? "तीव्रता" : "Severity"}: <strong>${escapeHtml(sevLabel)}</strong></span>
            </div>
            ${reasonHtml}
          `;
        }
        aiBars.appendChild(card);
      });
    } else {
      if (emptyEl) emptyEl.classList.remove("hidden");
      aiBars.innerHTML = "";
    }
  }

  function formatHistoryTime(isoString) {
    const dt = new Date(isoString || Date.now());
    if (Number.isNaN(dt.getTime())) return "";
    try {
      return dt.toLocaleString(currentLang === "hi" ? "hi-IN" : "en-IN", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
    } catch {
      return dt.toLocaleString();
    }
  }

  async function loadHistoryFromStore() {
    if (!window.RabiHistoryStore) {
      historyItems = [];
      renderHistory();
      return;
    }
    try {
      historyItems = await window.RabiHistoryStore.getAllDiagnoses();
    } catch {
      historyItems = [];
    }
    renderHistory();
  }

  async function saveScanToHistory(scan) {
    if (!window.RabiHistoryStore || !scan || !scan.ai || !scan.ai.consensus) return;
    try {
      const res = await window.RabiHistoryStore.saveDiagnosis({
        id: scan.historyId || undefined,
        timestamp: scan.timestamp || new Date().toISOString(),
        cropFilterAtScan: scan.cropFilterAtScan || selectedCrop || "all",
        dataUrl: scan.dataUrl || "",
        ai: scan.ai,
      });
      if (res && res.saved) {
        scan.historyId = res.saved.id;
      }
      if (res && Array.isArray(res.items)) {
        historyItems = res.items;
      }
      renderHistory();
    } catch {
      // Ignore storage errors gracefully without disrupting diagnosis display
    }
  }

  function openHistoryItem(item) {
    if (!item) return;
    hapticTap();
    currentScan = {
      historyId: item.id,
      dataUrl: item.dataUrl || "",
      cropFilterAtScan: item.cropFilterAtScan || "all",
      timestamp: item.timestamp,
      ai: item.ai,
      aiPending: false,
      aiError: null,
      fromHistory: true,
    };
    lastCapturedDataUrl = item.dataUrl || null;
    activeSampleId = null;
    renderSampleStrip();

    const keyNeededCard = document.getElementById("card-key-needed");
    if (keyNeededCard) keyNeededCard.classList.add("hidden");
    const resultCard = document.getElementById("card-result");
    if (resultCard) resultCard.classList.remove("hidden");

    renderScanResult(currentScan);
    renderHistory();

    const scanNav = document.querySelector('.nav-btn[data-tab="tab-scan"]');
    if (scanNav) scanNav.click();

    if (resultCard && resultCard.scrollIntoView) {
      setTimeout(() => {
        resultCard.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
    showToast(
      currentLang === "hi"
        ? "इतिहास से सहेजी गई जांच खोली गई"
        : "Loaded saved diagnosis from History"
    );
  }

  function renderHistory() {
    const maxItems = window.RabiHistoryStore ? window.RabiHistoryStore.MAX_ITEMS : 10;
    const count = historyItems.length;

    const countPill = document.getElementById("history-count-pill");
    if (countPill) {
      countPill.textContent =
        currentLang === "hi"
          ? `${count} / ${maxItems} सहेजे गए`
          : `${count} / ${maxItems} Saved`;
    }

    const navBadge = document.getElementById("nav-history-badge");
    if (navBadge) {
      navBadge.textContent = String(count);
      navBadge.classList.toggle("hidden", count === 0);
    }

    const clearBtn = document.getElementById("btn-clear-history");
    if (clearBtn) {
      clearBtn.classList.toggle("hidden", count === 0);
    }

    const emptyState = document.getElementById("history-empty-state");
    const listEl = document.getElementById("history-list");
    if (emptyState) emptyState.classList.toggle("hidden", count > 0);
    if (!listEl) return;

    listEl.innerHTML = "";
    historyItems.forEach((item, idx) => {
      const cons = item.ai && item.ai.consensus ? item.ai.consensus : null;
      const kbMatch = cons ? findClassInfo(cons.canonicalClassId) : null;
      const isLeaf = cons ? Boolean(cons.isPlantLeaf) : false;
      const isHealthy = cons ? Boolean(cons.isHealthy) : false;
      const grade = cons ? Number(cons.severityGrade) || 0 : 0;
      const sevPct = cons ? Number(cons.estimatedSeverityPct) || 0 : 0;
      const confPct = cons ? Number(cons.confidencePct) || 0 : 0;

      let title =
        currentLang === "hi" ? "सहेजी गई पत्ती जांच" : "Saved Leaf Diagnosis";
      if (cons) {
        if (!isLeaf) {
          title =
            currentLang === "hi"
              ? cons.diagnosisHi || "पत्ती स्पष्ट नहीं"
              : cons.diagnosisEn || "Not Clearly a Crop Leaf";
        } else {
          title =
            currentLang === "hi"
              ? cons.diagnosisHi || (kbMatch ? kbMatch.name_hi : cons.canonicalClassId)
              : cons.diagnosisEn || (kbMatch ? kbMatch.name_en : cons.canonicalClassId);
        }
      }

      let statusPillCls = "pill-safe";
      let statusLabel = currentLang === "hi" ? "स्वस्थ" : "Healthy";
      if (!isLeaf) {
        statusPillCls = "pill-watch";
        statusLabel = currentLang === "hi" ? "गैर-पत्ती" : "Non-Leaf";
      } else if (!isHealthy) {
        statusPillCls = grade >= 2 ? "pill-critical" : "pill-watch";
        statusLabel =
          currentLang === "hi"
            ? `${sevPct}% संक्रमण`
            : `${sevPct}% Lesion`;
      }

      const card = document.createElement("div");
      const isActive = Boolean(currentScan && currentScan.historyId === item.id);
      const sevBorderCls = !isLeaf
        ? " is-watch"
        : isHealthy
        ? ""
        : grade >= 2
        ? " is-critical"
        : " is-watch";
      card.className = "history-item" + sevBorderCls + (isActive ? " active-history" : "");
      card.style.setProperty("--stagger", String(idx));
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute(
        "aria-label",
        `${title}, ${formatHistoryTime(item.timestamp)}`
      );

      const thumbSrc = item.dataUrl || "";
      const timeLabel = formatHistoryTime(item.timestamp);
      const viewLabel = currentLang === "hi" ? "रिपोर्ट देखें →" : "View Report →";
      const cropLabel =
        cons && cons.detectedCrop && cons.detectedCrop !== "unknown"
          ? cons.detectedCrop
          : "";

      card.innerHTML = `
        <img class="history-thumb" src="${thumbSrc}" alt="${escapeHtml(title)}" />
        <div class="history-body">
          <div class="history-top-row">
            <div class="history-title">${escapeHtml(title)}</div>
            <button type="button" class="btn-row-del" aria-label="Delete saved diagnosis">×</button>
          </div>
          <div class="history-meta">${escapeHtml(timeLabel)}${cropLabel ? " · " + escapeHtml(cropLabel) : ""}</div>
          <div class="history-chips">
            <span class="pill-tag ${statusPillCls}">${escapeHtml(statusLabel)}</span>
            <span class="history-chip">${confPct}%</span>
            <span class="history-open-hint">${escapeHtml(viewLabel)}</span>
          </div>
        </div>
      `;

      card.addEventListener("click", () => openHistoryItem(item));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openHistoryItem(item);
        }
      });

      const delBtn = card.querySelector(".btn-row-del");
      if (delBtn) {
        delBtn.addEventListener("click", async (e) => {
          e.stopPropagation();
          hapticTap();
          if (window.RabiHistoryStore) {
            historyItems = await window.RabiHistoryStore.deleteDiagnosis(item.id);
          } else {
            historyItems = historyItems.filter((h) => h.id !== item.id);
          }
          renderHistory();
          showToast(
            currentLang === "hi" ? "इतिहास से हटाया गया" : "Removed from History"
          );
        });
      }

      listEl.appendChild(card);
    });
  }

  function loadSurveyFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      surveyItems = raw ? JSON.parse(raw) : [];
    } catch {
      surveyItems = [];
    }
  }

  function saveSurveyToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(surveyItems));
    } catch {}
  }

  function loadSnapshotsFromStorage() {
    try {
      const raw = localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      pdiSnapshots = Array.isArray(parsed) ? parsed : [];
    } catch {
      pdiSnapshots = [];
    }
  }

  function saveSnapshotsToStorage() {
    try {
      if (pdiSnapshots.length > MAX_PDI_SNAPSHOTS) {
        pdiSnapshots = pdiSnapshots.slice(pdiSnapshots.length - MAX_PDI_SNAPSHOTS);
      }
      localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(pdiSnapshots));
    } catch {}
  }

  function buildScanProgressionPoints() {
    const indexed = surveyItems.map((it, idx) => ({ it, idx }));
    indexed.sort((a, b) => {
      const ta = Date.parse(a.it.timestamp || "") || 0;
      const tb = Date.parse(b.it.timestamp || "") || 0;
      return ta === tb ? a.idx - b.idx : ta - tb;
    });

    let infected = 0;
    let ratingSum = 0;
    return indexed.map(({ it }, i) => {
      const k = i + 1;
      if (!it.isHealthy) infected++;
      const grade = Number(it.grade) || 0;
      ratingSum += grade;
      const pdi = (ratingSum / (k * 5)) * 100;
      const incidence = (infected / k) * 100;
      const info = findClassInfo(it.classId);
      const name =
        currentLang === "hi"
          ? it.nameHi || (info ? info.name_hi : it.classId)
          : it.nameEn || (info ? info.name_en : it.classId);
      return {
        index: k,
        timestamp: it.timestamp || new Date().toISOString(),
        pdi,
        incidence,
        grade,
        label: `#${k} · ${name}`,
      };
    });
  }

  function buildSnapshotPoints() {
    const indexed = pdiSnapshots.map((snap, idx) => ({ snap, idx }));
    indexed.sort((a, b) => {
      const ta = Date.parse(a.snap.timestamp || "") || 0;
      const tb = Date.parse(b.snap.timestamp || "") || 0;
      return ta === tb ? a.idx - b.idx : ta - tb;
    });

    return indexed.map(({ snap }, i) => {
      const k = i + 1;
      const label =
        snap.label ||
        (currentLang === "hi" ? `खेत स्नैपशॉट #${k}` : `Plot Snapshot #${k}`);
      return {
        index: k,
        timestamp: snap.timestamp || new Date().toISOString(),
        pdi: Number(snap.pdi) || 0,
        incidence: Number(snap.incidence) || 0,
        leavesCount: Number(snap.leavesCount) || 0,
        label,
      };
    });
  }

  function renderPdiProgressionChart() {
    const chartBox = document.getElementById("survey-pdi-chart-box");
    const container = document.getElementById("pdi-d3-chart");
    const emptyHint = document.getElementById("pdi-chart-empty-hint");
    const detailEl = document.getElementById("pdi-point-detail");
    const trendEl = document.getElementById("pdi-trend-pill");
    const btnScans = document.getElementById("btn-chart-mode-scans");
    const btnSnapshots = document.getElementById("btn-chart-mode-snapshots");
    if (!chartBox || !container) return;

    const hasAnyData = surveyItems.length > 0 || pdiSnapshots.length > 0;
    chartBox.classList.toggle("hidden", !hasAnyData);
    if (!hasAnyData) return;

    if (pdiChartMode === "scans" && surveyItems.length === 0 && pdiSnapshots.length > 0) {
      pdiChartMode = "snapshots";
    }

    if (btnScans) {
      const active = pdiChartMode === "scans";
      btnScans.classList.toggle("active", active);
      btnScans.setAttribute("aria-selected", active ? "true" : "false");
    }
    if (btnSnapshots) {
      const active = pdiChartMode === "snapshots";
      btnSnapshots.classList.toggle("active", active);
      btnSnapshots.setAttribute("aria-selected", active ? "true" : "false");
    }

    const points =
      pdiChartMode === "snapshots" ? buildSnapshotPoints() : buildScanProgressionPoints();

    if (points.length === 0) {
      container.innerHTML = "";
      if (detailEl) {
        detailEl.innerHTML = "";
        detailEl.classList.add("hidden");
      }
      if (emptyHint) {
        emptyHint.classList.remove("hidden");
        emptyHint.textContent =
          pdiChartMode === "snapshots"
            ? currentLang === "hi"
              ? 'आज के खेत का PDI सहेजने और समय के साथ फसल स्वास्थ्य देखने के लिए ऊपर "स्नैपशॉट सहेजें" पर टैप करें।'
              : 'Tap "Save Snapshot" above to record your plot PDI and track crop health across weeks.'
            : currentLang === "hi"
            ? "संचयी PDI लाइन चार्ट देखने के लिए सर्वेक्षण में पत्ती की जांच जोड़ें।"
            : "Add leaf scans to the survey to plot your cumulative PDI curve.";
      }
      if (trendEl) {
        trendEl.className = "pill-tag pill-safe";
        trendEl.textContent =
          pdiChartMode === "snapshots"
            ? currentLang === "hi"
              ? "कोई स्नैपशॉट नहीं"
              : "No Snapshots Yet"
            : currentLang === "hi"
            ? "वर्तमान PDI 0%"
            : "Current PDI 0%";
      }
      return;
    }

    if (emptyHint) emptyHint.classList.add("hidden");
    if (detailEl) detailEl.classList.remove("hidden");

    if (window.RabiPdiChart && typeof window.RabiPdiChart.renderPdiChart === "function") {
      window.RabiPdiChart.renderPdiChart({
        container,
        detailEl,
        trendEl,
        points,
        lang: currentLang,
        reducedMotion: prefersReducedMotion(),
      });
    }
  }

  function saveCurrentPlotSnapshot() {
    if (surveyItems.length === 0) {
      showToast(
        currentLang === "hi"
          ? "स्नैपशॉट सहेजने से पहले कम से कम 1 पत्ती की जांच जोड़ें।"
          : "Add at least 1 leaf scan before saving a plot snapshot."
      );
      return;
    }
    const stats = computeSurveyStats();
    pdiSnapshots.push({
      id: `snap_${Date.now()}`,
      timestamp: new Date().toISOString(),
      leavesCount: stats.total,
      incidence: Number(stats.incidence),
      pdi: Number(stats.pdi),
    });
    saveSnapshotsToStorage();
    pdiChartMode = "snapshots";
    renderPdiProgressionChart();
    showToast(
      currentLang === "hi"
        ? `खेत स्नैपशॉट सहेजा गया (PDI ${stats.pdi}%)`
        : `Plot snapshot saved (PDI ${stats.pdi}%)`
    );
  }

  function computeSurveyStats() {
    const n = surveyItems.length;
    if (n === 0) {
      return {
        total: 0,
        infected: 0,
        incidence: 0,
        pdi: 0,
        statusClass: "",
        statusText: currentLang === "hi" ? "अभी कोई पत्ती दर्ज नहीं है।" : "No scans recorded yet.",
      };
    }
    let infected = 0;
    let ratingSum = 0;
    surveyItems.forEach((it) => {
      if (!it.isHealthy) infected++;
      // Older backups may lack a grade; count those as 0 instead of turning PDI into NaN.
      ratingSum += Number(it.grade) || 0;
    });
    const incidence = (infected / n) * 100;
    const pdi = (ratingSum / (n * 5)) * 100;

    let statusClass = "";
    let statusText = "";
    if (incidence === 0) {
      statusText =
        currentLang === "hi"
          ? "खेत स्वस्थ है — नियमित निगरानी रखें।"
          : "Healthy Plot — Continue routine weekly scouting.";
    } else if (incidence < 10 && pdi < 8) {
      // Same bands as python/disease_incidence.py and the R package: a few badly
      // damaged leaves (high PDI) should not be reported as "low watch".
      statusClass = "watch";
      statusText =
        currentLang === "hi"
          ? "कम प्रकोप (<10%) — मेड़ों की निगरानी करें।"
          : "Low Watch (<10% Incidence) — Monitor field edges.";
    } else if (incidence < 25) {
      statusClass = "watch";
      statusText =
        currentLang === "hi"
          ? "मध्यम खतरा (10–25%) — KVK विशेषज्ञ से परामर्श लें।"
          : "Moderate Risk (10–25% Incidence) — Verify with nearest KVK.";
    } else {
      statusClass = "diseased";
      statusText =
        currentLang === "hi"
          ? "उच्च प्रकोप (>25% ETL) — तुरंत नियंत्रण आवश्यक!"
          : "Critical Alert (>25% Exceeds ETL) — Urgent intervention recommended!";
    }
    return {
      total: n,
      infected,
      incidence: incidence.toFixed(1),
      pdi: pdi.toFixed(1),
      statusClass,
      statusText,
    };
  }

  function renderSurvey() {
    const stats = computeSurveyStats();
    animateStatNumber(document.getElementById("stat-total"), stats.total, "", 0);
    animateStatNumber(
      document.getElementById("stat-incidence"),
      Number(stats.incidence),
      "%",
      stats.total > 0 ? 1 : 0
    );
    animateStatNumber(
      document.getElementById("stat-pdi"),
      Number(stats.pdi),
      "%",
      stats.total > 0 ? 1 : 0
    );

    const riskBox = document.getElementById("survey-risk-banner");
    if (riskBox) riskBox.className = "diag-banner diag-banner-compact " + stats.statusClass;
    setText("survey-risk-text", stats.statusText);

    const emptyState = document.getElementById("survey-empty-state");
    const tableWrap = document.getElementById("survey-table-wrap");
    if (emptyState && tableWrap) {
      const isEmpty = surveyItems.length === 0;
      emptyState.classList.toggle("hidden", !isEmpty);
      tableWrap.classList.toggle("hidden", isEmpty);
    }

    const tbody = document.getElementById("survey-tbody");
    if (!tbody) return;
    tbody.innerHTML = "";
    surveyItems.forEach((item, idx) => {
      const info = findClassInfo(item.classId);
      const name =
        currentLang === "hi"
          ? item.nameHi || (info ? info.name_hi : item.classId)
          : item.nameEn || (info ? info.name_en : item.classId);
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(name)}</strong></td>
        <td>${item.severityPct}%</td>
        <td>${item.grade}/5</td>
        <td><button type="button" class="btn-row-del" data-del="${idx}" aria-label="Remove item">×</button></td>
      `;
      tr.querySelector("button").addEventListener("click", () => {
        hapticTap();
        surveyItems.splice(idx, 1);
        saveSurveyToStorage();
        renderSurvey();
      });
      tbody.appendChild(tr);
    });
    renderPdiProgressionChart();
  }

  function addCurrentScanToSurvey() {
    if (!currentScan) return;
    const aiCons =
      currentScan.ai && currentScan.ai.consensus && currentScan.ai.consensus.isPlantLeaf
        ? currentScan.ai.consensus
        : null;

    if (!aiCons) {
      showToast(
        currentLang === "hi"
          ? "सर्वेक्षण में जोड़ने के लिए पहले जेमिनी AI से पत्ती की जांच पूरी करें।"
          : "Complete a Gemini AI leaf diagnosis before adding to the survey."
      );
      return;
    }

    const isH = Boolean(aiCons.isHealthy);
    const sev = isH ? 0 : aiCons.estimatedSeverityPct;
    const gr = isH ? 0 : Math.max(1, aiCons.severityGrade);
    surveyItems.push({
      classId: aiCons.canonicalClassId,
      nameEn: aiCons.diagnosisEn,
      nameHi: aiCons.diagnosisHi,
      isHealthy: isH,
      severityPct: sev,
      grade: gr,
      confidencePct: aiCons.confidencePct,
      source: "gemini_ai",
      timestamp: currentScan.timestamp,
    });
    saveSurveyToStorage();
    renderSurvey();
    showToast(
      currentLang === "hi" ? "खेत सर्वेक्षण में जोड़ा गया!" : "Added to Field Incidence Survey!"
    );
  }

  function renderGuide() {
    const filterEl = document.getElementById("guide-crop-filter");
    const filter = filterEl ? filterEl.value : "all";
    const tbody = document.getElementById("incidence-tbody");
    if (tbody) {
      tbody.innerHTML = "";
      getBundle().incidence_india.forEach((row) => {
        if (filter !== "all" && row.crop.toLowerCase() !== filter) return;
        const pillCls =
          row.disease_incidence_pct >= 25
            ? "pill-critical"
            : row.disease_incidence_pct >= 15
            ? "pill-watch"
            : "pill-safe";
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><strong>${escapeHtml(row.state)}</strong></td>
          <td>${escapeHtml(row.crop)} — ${escapeHtml(row.disease)}</td>
          <td>${escapeHtml(row.peak_month)}</td>
          <td>${row.mean_temp_c}°C / ${row.mean_rh_pct}% RH</td>
          <td><span class="pill-tag ${pillCls}">${row.disease_incidence_pct}%</span></td>
          <td>${row.mean_pdi_pct}%</td>
        `;
        tbody.appendChild(tr);
      });
    }

    const cardsDiv = document.getElementById("encyclopedia-cards");
    if (!cardsDiv) return;
    cardsDiv.innerHTML = "";
    let cardIdx = 0;
    const hi = currentLang === "hi";
    getBundle().knowledge.classes.forEach((c) => {
      if (filter !== "all" && c.crop !== filter) return;
      if (c.is_healthy) return;
      const card = document.createElement("div");
      card.className = `card guide-disease-card crop-${escapeHtml(c.crop || "wheat")}`;
      card.style.setProperty("--stagger", String(cardIdx++));
      const cropLbl = UI_TEXT[currentLang][`crop_${c.crop}`] || c.crop;
      const title = hi ? `${c.name_hi} (${c.name_en})` : c.name_en;
      const symp = hi ? c.symptoms_hi : c.symptoms_en;
      const trig = hi ? c.weather_trigger_hi : c.weather_trigger_en;
      const acts = hi ? c.action_hi : c.action_en;
      const peakLbl = hi ? "चरम माह" : "Peak";
      const etlLbl = hi ? "सीमा (ETL)" : "ETL";
      const trigLbl = hi ? "अनुकूल मौसम" : "Weather Trigger";
      const sympLbl = hi ? "प्रमुख लक्षण" : "Symptoms";
      card.innerHTML = `
        <div class="guide-card-head">
          <h3 class="section-title">${escapeHtml(title)}</h3>
          <span class="pill-tag pill-info">${escapeHtml(cropLbl)}</span>
        </div>
        ${c.pathogen ? `<div class="guide-pathogen-sub">${escapeHtml(c.pathogen)}</div>` : ""}
        <div class="badge-row">
          <span class="badge">${escapeHtml(peakLbl)}: ${escapeHtml(c.peak_months)}</span>
          <span class="badge">${escapeHtml(etlLbl)}: ${c.etl_pct}%</span>
        </div>
        <div class="guide-meta-grid">
          <div class="guide-meta-box"><span class="guide-meta-label">${escapeHtml(trigLbl)}</span>${escapeHtml(trig)}</div>
          <div class="guide-meta-box"><span class="guide-meta-label">${escapeHtml(sympLbl)}</span>${escapeHtml(symp)}</div>
        </div>
        <ul class="advisory-list">${acts.map((a) => `<li>${escapeHtml(a)}</li>`).join("")}</ul>
      `;
      cardsDiv.appendChild(card);
    });
  }

  function handleFileInput(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      analyzeImageUrl(e.target.result);
    };
    reader.readAsDataURL(file);
  }

  function buildCsvContent() {
    const stats = computeSurveyStats();
    let csv = "index,class_id,disease_name,healthy,severity_pct,grade_0_5,confidence_pct,source,timestamp\n";
    surveyItems.forEach((it, idx) => {
      const info = findClassInfo(it.classId);
      const name = String(it.nameEn || (info ? info.name_en : it.classId)).replace(/"/g, '""');
      csv += `${idx + 1},${it.classId},"${name}",${it.isHealthy},${it.severityPct},${it.grade},${it.confidencePct},${it.source || "gemini_ai"},${it.timestamp}\n`;
    });
    csv += `\nSUMMARY,Total=${stats.total},Incidence=${stats.incidence}%,PDI=${stats.pdi}%,,,,,\n`;
    return csv;
  }

  function buildJsonContent() {
    const stats = computeSurveyStats();
    const scans = surveyItems.map((it, idx) => {
      const info = findClassInfo(it.classId);
      return {
        index: idx + 1,
        classId: it.classId || "",
        nameEn: it.nameEn || (info ? info.name_en : it.classId || ""),
        nameHi: it.nameHi || (info ? info.name_hi : it.classId || ""),
        isHealthy: Boolean(it.isHealthy),
        severityPct: Number(it.severityPct) || 0,
        grade: Number(it.grade) || 0,
        confidencePct: Number(it.confidencePct) || 0,
        source: it.source || "gemini_ai",
        timestamp: it.timestamp || null,
      };
    });
    const snapshots = pdiSnapshots.map((snap, idx) => ({
      index: idx + 1,
      id: snap.id || `snap_${idx + 1}`,
      timestamp: snap.timestamp || null,
      leavesCount: Number(snap.leavesCount) || 0,
      incidencePct: Number(snap.incidence) || 0,
      pdiPct: Number(snap.pdi) || 0,
    }));
    const payload = {
      schemaVersion: "1.0",
      app: "Rabi Crop Doctor",
      exportedAt: new Date().toISOString(),
      language: currentLang,
      summary: {
        leavesInspected: stats.total,
        infectedLeaves: stats.infected,
        diseaseIncidencePct: Number(stats.incidence) || 0,
        wheelerPdiPct: Number(stats.pdi) || 0,
        assessment: stats.statusText,
      },
      scans,
      pdiSnapshots: snapshots,
    };
    return JSON.stringify(payload, null, 2);
  }

  function buildSurveyPrintReport() {
    const reportEl = document.getElementById("survey-print-report");
    if (!reportEl) return false;

    const hi = currentLang === "hi";
    const stats = computeSurveyStats();
    const generatedAt = formatHistoryTime(new Date().toISOString());
    const chartMode =
      pdiChartMode === "snapshots" && pdiSnapshots.length > 0
        ? "snapshots"
        : surveyItems.length > 0
        ? "scans"
        : "snapshots";
    const chartPoints =
      chartMode === "snapshots" ? buildSnapshotPoints() : buildScanProgressionPoints();

    const chartModeSubtitle =
      chartMode === "snapshots"
        ? hi
          ? "खेत स्नैपशॉट श्रृंखला (दिनांक-वार प्रगति)"
          : "Plot Snapshots Series (Multi-Date Progression)"
        : hi
        ? "जांच प्रगति श्रृंखला (संचयी PDI वक्र)"
        : "Scan Trend Series (Cumulative PDI Curve)";

    const incidenceRowsHtml =
      surveyItems.length > 0
        ? surveyItems
            .map((item, idx) => {
              const info = findClassInfo(item.classId);
              const name = hi
                ? item.nameHi || (info ? info.name_hi : item.classId)
                : item.nameEn || (info ? info.name_en : item.classId);
              const statusCls = item.isHealthy
                ? "pr-status-safe"
                : item.grade >= 3
                ? "pr-status-crit"
                : "pr-status-watch";
              const statusLbl = item.isHealthy
                ? hi
                  ? "स्वस्थ"
                  : "Healthy"
                : hi
                ? "संक्रमित"
                : "Diseased";
              const confVal =
                item.confidencePct != null && Number.isFinite(Number(item.confidencePct))
                  ? `${Number(item.confidencePct).toFixed(1)}%`
                  : "—";
              const ts = item.timestamp ? formatHistoryTime(item.timestamp) : "—";
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td><strong>${escapeHtml(name)}</strong></td>
                  <td><span class="pr-status-pill ${statusCls}">${escapeHtml(statusLbl)}</span></td>
                  <td>${Number(item.severityPct) || 0}%</td>
                  <td>${Number(item.grade) || 0} / 5</td>
                  <td>${escapeHtml(confVal)}</td>
                  <td>${escapeHtml(ts)}</td>
                </tr>
              `;
            })
            .join("")
        : `<tr><td colspan="7">${escapeHtml(
            hi ? "वर्तमान सर्वेक्षण में कोई पत्ती दर्ज नहीं है।" : "No leaf scans recorded in the current survey."
          )}</td></tr>`;

    const snapshotsSectionHtml =
      pdiSnapshots.length > 0
        ? `
        <section class="pr-section">
          <div class="pr-section-head">
            <div>
              <h2 class="pr-section-title">${escapeHtml(
                hi ? "सहेजे गए ऐतिहासिक खेत स्नैपशॉट" : "Saved Historical Plot Snapshots"
              )}</h2>
              <p class="pr-section-sub">${escapeHtml(
                hi
                  ? "समय के साथ फसल स्वास्थ्य की तुलना के लिए दर्ज किए गए चेकपॉइंट"
                  : "Recorded plot checkpoints for tracking crop health over time"
              )}</p>
            </div>
          </div>
          <table class="pr-table">
            <thead>
              <tr>
                <th>#</th>
                <th>${escapeHtml(hi ? "दिनांक व समय" : "Date & Time")}</th>
                <th>${escapeHtml(hi ? "जांची गई पत्तियां" : "Leaves Inspected")}</th>
                <th>${escapeHtml(hi ? "रोग प्रकोप (%)" : "Disease Incidence")}</th>
                <th>${escapeHtml(hi ? "व्हीलर PDI (%)" : "Wheeler PDI")}</th>
              </tr>
            </thead>
            <tbody>
              ${buildSnapshotPoints()
                .map(
                  (pt, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td>${escapeHtml(formatHistoryTime(pt.timestamp))}</td>
                    <td>${pt.leavesCount}</td>
                    <td>${pt.incidence.toFixed(1)}%</td>
                    <td><strong>${pt.pdi.toFixed(1)}%</strong></td>
                  </tr>
                `
                )
                .join("")}
            </tbody>
          </table>
        </section>`
        : "";

    const helpline = getBundle().knowledge.helpline;
    const helplineNum = helpline ? helpline.kisan_call_centre : "1800-180-1551";

    reportEl.innerHTML = `
      <header class="pr-header">
        <div>
          <div class="pr-brand-kicker">${escapeHtml(
            hi ? "रबी फसल डॉक्टर · जेमिनी AI एग्रोनॉमी रिपोर्ट" : "Rabi Crop Doctor · Gemini AI Agronomy Report"
          )}</div>
          <h1 class="pr-title">${escapeHtml(
            hi ? "खेत रोग प्रकोप एवं व्हीलर PDI सर्वेक्षण रिपोर्ट" : "Field Disease Incidence & Wheeler PDI Survey Report"
          )}</h1>
          <p class="pr-subtitle">${escapeHtml(
            hi
              ? "फसल स्वास्थ्य निगरानी, ऐतिहासिक PDI प्रगति व पत्ती-वार जांच सारांश"
              : "Crop health surveillance, historical PDI progression, and leaf-by-leaf incidence summary"
          )}</p>
        </div>
        <div class="pr-meta-box">
          <div><strong>${escapeHtml(hi ? "रिपोर्ट तिथि:" : "Generated:")}</strong> ${escapeHtml(generatedAt)}</div>
          <div><strong>${escapeHtml(hi ? "किसान कॉल सेंटर:" : "Kisan Helpline:")}</strong> ${escapeHtml(helplineNum)}</div>
        </div>
      </header>

      <div class="pr-kpi-grid">
        <div class="pr-kpi-tile">
          <div class="pr-kpi-val">${stats.total}</div>
          <div class="pr-kpi-lbl">${escapeHtml(hi ? "जांची गई पत्तियां" : "Leaves Inspected")}</div>
        </div>
        <div class="pr-kpi-tile">
          <div class="pr-kpi-val">${stats.infected}</div>
          <div class="pr-kpi-lbl">${escapeHtml(hi ? "संक्रमित पत्तियां" : "Infected Leaves")}</div>
        </div>
        <div class="pr-kpi-tile kpi-amber">
          <div class="pr-kpi-val">${stats.total > 0 ? stats.incidence : "0"}%</div>
          <div class="pr-kpi-lbl">${escapeHtml(hi ? "रोग प्रकोप (%)" : "Disease Incidence")}</div>
        </div>
        <div class="pr-kpi-tile kpi-emerald">
          <div class="pr-kpi-val">${stats.total > 0 ? stats.pdi : "0"}%</div>
          <div class="pr-kpi-lbl">${escapeHtml(hi ? "व्हीलर PDI (%)" : "Wheeler PDI")}</div>
        </div>
      </div>

      <div class="pr-risk-banner ${escapeHtml(stats.statusClass)}">
        ${escapeHtml(hi ? "खेत जोखिम मूल्यांकन: " : "Field Risk Assessment: ")}${escapeHtml(stats.statusText)}
      </div>

      ${
        chartPoints.length > 0
          ? `
        <section class="pr-section pr-section-chart">
          <div class="pr-section-head">
            <div>
              <h2 class="pr-section-title">${escapeHtml(
                hi ? "ऐतिहासिक PDI प्रगति चार्ट" : "Historical PDI Progression Chart"
              )}</h2>
              <p class="pr-section-sub">${escapeHtml(chartModeSubtitle)}</p>
            </div>
            <span class="pill-tag pill-safe" id="pr-pdi-trend-pill"></span>
          </div>
          <div class="pdi-legend-row" style="margin-bottom: 4px;">
            <span class="pdi-leg-item"><span class="pdi-leg-swatch swatch-pdi"></span><span>${escapeHtml(
              hi ? "व्हीलर PDI (%)" : "Wheeler PDI (%)"
            )}</span></span>
            <span class="pdi-leg-item"><span class="pdi-leg-swatch swatch-inc"></span><span>${escapeHtml(
              hi ? "प्रकोप (%)" : "Incidence (%)"
            )}</span></span>
            <span class="pdi-leg-item"><span class="pdi-leg-swatch swatch-etl"></span><span>ETL 25%</span></span>
          </div>
          <div id="pr-pdi-chart-mount" class="pr-chart-mount"></div>
          <div id="pr-pdi-point-summary" class="pr-chart-summary"></div>
        </section>`
          : ""
      }

      <section class="pr-section">
        <div class="pr-section-head">
          <div>
            <h2 class="pr-section-title">${escapeHtml(
              hi ? "पत्ती-वार रोग प्रकोप सूची" : "Leaf-by-Leaf Field Incidence List"
            )}</h2>
            <p class="pr-section-sub">${escapeHtml(
              hi
                ? `कुल ${surveyItems.length} दर्ज पत्ती जांचें`
                : `Total ${surveyItems.length} recorded leaf inspection${surveyItems.length === 1 ? "" : "s"}`
            )}</p>
          </div>
        </div>
        <table class="pr-table">
          <thead>
            <tr>
              <th>#</th>
              <th>${escapeHtml(hi ? "फसल / रोग पहचान" : "Crop / Diagnosis")}</th>
              <th>${escapeHtml(hi ? "स्थिति" : "Status")}</th>
              <th>${escapeHtml(hi ? "संक्रमण (%)" : "Severity")}</th>
              <th>${escapeHtml(hi ? "ग्रेड (0–5)" : "Grade")}</th>
              <th>${escapeHtml(hi ? "सटीकता" : "Confidence")}</th>
              <th>${escapeHtml(hi ? "दर्ज समय" : "Recorded")}</th>
            </tr>
          </thead>
          <tbody>
            ${incidenceRowsHtml}
          </tbody>
        </table>
      </section>

      ${snapshotsSectionHtml}

      <footer class="pr-footer">
        <div>
          <strong>${escapeHtml(hi ? "व्हीलर PDI सूत्र:" : "Wheeler PDI Formula:")}</strong>
          ${escapeHtml(
            "PDI (%) = [Sum of ratings (0–5) / (Total leaves × 5)] × 100 · ETL Alert Threshold = 25%."
          )}
        </div>
        <div>
          ${escapeHtml(hi ? "रबी फसल डॉक्टर द्वारा जनित" : "Generated by Rabi Crop Doctor")}
        </div>
      </footer>
    `;

    if (chartPoints.length > 0 && window.RabiPdiChart && window.RabiPdiChart.renderPdiChart) {
      const mount = reportEl.querySelector("#pr-pdi-chart-mount");
      const detail = reportEl.querySelector("#pr-pdi-point-summary");
      const trend = reportEl.querySelector("#pr-pdi-trend-pill");
      window.RabiPdiChart.renderPdiChart({
        container: mount,
        detailEl: detail,
        trendEl: trend,
        points: chartPoints,
        lang: currentLang,
        reducedMotion: true,
        width: 680,
        height: 230,
        gradientId: "pdi-area-gradient-print",
        isPrint: true,
      });
    }

    return true;
  }

  function updateTorchUI() {
    const btn = document.getElementById("btn-flashlight");
    if (!btn) return;
    const t = UI_TEXT[currentLang];
    const isAvailable = Boolean(torchState.available);
    const isOn = isAvailable && Boolean(torchState.enabled);

    btn.classList.toggle("active", isOn);
    btn.classList.toggle("unavailable", !isAvailable);
    btn.setAttribute("aria-pressed", isOn ? "true" : "false");
    btn.disabled = !isAvailable;

    setText("lbl-torch-title", t.torchTitle);
    setText(
      "lbl-torch-sub",
      !isAvailable ? t.torchSubUnavailable : isOn ? t.torchSubOn : t.torchSubOff
    );
    setText("badge-torch-state", !isAvailable ? t.torchNa : isOn ? t.torchOn : t.torchOff);
  }

  function stopWebTorch() {
    if (webTorchStream) {
      try {
        webTorchStream.getTracks().forEach((track) => track.stop());
      } catch {}
      webTorchStream = null;
    }
  }

  async function toggleFlashlight() {
    if (window.AndroidBridge && window.AndroidBridge.toggleTorch) {
      if (window.AndroidBridge.hasFlashlight && !window.AndroidBridge.hasFlashlight()) {
        torchState = { enabled: false, available: false };
        updateTorchUI();
        showToast(UI_TEXT[currentLang].torchSubUnavailable);
        return;
      }
      window.AndroidBridge.toggleTorch();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      torchState = { enabled: false, available: false };
      updateTorchUI();
      showToast(UI_TEXT[currentLang].torchSubUnavailable);
      return;
    }

    if (torchState.enabled) {
      stopWebTorch();
      torchState.enabled = false;
      updateTorchUI();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      const track = stream.getVideoTracks()[0];
      const caps = track && track.getCapabilities ? track.getCapabilities() : {};
      if (!track || !caps.torch) {
        stream.getTracks().forEach((tr) => tr.stop());
        torchState = { enabled: false, available: false };
        updateTorchUI();
        showToast(UI_TEXT[currentLang].torchSubUnavailable);
        return;
      }
      await track.applyConstraints({ advanced: [{ torch: true }] });
      webTorchStream = stream;
      torchState = { enabled: true, available: true };
      updateTorchUI();
    } catch {
      stopWebTorch();
      torchState.enabled = false;
      updateTorchUI();
      showToast(UI_TEXT[currentLang].torchSubUnavailable);
    }
  }

  // Native Android Callback Hook invoked by MainActivity.java after camera/gallery resize
  window.onNativeImageSelected = function (dataUrl) {
    if (dataUrl && typeof dataUrl === "string") {
      analyzeImageUrl(dataUrl);
    }
  };

  // Native Android Callback Hook invoked by MainActivity.java when torch hardware state changes
  window.onNativeTorchStateChanged = function (enabled, available) {
    torchState = {
      enabled: Boolean(enabled),
      available: available === undefined ? true : Boolean(available),
    };
    updateTorchUI();
  };

  async function fetchWeatherForCoordinates(lat, lon) {
    if (!window.RabiWeatherRisk) {
      weatherLoading = false;
      renderWeatherRiskAlert(currentScan);
      return;
    }
    weatherLoading = true;
    weatherError = "";
    renderWeatherRiskAlert(currentScan);
    try {
      localWeather = await window.RabiWeatherRisk.fetchWeatherForCoords(lat, lon);
      weatherError = "";
    } catch (err) {
      weatherError = err && err.message ? err.message : "Unable to fetch local weather.";
    } finally {
      weatherLoading = false;
      renderWeatherRiskAlert(currentScan);
    }
  }

  function requestLocalWeather(options) {
    const opts = options || {};
    const userInitiated = Boolean(opts.userInitiated);
    if (!window.RabiWeatherRisk || weatherLoading) return;

    if (window.AndroidBridge && typeof window.AndroidBridge.requestUserLocation === "function") {
      if (
        !userInitiated &&
        typeof window.AndroidBridge.hasLocationPermission === "function" &&
        !window.AndroidBridge.hasLocationPermission()
      ) {
        return;
      }
      weatherLoading = true;
      weatherError = "";
      renderWeatherRiskAlert(currentScan);
      window.AndroidBridge.requestUserLocation();
      return;
    }

    if (!navigator.geolocation) {
      weatherError =
        currentLang === "hi"
          ? "इस डिवाइस पर लोकेशन सेवा उपलब्ध नहीं है।"
          : "Location services are not available in this browser.";
      renderWeatherRiskAlert(currentScan);
      return;
    }

    weatherLoading = true;
    weatherError = "";
    renderWeatherRiskAlert(currentScan);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetchWeatherForCoordinates(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        weatherLoading = false;
        weatherError =
          err && err.code === 1
            ? currentLang === "hi"
              ? "लोकेशन अनुमति अस्वीकृत की गई।"
              : "Location permission denied."
            : (err && err.message) ||
              (currentLang === "hi"
                ? "लोकेशन प्राप्त नहीं हो सकी।"
                : "Could not determine your coordinates.");
        renderWeatherRiskAlert(currentScan);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 900000 }
    );
  }

  function maybeAutoFetchWeather() {
    if (localWeather || weatherLoading || autoWeatherTried) return;
    autoWeatherTried = true;
    if (window.AndroidBridge && typeof window.AndroidBridge.hasLocationPermission === "function") {
      if (window.AndroidBridge.hasLocationPermission()) {
        requestLocalWeather({ userInitiated: false });
      }
      return;
    }
    if (navigator.permissions && typeof navigator.permissions.query === "function") {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((res) => {
          if (res && res.state === "granted") {
            requestLocalWeather({ userInitiated: false });
          }
        })
        .catch(() => {});
    }
  }

  function renderWeatherRiskAlert(scan) {
    const box = document.getElementById("weather-risk-box");
    if (!box) return;
    const aiConsensus = scan && scan.ai && scan.ai.consensus && !scan.aiPending ? scan.ai.consensus : null;
    if (!aiConsensus || !window.RabiWeatherRisk) {
      box.classList.add("hidden");
      return;
    }

    box.classList.remove("hidden");
    maybeAutoFetchWeather();

    const hi = currentLang === "hi";
    const icoEl = document.getElementById("weather-risk-ico");
    const titleEl = document.getElementById("weather-risk-title");
    const subEl = document.getElementById("weather-risk-sub");
    const badgeEl = document.getElementById("weather-risk-badge");
    const refreshBtn = document.getElementById("btn-refresh-weather");
    const metricsEl = document.getElementById("weather-risk-metrics");
    const reasonsEl = document.getElementById("weather-risk-reasons");
    const adviceEl = document.getElementById("weather-risk-advice");
    const actionsEl = document.getElementById("weather-risk-actions");
    const btnCheckLbl = document.getElementById("lbl-btn-check-weather");

    const alertSvg =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';
    const cloudSvg =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>';

    if (refreshBtn) {
      refreshBtn.classList.toggle("spinning", weatherLoading);
      refreshBtn.disabled = weatherLoading;
    }
    if (btnCheckLbl) {
      btnCheckLbl.textContent = hi
        ? "स्थानीय मौसम जोखिम जांचें"
        : "Check Local Weather Risk";
    }

    if (weatherLoading && !localWeather) {
      box.className = "weather-risk-box risk-loading";
      if (icoEl) icoEl.innerHTML = cloudSvg;
      if (titleEl) {
        titleEl.textContent = hi
          ? "स्थानीय मौसम व फफूंद जोखिम जांच जारी..."
          : "Checking Local Weather & Fungal Risk...";
      }
      if (subEl) {
        subEl.textContent = hi
          ? "आपके स्थान का तापमान, नमी और ओस डेटा प्राप्त किया जा रहा है"
          : "Fetching live temperature, humidity & dew-point for your coordinates";
      }
      if (badgeEl) {
        badgeEl.className = "pill-tag pill-watch";
        badgeEl.textContent = hi ? "लोड हो रहा है" : "LOADING";
      }
      if (metricsEl) metricsEl.classList.add("hidden");
      if (reasonsEl) reasonsEl.classList.add("hidden");
      if (adviceEl) adviceEl.textContent = "";
      if (actionsEl) actionsEl.classList.add("hidden");
      return;
    }

    if (!localWeather) {
      box.className = "weather-risk-box risk-prompt";
      if (icoEl) icoEl.innerHTML = cloudSvg;
      if (titleEl) {
        titleEl.textContent = hi
          ? "स्थानीय फफूंद प्रसार जोखिम जांच"
          : "Local Fungal Spread Risk Check";
      }
      if (subEl) {
        subEl.textContent = weatherError
          ? weatherError
          : hi
          ? "नमी, तापमान व बारिश के आधार पर तुरंत अलर्ट पाएं"
          : "Use your location to check if local weather favors fungal spread";
      }
      if (badgeEl) {
        badgeEl.className = "pill-tag pill-watch";
        badgeEl.textContent = hi ? "लोकेशन आवश्यक" : "LOCATION";
      }
      if (metricsEl) metricsEl.classList.add("hidden");
      if (reasonsEl) reasonsEl.classList.add("hidden");
      if (adviceEl) {
        adviceEl.textContent = hi
          ? "अपनी लोकेशन साझा करने पर ऐप लाइव मौसम (तापमान, नमी, ओस व बारिश) जांच कर फफूंद फैलने का जोखिम अलर्ट दिखाता है।"
          : "Share approximate location to fetch live temperature, relative humidity, dew point, and rain forecast for fungal spread alerts.";
      }
      if (actionsEl) actionsEl.classList.remove("hidden");
      return;
    }

    const risk = window.RabiWeatherRisk.evaluateFungalRisk(localWeather, aiConsensus, currentLang);
    if (!risk) return;

    const riskClass =
      risk.level === "high"
        ? "risk-high"
        : risk.level === "moderate"
        ? "risk-moderate"
        : "risk-low";
    const pillClass =
      risk.level === "high"
        ? "pill-critical"
        : risk.level === "moderate"
        ? "pill-watch"
        : "pill-safe";

    box.className = `weather-risk-box ${riskClass}`;
    if (icoEl) icoEl.innerHTML = risk.isConducive ? alertSvg : cloudSvg;
    if (titleEl) titleEl.textContent = risk.title;
    if (subEl) {
      const coordsStr = `${localWeather.latitude.toFixed(2)}°, ${localWeather.longitude.toFixed(2)}°`;
      subEl.textContent = `${risk.skyLabel} · ${coordsStr}`;
    }
    if (badgeEl) {
      badgeEl.className = `pill-tag ${pillClass}`;
      badgeEl.textContent = risk.badgeText;
    }

    if (metricsEl) {
      const chips = [
        `🌡️ ${localWeather.tempC}°C`,
        `💧 ${localWeather.rhPct}% RH`,
      ];
      if (localWeather.dewPointC != null) {
        chips.push(`${hi ? "ओस बिंदु" : "Dew"} ${localWeather.dewPointC}°C`);
      }
      if (localWeather.maxRainProb12h > 0) {
        chips.push(`🌧️ ${localWeather.maxRainProb12h}% ${hi ? "बारिश" : "rain"}`);
      } else if (localWeather.windKmh > 0) {
        chips.push(`💨 ${localWeather.windKmh} km/h`);
      }
      metricsEl.innerHTML = chips
        .map((c) => `<span class="weather-chip">${escapeHtml(c)}</span>`)
        .join("");
      metricsEl.classList.remove("hidden");
    }

    if (reasonsEl) {
      if (risk.isConducive && risk.reasons && risk.reasons.length > 0) {
        reasonsEl.textContent =
          (hi ? "⚠️ मुख्य कारण: " : "⚠️ Conducive triggers: ") + risk.reasons.join(" · ");
        reasonsEl.classList.remove("hidden");
      } else {
        reasonsEl.classList.add("hidden");
      }
    }

    if (adviceEl) {
      adviceEl.textContent = risk.advice;
    }
    if (actionsEl) {
      actionsEl.classList.add("hidden");
    }
  }

  // Native Android Callback Hook invoked by MainActivity.java with coarse coordinates
  window.onNativeLocationReceived = function (lat, lon, errorMsg) {
    if (lat != null && lon != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lon))) {
      fetchWeatherForCoordinates(Number(lat), Number(lon));
    } else {
      weatherLoading = false;
      weatherError =
        errorMsg ||
        (currentLang === "hi"
          ? "डिवाइस लोकेशन प्राप्त नहीं हो सकी।"
          : "Unable to read device location.");
      renderWeatherRiskAlert(currentScan);
    }
  };

  function setupAiSettingsControls() {
    const detailsEl = document.getElementById("ai-settings-details");
    const inpKey = document.getElementById("input-ai-key");
    const chkRemember = document.getElementById("chk-ai-remember");
    const btnVis = document.getElementById("btn-toggle-key-vis");
    const btnClear = document.getElementById("btn-clear-ai-key");
    const btnVerify = document.getElementById("btn-ai-verify");
    const verifyStatus = document.getElementById("ai-verify-status");
    const inpCustom = document.getElementById("input-custom-model");
    const btnAddCustom = document.getElementById("btn-add-custom-model");

    if (detailsEl && !String(aiConfig.apiKey || "").trim()) {
      detailsEl.open = true;
    }

    if (inpKey) {
      inpKey.value = aiConfig.apiKey || "";
      inpKey.addEventListener("input", () => {
        aiConfig.apiKey = inpKey.value.trim();
        aiConfig.enabled = true;
        persistAiConfig();
      });
      inpKey.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && btnVerify) {
          e.preventDefault();
          btnVerify.click();
        }
      });
    }
    if (chkRemember) {
      chkRemember.checked = aiConfig.rememberKey !== false;
      chkRemember.addEventListener("change", () => {
        aiConfig.rememberKey = chkRemember.checked;
        persistAiConfig();
      });
    }
    if (btnVis && inpKey) {
      btnVis.addEventListener("click", () => {
        inpKey.type = inpKey.type === "password" ? "text" : "password";
      });
    }
    if (btnClear && inpKey) {
      btnClear.addEventListener("click", () => {
        inpKey.value = "";
        aiConfig = window.RabiAIVision.clearConfigKey();
        aiConfig.enabled = true;
        if (verifyStatus) verifyStatus.textContent = "";
        updateAiStatusUI();
      });
    }
    if (btnVerify) {
      btnVerify.addEventListener("click", async () => {
        const key = String((inpKey && inpKey.value) || aiConfig.apiKey || "").trim();
        if (!key) {
          if (verifyStatus) {
            verifyStatus.textContent =
              currentLang === "hi" ? "पहले API कुंजी दर्ज करें।" : "Enter an API key first.";
          }
          return;
        }
        aiConfig.apiKey = key;
        aiConfig.enabled = true;
        if (verifyStatus) {
          verifyStatus.textContent =
            currentLang === "hi"
              ? "कुंजी जांची जा रही है व मॉडल लोड हो रहे हैं..."
              : "Checking key & loading models...";
        }
        try {
          const liveModels = await window.RabiAIVision.listAvailableModels(key);
          aiConfig.discoveredModels = liveModels;
          persistAiConfig();
          renderAiModelsGrid();
          if (verifyStatus) {
            verifyStatus.textContent =
              currentLang === "hi"
                ? `✅ सत्यापित (${liveModels.length} जेमिनी मॉडल उपलब्ध)`
                : `✅ Verified (${liveModels.length} Gemini models available)`;
          }
          if (lastCapturedDataUrl) {
            if (currentScan && currentScan.dataUrl === lastCapturedDataUrl) {
              runAiInspectionForScan(currentScan);
            } else {
              analyzeImageUrl(lastCapturedDataUrl);
            }
          }
        } catch (err) {
          if (verifyStatus) {
            verifyStatus.textContent = `❌ ${err && err.message ? err.message : String(err)}`;
          }
        }
      });
    }
    if (btnAddCustom && inpCustom) {
      const addCustom = () => {
        const mid = window.RabiAIVision.normalizeModelId(inpCustom.value);
        if (!mid) return;
        if (!aiConfig.customModels.includes(mid)) {
          aiConfig.customModels.push(mid);
        }
        if (!aiConfig.selectedModels.includes(mid)) {
          aiConfig.selectedModels.push(mid);
        }
        inpCustom.value = "";
        persistAiConfig();
        renderAiModelsGrid();
      };
      btnAddCustom.addEventListener("click", addCustom);
      inpCustom.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          addCustom();
        }
      });
    }

    renderAiModelsGrid();
    updateAiStatusUI();
  }

  function setupFarmerControls() {
    const heroCam = document.getElementById("btn-hero-camera");
    if (heroCam) {
      heroCam.addEventListener("click", () => {
        hapticTap();
        const cam = document.getElementById("btn-camera");
        if (cam) cam.click();
      });
    }
    const listenBtn = document.getElementById("btn-listen");
    if (listenBtn) listenBtn.addEventListener("click", toggleSpeakAdvice);
  }

  function init() {
    loadSurveyFromStorage();
    loadSnapshotsFromStorage();
    loadHistoryFromStore();
    if (window.RabiWeatherRisk) {
      localWeather = window.RabiWeatherRisk.loadCachedWeather();
    }
    setupAiSettingsControls();
    setupFarmerControls();

    // Tactile Ripple Waves across interactive controls
    document.addEventListener("pointerdown", spawnRipple, { passive: true });

    // Navigation Tabs with Sliding Spring Indicator
    document.querySelectorAll(".nav-btn").forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        hapticTap();
        const target = btn.getAttribute("data-tab");
        const tabIdx = Number(btn.getAttribute("data-index") ?? idx);
        document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        moveNavSlider(tabIdx);
        const panel = document.getElementById(target);
        if (panel) panel.classList.add("active");
        if (target === "tab-survey") {
          requestAnimationFrame(() => renderPdiProgressionChart());
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
    moveNavSlider(0);

    // Language switch
    const btnLang = document.getElementById("btn-lang");
    if (btnLang) {
      btnLang.addEventListener("click", () => {
        hapticTap();
        currentLang = currentLang === "en" ? "hi" : "en";
        applyLanguage();
      });
    }

    // Crop selector
    document.querySelectorAll(".crop-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        hapticTap();
        document.querySelectorAll(".crop-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        selectedCrop = chip.getAttribute("data-crop");
        renderSampleStrip();
      });
    });

    // Camera / Gallery buttons (Native Android Bridge with web fallback)
    document.getElementById("btn-camera").addEventListener("click", () => {
      hapticTap();
      if (webTorchStream) {
        stopWebTorch();
        torchState.enabled = false;
        updateTorchUI();
      }
      if (window.AndroidBridge && window.AndroidBridge.capturePhoto) {
        window.AndroidBridge.capturePhoto();
      } else {
        document.getElementById("file-camera").click();
      }
    });

    document.getElementById("btn-gallery").addEventListener("click", () => {
      hapticTap();
      if (window.AndroidBridge && window.AndroidBridge.pickGalleryPhoto) {
        window.AndroidBridge.pickGalleryPhoto();
      } else {
        document.getElementById("file-gallery").click();
      }
    });

    const btnFlashlight = document.getElementById("btn-flashlight");
    if (btnFlashlight) {
      if (window.AndroidBridge && window.AndroidBridge.hasFlashlight) {
        torchState.available = Boolean(window.AndroidBridge.hasFlashlight());
        torchState.enabled =
          torchState.available && window.AndroidBridge.isTorchEnabled
            ? Boolean(window.AndroidBridge.isTorchEnabled())
            : false;
      }
      btnFlashlight.addEventListener("click", () => {
        hapticTap();
        toggleFlashlight();
      });
      updateTorchUI();
    }

    document.getElementById("file-camera").addEventListener("change", (e) => {
      handleFileInput(e.target.files[0]);
      e.target.value = "";
    });
    document.getElementById("file-gallery").addEventListener("change", (e) => {
      handleFileInput(e.target.files[0]);
      e.target.value = "";
    });

    const btnFocusKey = document.getElementById("btn-focus-ai-key");
    if (btnFocusKey) {
      btnFocusKey.addEventListener("click", () => {
        hapticTap();
        focusAiKeyInput();
      });
    }

    const btnCheckWeather = document.getElementById("btn-check-weather");
    if (btnCheckWeather) {
      btnCheckWeather.addEventListener("click", () => {
        hapticTap();
        requestLocalWeather({ userInitiated: true });
      });
    }

    const btnRefreshWeather = document.getElementById("btn-refresh-weather");
    if (btnRefreshWeather) {
      btnRefreshWeather.addEventListener("click", () => {
        hapticTap();
        requestLocalWeather({ userInitiated: true });
      });
    }

    const btnHistoryGotoScan = document.getElementById("btn-history-goto-scan");
    if (btnHistoryGotoScan) {
      btnHistoryGotoScan.addEventListener("click", () => {
        hapticTap();
        const scanNav = document.querySelector('.nav-btn[data-tab="tab-scan"]');
        if (scanNav) scanNav.click();
      });
    }

    const btnClearHistory = document.getElementById("btn-clear-history");
    if (btnClearHistory) {
      btnClearHistory.addEventListener("click", async () => {
        hapticTap();
        if (window.RabiHistoryStore) {
          historyItems = await window.RabiHistoryStore.clearAllDiagnoses();
        } else {
          historyItems = [];
        }
        renderHistory();
        showToast(
          currentLang === "hi" ? "जांच इतिहास साफ़ किया गया" : "Diagnosis history cleared"
        );
      });
    }

    const btnLabGotoScan = document.getElementById("btn-lab-goto-scan");
    if (btnLabGotoScan) {
      btnLabGotoScan.addEventListener("click", () => {
        hapticTap();
        const scanNav = document.querySelector('.nav-btn[data-tab="tab-scan"]');
        if (scanNav) scanNav.click();
      });
    }

    const btnLabConfigAi = document.getElementById("btn-lab-config-ai");
    if (btnLabConfigAi) {
      btnLabConfigAi.addEventListener("click", () => {
        hapticTap();
        focusAiKeyInput();
      });
    }

    document.getElementById("btn-add-survey").addEventListener("click", () => {
      hapticTap();
      addCurrentScanToSurvey();
    });
    document.getElementById("btn-goto-lab").addEventListener("click", () => {
      hapticTap();
      const labNav = document.querySelector('.nav-btn[data-tab="tab-lab"]');
      if (labNav) labNav.click();
    });
    document.getElementById("btn-recheck-ai").addEventListener("click", () => {
      hapticTap();
      if (currentScan) runAiInspectionForScan(currentScan);
    });

    document.getElementById("btn-demo-survey").addEventListener("click", () => {
      hapticTap();
      const now = Date.now();
      const dayMs = 86400000;
      const demoRows = [
        { classId: "wheat_healthy", isHealthy: true, severityPct: 0, grade: 0, confidencePct: 97.4, source: "gemini_ai" },
        { classId: "wheat_healthy", isHealthy: true, severityPct: 0, grade: 0, confidencePct: 96.8, source: "gemini_ai" },
        { classId: "wheat_yellow_rust", isHealthy: false, severityPct: 18.2, grade: 2, confidencePct: 95.1, source: "gemini_ai" },
        { classId: "wheat_yellow_rust", isHealthy: false, severityPct: 31.4, grade: 3, confidencePct: 96.3, source: "gemini_ai" },
        { classId: "wheat_healthy", isHealthy: true, severityPct: 0, grade: 0, confidencePct: 98.0, source: "gemini_ai" },
        { classId: "wheat_brown_rust", isHealthy: false, severityPct: 12.6, grade: 2, confidencePct: 91.2, source: "gemini_ai" },
        { classId: "wheat_healthy", isHealthy: true, severityPct: 0, grade: 0, confidencePct: 95.9, source: "gemini_ai" },
        { classId: "wheat_healthy", isHealthy: true, severityPct: 0, grade: 0, confidencePct: 97.1, source: "gemini_ai" },
      ];
      surveyItems = demoRows.map((row, idx) => ({
        ...row,
        timestamp: new Date(now - (demoRows.length - 1 - idx) * dayMs).toISOString(),
      }));
      if (pdiSnapshots.length === 0) {
        pdiSnapshots = [
          { id: "demo_snap_1", timestamp: new Date(now - 21 * dayMs).toISOString(), leavesCount: 8, incidence: 12.5, pdi: 4.0 },
          { id: "demo_snap_2", timestamp: new Date(now - 14 * dayMs).toISOString(), leavesCount: 8, incidence: 25.0, pdi: 10.0 },
          { id: "demo_snap_3", timestamp: new Date(now - 7 * dayMs).toISOString(), leavesCount: 8, incidence: 37.5, pdi: 15.0 },
          { id: "demo_snap_4", timestamp: new Date(now).toISOString(), leavesCount: 8, incidence: 37.5, pdi: 17.5 },
        ];
        saveSnapshotsToStorage();
      }
      saveSurveyToStorage();
      pdiChartMode = "scans";
      renderSurvey();
      showToast(
        currentLang === "hi" ? "8-पत्ती डेमो सर्वेक्षण लोड किया गया" : "Loaded 8-leaf demo survey"
      );
    });

    const btnSaveSnapshot = document.getElementById("btn-save-snapshot");
    if (btnSaveSnapshot) {
      btnSaveSnapshot.addEventListener("click", () => {
        hapticTap();
        saveCurrentPlotSnapshot();
      });
    }

    const btnModeScans = document.getElementById("btn-chart-mode-scans");
    if (btnModeScans) {
      btnModeScans.addEventListener("click", () => {
        hapticTap();
        pdiChartMode = "scans";
        renderPdiProgressionChart();
      });
    }

    const btnModeSnapshots = document.getElementById("btn-chart-mode-snapshots");
    if (btnModeSnapshots) {
      btnModeSnapshots.addEventListener("click", () => {
        hapticTap();
        pdiChartMode = "snapshots";
        renderPdiProgressionChart();
      });
    }

    document.getElementById("btn-clear-survey").addEventListener("click", () => {
      hapticTap();
      surveyItems = [];
      saveSurveyToStorage();
      renderSurvey();
    });

    document.getElementById("btn-export-csv").addEventListener("click", () => {
      hapticTap();
      const csv = buildCsvContent();
      const fname = `Rabi_Field_Incidence_${new Date().toISOString().slice(0, 10)}.csv`;
      if (window.AndroidBridge && window.AndroidBridge.saveFile) {
        window.AndroidBridge.saveFile(fname, csv, "text/csv");
      } else {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = fname;
        a.click();
      }
    });

    const btnExportJson = document.getElementById("btn-export-json");
    if (btnExportJson) {
      btnExportJson.addEventListener("click", () => {
        hapticTap();
        if (surveyItems.length === 0 && pdiSnapshots.length === 0) {
          showToast(
            currentLang === "hi"
              ? "निर्यात करने के लिए अभी कोई सर्वेक्षण डेटा नहीं है।"
              : "No survey data to export yet."
          );
          return;
        }
        const json = buildJsonContent();
        const fname = `Rabi_Field_Survey_Backup_${new Date().toISOString().slice(0, 10)}.json`;
        if (window.AndroidBridge && window.AndroidBridge.saveFile) {
          window.AndroidBridge.saveFile(fname, json, "application/json");
        } else {
          const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = fname;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showToast(
            currentLang === "hi" ? `JSON बैकअप सहेजा गया: ${fname}` : `JSON backup downloaded: ${fname}`
          );
        }
      });
    }

    document.getElementById("btn-share-report").addEventListener("click", () => {
      hapticTap();
      const stats = computeSurveyStats();
      const summary =
        `Rabi Crop Doctor — Field Survey Report\n` +
        `Leaves Inspected: ${stats.total}\n` +
        `Disease Incidence: ${stats.incidence}%\n` +
        `Wheeler PDI Severity: ${stats.pdi}%\n` +
        `Assessment: ${stats.statusText}\n` +
        `Kisan Call Centre Helpline: 1800-180-1551`;
      if (window.AndroidBridge && window.AndroidBridge.shareText) {
        window.AndroidBridge.shareText("Rabi Field Disease Report", summary);
      } else if (navigator.share) {
        navigator.share({ title: "Rabi Field Disease Report", text: summary }).catch(() => {});
      } else {
        navigator.clipboard?.writeText(summary);
        showToast("Summary copied to clipboard");
      }
    });

    document.getElementById("btn-print-report").addEventListener("click", () => {
      hapticTap();
      if (surveyItems.length === 0 && pdiSnapshots.length === 0) {
        showToast(
          currentLang === "hi"
            ? "PDF रिपोर्ट प्रिंट करने से पहले पत्ती की जांच जोड़ें या डेमो सर्वेक्षण लोड करें।"
            : "Add leaf scans or load the demo survey before printing a PDF report."
        );
        return;
      }
      buildSurveyPrintReport();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (window.AndroidBridge && window.AndroidBridge.printDocument) {
            window.AndroidBridge.printDocument();
          } else {
            window.print();
          }
        });
      });
    });

    if (typeof window.addEventListener === "function") {
      window.addEventListener("beforeprint", () => {
        if (surveyItems.length > 0 || pdiSnapshots.length > 0) {
          buildSurveyPrintReport();
        }
      });
    }

    const guideSelect = document.getElementById("guide-crop-filter");
    guideSelect.addEventListener("change", renderGuide);
    document.querySelectorAll("#guide-filter-pills .filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        hapticTap();
        const val = pill.getAttribute("data-filter") || "all";
        document
          .querySelectorAll("#guide-filter-pills .filter-pill")
          .forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        guideSelect.value = val;
        renderGuide();
      });
    });

    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }

    const apkDl = document.getElementById("btn-apk-dl");
    if (apkDl && (window.AndroidBridge || location.protocol === "file:")) {
      apkDl.classList.add("hidden");
    }

    applyLanguage();

    // Smoothly dismiss boot splash veil once initial frame is painted
    requestAnimationFrame(() => {
      setTimeout(dismissSplash, 260);
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
