import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { fetchOSRMRoute } from '../lib/osrm.js';

const router = Router();

const CreateRoadSchema = z.object({
  name: z.string().min(2),
  reason: z.string().min(3),
  startLat: z.number().min(-90).max(90),
  startLng: z.number().min(-180).max(180),
  endLat: z.number().min(-90).max(90),
  endLng: z.number().min(-180).max(180),
  bikePassable: z.boolean().default(true),
  carPassable: z.boolean().default(false),
  lorryPassable: z.boolean().default(false),
});

const PatchRoadSchema = z.object({
  bikePassable: z.boolean().optional(),
  carPassable: z.boolean().optional(),
  lorryPassable: z.boolean().optional(),
  active: z.boolean().optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const roads = await prisma.damagedRoad.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(roads);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const data = CreateRoadSchema.parse(req.body);
    const route = await fetchOSRMRoute(
      data.startLat,
      data.startLng,
      data.endLat,
      data.endLng,
      { bypassCache: true }
    );
    if (route.source !== 'osrm') {
      return res.status(503).json({
        error: 'Could not connect these points along a road. Choose two points on a connected road network and try again.',
      });
    }

    const road = await prisma.damagedRoad.create({
      data: {
        name: data.name,
        reason: data.reason,
        bikePassable: data.bikePassable,
        carPassable: data.carPassable,
        lorryPassable: data.lorryPassable,
        active: true,
        segment: route.geometry,
      },
    });

    await prisma.agentLog.create({
      data: {
        agent: 'routeAgent',
        level: 'WARN',
        message: `Damaged road reported: ${road.name} (Bike:${road.bikePassable}, Car:${road.carPassable}, Lorry:${road.lorryPassable}).`,
        payload: { roadId: road.id, reason: road.reason },
      },
    });

    res.status(201).json(road);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const data = PatchRoadSchema.parse(req.body);
    const road = await prisma.damagedRoad.update({
      where: { id: req.params.id },
      data,
    });

    await prisma.agentLog.create({
      data: {
        agent: 'routeAgent',
        level: 'INFO',
        message: `Updated road passability for ${road.name} (Active:${road.active}, Bike:${road.bikePassable}, Car:${road.carPassable}, Lorry:${road.lorryPassable}).`,
        payload: { roadId: road.id },
      },
    });

    res.json(road);
  } catch (err) {
    next(err);
  }
});

export default router;
