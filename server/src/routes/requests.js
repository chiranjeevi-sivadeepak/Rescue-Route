import { Router } from 'express';
import { z } from 'zod';
import { orchestrateReliefRequest } from '../agents/orchestrator.js';

const router = Router();

const CreateRequestSchema = z.object({
  centreId: z.string().min(1, 'centreId is required'),
  item: z.string().min(2, 'item is required'),
  quantity: z.number().int().positive().max(5000),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('HIGH'),
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = CreateRequestSchema.parse(req.body);
    const result = await orchestrateReliefRequest(parsed);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
