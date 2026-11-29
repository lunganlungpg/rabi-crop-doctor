/**
 * index.js
 * --------
 * CommonJS entrypoint for the @lunganlungpg/rabi-crop-doctor npm package.
 * Exposes the Gemini Vision multi-model plant pathology analyzer (`ai_vision.js`),
 * ICAR/KVK bilingual crop disease knowledge base, and India Rabi field incidence data.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const aiVision = require("./web/js/ai_vision.js");

let cachedModels = null;
let cachedKnowledge = null;
let cachedIncidence = null;

/**
 * Lazy-load bilingual (EN/HI) ICAR/KVK Rabi crop disease knowledge base.
 * @returns {object} Knowledge metadata JSON
 */
function loadKnowledgeBase() {
  if (!cachedKnowledge) {
    const p = path.join(__dirname, "data", "rabi_crops_knowledge.json");
    cachedKnowledge = JSON.parse(fs.readFileSync(p, "utf8"));
  }
  return cachedKnowledge;
}

/**
 * Lazy-load regional India Rabi crop disease incidence surveillance CSV rows.
 * @returns {Array<object>} Parsed incidence surveillance rows
 */
function loadIncidenceData() {
  if (!cachedIncidence) {
    const p = path.join(__dirname, "data", "rabi_field_incidence_india.csv");
    const lines = fs.readFileSync(p, "utf8").trim().split(/\r?\n/);
    if (lines.length < 2) {
      cachedIncidence = [];
    } else {
      const headers = lines[0].split(",");
      cachedIncidence = lines.slice(1).map((line) => {
        const vals = line.split(",");
        const row = {};
        headers.forEach((h, i) => {
          row[h] = vals[i] !== undefined ? vals[i] : "";
        });
        return row;
      });
    }
  }
  return cachedIncidence;
}

/**
 * Lazy-load optional Python-exported model metadata bundle if present.
 * @returns {object} Serialized model bundle
 */
function loadModelBundle() {
  if (!cachedModels) {
    const p = path.join(__dirname, "models", "android_models.json");
    cachedModels = JSON.parse(fs.readFileSync(p, "utf8"));
  }
  return cachedModels;
}

const DEFAULT_MODEL_ID =
  Array.isArray(aiVision.DEFAULT_MODELS) && aiVision.DEFAULT_MODELS.length > 0
    ? aiVision.DEFAULT_MODELS[0].id
    : "gemini-3.8-flash";

module.exports = {
  aiVision,
  DEFAULT_MODEL_ID,
  DEFAULT_MODELS: aiVision.DEFAULT_MODELS,
  listAvailableModels: aiVision.listAvailableModels,
  analyzeWithModel: aiVision.analyzeWithModel,
  analyzeLeafMultiModel: aiVision.analyzeLeafMultiModel,
  buildPrompt: aiVision.buildPrompt,
  buildConsensus: aiVision.buildConsensus,
  loadKnowledgeBase,
  loadIncidenceData,
  loadModelBundle,
  getClasses: () => loadKnowledgeBase().classes.map((c) => c.id),
};
