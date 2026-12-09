import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { isWithinRadiusKm } from '../lib/geo.js';

const router = Router();

const BroadcastSchema = z.object({
  category: z.enum(['FLOOD_EVACUATION', 'ROAD_CLOSURE', 'SUPPLY_SHORTAGE']),
  message: z.string().min(5).max(320),
  targetName: z.string().trim().min(2).max(160).optional(),
  targetLat: z.number().min(-90).max(90),
  targetLng: z.number().min(-180).max(180),
  radiusKm: z.number().positive().max(50).default(3.5),
});

router.post('/', async (req, res, next) => {
  try {
    const data = BroadcastSchema.parse(req.body);
    const [region, sosAlerts, centres] = await Promise.all([
      prisma.region.findFirst(),
      prisma.sOSAlert.findMany(),
      prisma.reliefCentre.findMany(),
    ]);

    if (!region) {
      return res.status(404).json({ error: 'Region not found' });
    }

    const sosInside = sosAlerts.filter((s) =>
      isWithinRadiusKm(s.lat, s.lng, data.targetLat, data.targetLng, data.radiusKm)
    );
    const centresInside = centres.filter((c) =>
      isWithinRadiusKm(c.lat, c.lng, data.targetLat, data.targetLng, data.radiusKm)
    );

    // Estimate area impact from the radius, nearby SOS cases, and response-centre occupancy.
    const baseSubscribers = Math.round(data.radiusKm * 420);
    const recipientCount =
      baseSubscribers +
      sosInside.reduce((acc, s) => acc + s.peopleCount, 0) +
      centresInside.reduce((acc, c) => acc + c.currentOccupancy, 0);

    const alert = await prisma.broadcastAlert.create({
      data: {
        regionId: region.id,
        category: data.category,
        message: data.message,
        targetName: data.targetName,
        targetLat: data.targetLat,
        targetLng: data.targetLng,
        radiusKm: data.radiusKm,
        recipientCount,
      },
    });

    await prisma.agentLog.create({
      data: {
        agent: 'coordinatorAgent',
        level: 'ALERT',
        message: `GEO-ALERT [${data.category}] recorded for an estimated ${recipientCount} people within ${data.radiusKm}km radius.`,
        payload: {
          broadcastId: alert.id,
          targetName: alert.targetName,
          targetLat: data.targetLat,
          targetLng: data.targetLng,
          radiusKm: data.radiusKm,
          recipientCount,
        },
      },
    });

    res.status(201).json(alert);
  } catch (err) {
    next(err);
  }
});

export default router;
