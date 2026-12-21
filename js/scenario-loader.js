'use strict';

// ---------------------------------------------------------------------------
// SCENARIO REGISTRY & LOADER (file:// compatible, no ES Modules / no fetch)
// ---------------------------------------------------------------------------
window.SCENARIO_REGISTRY = window.SCENARIO_REGISTRY || Object.create(null);
if (!window.ACTIVE_SCENARIO_ID) {
  window.ACTIVE_SCENARIO_ID = 'kosei';
}

function registerScenarioPart(scenarioId, sectionName, payload) {
  if (!scenarioId || !sectionName) {
    throw new Error('registerScenarioPart requires scenarioId and sectionName');
  }
  if (!window.SCENARIO_REGISTRY[scenarioId]) {
    window.SCENARIO_REGISTRY[scenarioId] = { id: scenarioId };
  }
  window.SCENARIO_REGISTRY[scenarioId][sectionName] = payload;
  return window.SCENARIO_REGISTRY[scenarioId];
}

function getActiveScenario(scenarioId) {
  const id = scenarioId || window.ACTIVE_SCENARIO_ID;
  const sc = window.SCENARIO_REGISTRY && window.SCENARIO_REGISTRY[id];
  if (!sc) {
    throw new Error(`Active scenario not found: ${id}`);
  }
  return sc;
}

function setActiveScenario(scenarioId) {
  if (!window.SCENARIO_REGISTRY || !window.SCENARIO_REGISTRY[scenarioId]) {
    throw new Error(`Scenario not registered: ${scenarioId}`);
  }
  window.ACTIVE_SCENARIO_ID = scenarioId;
  return window.SCENARIO_REGISTRY[scenarioId];
}
