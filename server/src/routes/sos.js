import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { orchestrateSOSBeacon } from '../agents/orchestrator.js';

const router = Router();

const CreateSOSSchema = z.object({
  citizenName: z.string().min(2, 'citizenName is required'),
  phone: z.string().min(6, 'phone is required'),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  emergencyType: z.enum(['STRANDED_RESCUE', 'URGENT_FOOD', 'MEDICAL', 'FLOOD_RESCUE']),
  peopleCount: z.number().int().positive().max(200).default(1),
  notes: z.string().max(500).optional(),
});

const UpdateSOSStatusSchema = z.object({
  status: z.enum(['ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED']),
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = CreateSOSSchema.parse(req.body);
    const result = await orchestrateSOSBeacon(parsed);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status } = UpdateSOSStatusSchema.parse(req.body);
    const current = await prisma.sOSAlert.findUnique({
      where: { id: req.params.id },
    });

    if (!current) {
      return res.status(404).json({ error: 'SOS alert not found' });
    }

    if (current.status === 'RESOLVED') {
      return res.status(409).json({ error: 'SOS alert is already resolved' });
    }

    const nextStatus = {
      OPEN: 'ACKNOWLEDGED',
      ACKNOWLEDGED: 'IN_PROGRESS',
      IN_PROGRESS: 'RESOLVED',
      DISPATCHED: 'RESOLVED',
      RESOLVED: null,
    }[current.status];

    if (status !== nextStatus && status !== 'RESOLVED') {
      return res.status(409).json({
        error: `Cannot change SOS status from ${current.status} to ${status}`,
      });
    }

    const alert = await prisma.sOSAlert.update({
      where: { id: current.id },
      data: { status },
    });

    await prisma.agentLog.create({
      data: {
        agent: 'coordinatorAgent',
        level: status === 'RESOLVED' ? 'INFO' : 'ALERT',
        message: `SOS ${alert.id} status updated to ${status}.`,
        payload: { sosAlertId: alert.id, status },
      },
    });

    res.json(alert);
  } catch (err) {
    next(err);
  }
});

export default router;
