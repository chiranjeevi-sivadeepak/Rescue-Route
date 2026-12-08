import { Router } from 'express';
import { runWeatherAgent } from '../agents/weatherAgent.js';

const router = Router();

router.post('/sync', async (req, res, next) => {
  try {
    const result = await runWeatherAgent();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
