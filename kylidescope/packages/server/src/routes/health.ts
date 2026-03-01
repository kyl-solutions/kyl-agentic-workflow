import { Router } from 'express';
import { registry } from '../providers/registry';

export const healthRouter = Router();

// GET /api/health/models — check all model endpoints
healthRouter.get('/health/models', async (_req, res) => {
  try {
    const results = await registry.healthCheckAll();
    res.json({ models: results });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// GET /api/health/models/:id — check single model
healthRouter.get('/health/models/:id', async (req, res) => {
  try {
    const ok = await registry.healthCheck(req.params.id);
    res.json({ modelId: req.params.id, ok });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// GET /api/health/machines — check machine reachability
healthRouter.get('/health/machines', async (_req, res) => {
  // Ping known machine endpoints via TCP/HTTP
  const machines: Record<string, boolean> = {
    'my-mac': true, // Always online — we're running on it
  };

  // Check dev node (LM Studio)
  try {
    const devRes = await fetch(
      (process.env.LM_STUDIO_URL || 'http://localhost:1234/v1') + '/models',
      { signal: AbortSignal.timeout(3000) }
    );
    machines['kyl-dev'] = devRes.ok;
  } catch {
    machines['kyl-dev'] = false;
  }

  // Check creative node
  try {
    const creativeRes = await fetch(
      (process.env.CREATIVE_NODE_URL || 'http://localhost:8000') + '/health',
      { signal: AbortSignal.timeout(3000) }
    );
    machines['kyl-creative'] = creativeRes.ok;
  } catch {
    machines['kyl-creative'] = false;
  }

  // Client is always "online" (logical, not physical)
  machines['client-oddnumber'] = true;

  res.json({ machines });
});
