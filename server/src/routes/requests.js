import { Router } from 'express';
import { z } from 'zod';
import { orchestrateReliefRequest } from '../agents/orchestrator.js';

const router = Router();

const CreateRequestSchema = z.object({
  centreId: z.string().min(1).optional(),
  destination: z.object({
    name: z.string().trim().min(2).max(160),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }).optional(),
  item: z.string().min(2, 'item is required'),
  quantity: z.number().int().positive().max(5000),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('HIGH'),
}).refine(
  (request) => Boolean(request.centreId) !== Boolean(request.destination),
  {
    message: 'Choose either a relief centre or a named place as the destination.',
    path: ['destination'],
  }
);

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
