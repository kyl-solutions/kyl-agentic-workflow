import { Router } from 'express';
import { loadConfig, saveConfig, updateEnvKey, env } from '../config';
import { registry } from '../providers/registry';

export const configRouter = Router();

// GET /api/config — return non-secret config
configRouter.get('/config', (_req, res) => {
  const config = loadConfig();
  res.json({
    wires: config.wires,
    customMachines: config.customMachines,
    customModels: config.customModels,
    endpoints: config.endpoints,
    wirePresets: config.wirePresets || [],
    activePresetId: config.activePresetId || null,
    hasAnthropicKey: !!env.ANTHROPIC_API_KEY,
    hasOpenAIKey: !!env.OPENAI_API_KEY,
    lmStudioUrl: env.LM_STUDIO_URL,
    creativeNodeUrl: env.CREATIVE_NODE_URL,
  });
});

// POST /api/config/wires — persist wire state
configRouter.post('/config/wires', (req, res) => {
  const { wires } = req.body;
  if (!Array.isArray(wires)) {
    res.status(400).json({ error: 'wires must be an array' });
    return;
  }
  const config = loadConfig();
  config.wires = wires;
  saveConfig(config);
  res.json({ ok: true });
});

// POST /api/config/models — add custom model
configRouter.post('/config/models', (req, res) => {
  const model = req.body;
  if (!model?.id || !model?.name) {
    res.status(400).json({ error: 'Model must have id and name' });
    return;
  }
  const config = loadConfig();
  config.customModels = config.customModels.filter(m => m.id !== model.id);
  config.customModels.push(model);
  saveConfig(config);

  // Register with provider registry if endpoint provided
  if (model.endpoint) {
    const providerName = model.provider === 'api' ? 'openai' : `custom-${model.id}`;
    registry.registerModel(model.id, providerName, model.modelId || model.id, model.endpoint);
  }

  res.json({ ok: true });
});

// POST /api/config/machines — add custom machine
configRouter.post('/config/machines', (req, res) => {
  const machine = req.body;
  if (!machine?.id || !machine?.name) {
    res.status(400).json({ error: 'Machine must have id and name' });
    return;
  }
  const config = loadConfig();
  config.customMachines = config.customMachines.filter(m => m.id !== machine.id);
  config.customMachines.push(machine);
  saveConfig(config);
  res.json({ ok: true });
});

// POST /api/config/keys — update API keys
configRouter.post('/config/keys', (req, res) => {
  const { key, value } = req.body;
  const allowedKeys = ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'LM_STUDIO_URL', 'CREATIVE_NODE_URL'];
  if (!allowedKeys.includes(key)) {
    res.status(400).json({ error: `Key must be one of: ${allowedKeys.join(', ')}` });
    return;
  }
  updateEnvKey(key, value);
  registry.reinit();
  res.json({ ok: true });
});

// DELETE /api/config/models/:id — remove custom model
configRouter.delete('/config/models/:id', (req, res) => {
  const config = loadConfig();
  config.customModels = config.customModels.filter(m => m.id !== req.params.id);
  saveConfig(config);
  res.json({ ok: true });
});

// DELETE /api/config/machines/:id — remove custom machine
configRouter.delete('/config/machines/:id', (req, res) => {
  const config = loadConfig();
  config.customMachines = config.customMachines.filter(m => m.id !== req.params.id);
  saveConfig(config);
  res.json({ ok: true });
});

// ─── Wire Presets ───────────────────────────────────────────────────────────

// GET /api/config/presets — list all presets
configRouter.get('/config/presets', (_req, res) => {
  const config = loadConfig();
  res.json({ presets: config.wirePresets || [], activePresetId: config.activePresetId || null });
});

// POST /api/config/presets — save current wires as a new preset
configRouter.post('/config/presets', (req, res) => {
  const { name, description } = req.body;
  if (!name?.trim()) {
    res.status(400).json({ error: 'Preset must have a name' });
    return;
  }
  const config = loadConfig();
  const id = `preset-${Date.now()}`;
  const preset = {
    id,
    name: name.trim(),
    description: (description || '').trim(),
    wires: [...config.wires],
    createdAt: new Date().toISOString(),
  };
  config.wirePresets = config.wirePresets || [];
  config.wirePresets.push(preset);
  config.activePresetId = id;
  saveConfig(config);
  res.json({ ok: true, preset });
});

// POST /api/config/presets/:id/load — load a preset (replace current wires)
configRouter.post('/config/presets/:id/load', (req, res) => {
  const config = loadConfig();
  const preset = (config.wirePresets || []).find(p => p.id === req.params.id);
  if (!preset) {
    res.status(404).json({ error: 'Preset not found' });
    return;
  }
  config.wires = [...preset.wires];
  config.activePresetId = preset.id;
  saveConfig(config);
  res.json({ ok: true, wires: config.wires, activePresetId: preset.id });
});

// PUT /api/config/presets/:id — update preset with current wires
configRouter.put('/config/presets/:id', (req, res) => {
  const config = loadConfig();
  const idx = (config.wirePresets || []).findIndex(p => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Preset not found' });
    return;
  }
  const { name, description } = req.body;
  if (name) config.wirePresets[idx].name = name.trim();
  if (description !== undefined) config.wirePresets[idx].description = description.trim();
  config.wirePresets[idx].wires = [...config.wires];
  saveConfig(config);
  res.json({ ok: true, preset: config.wirePresets[idx] });
});

// DELETE /api/config/presets/:id — delete a preset
configRouter.delete('/config/presets/:id', (req, res) => {
  const config = loadConfig();
  config.wirePresets = (config.wirePresets || []).filter(p => p.id !== req.params.id);
  if (config.activePresetId === req.params.id) config.activePresetId = null;
  saveConfig(config);
  res.json({ ok: true });
});
