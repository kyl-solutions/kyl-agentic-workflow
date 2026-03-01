import { Router, type Request, type Response } from 'express';
import { PipelineEngine, type PipelineNode } from '../engine/pipeline';

const router = Router();
const engine = new PipelineEngine();

router.post('/infer', (req: Request, res: Response) => {
  const { input, pipeline, entry } = req.body as {
    input: unknown;
    pipeline: PipelineNode[];
    entry?: string;
  };

  if (!pipeline || !Array.isArray(pipeline)) {
    res.status(400).json({ error: 'pipeline required (array)' });
    return;
  }

  const result = engine.execute(input, pipeline, entry);
  res.json(result);
});

export { router as inferRouter };
