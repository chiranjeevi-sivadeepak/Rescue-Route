import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { replanActiveDeliveriesForFlood } from '../agents/orchestrator.js';

const router = Router();

const SimulateFloodSchema = z.object({
  name: z.string().min(2).default('Flash Flood Surge Zone'),
  centerLat: z.number().min(-90).max(90).default(17.382),
  centerLng: z.number().min(-180).max(180).default(78.498),
  radiusDeg: z.number().positive().max(0.1).default(0.008),
  severity: z.enum(['MODERATE', 'HIGH', 'SEVERE']).default('SEVERE'),
});

router.post('/simulate', async (req, res, next) => {
  try {
    const data = SimulateFloodSchema.parse(req.body || {});
    const region = await prisma.region.findFirst();
    if (!region) {
      return res.status(404).json({ error: 'Region not found' });
    }

    const r = data.radiusDeg;
    const polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [data.centerLng - r, data.centerLat - r * 0.75],
          [data.centerLng + r, data.centerLat - r * 0.75],
          [data.centerLng + r, data.centerLat + r * 0.75],
          [data.centerLng - r, data.centerLat + r * 0.75],
          [data.centerLng - r, data.centerLat - r * 0.75],
        ],
      ],
    };

    const floodZone = await prisma.floodZone.create({
      data: {
        regionId: region.id,
        name: data.name,
        severity: data.severity,
        active: true,
        polygon,
      },
    });

    const replannedDeliveries = await replanActiveDeliveriesForFlood(floodZone);

    res.status(201).json({
      floodZone,
      replannedCount: replannedDeliveries.length,
      replannedDeliveries,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
