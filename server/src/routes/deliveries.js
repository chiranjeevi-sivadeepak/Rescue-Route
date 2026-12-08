import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { completeDelivery } from '../lib/deliveries.js';

const router = Router();

router.patch('/:id/status', async (req, res, next) => {
  try {
    if (req.body?.status !== 'DELIVERED') {
      return res.status(400).json({ error: 'Only delivery completion can be updated here.' });
    }

    const delivery = await prisma.delivery.findUnique({
      where: { id: req.params.id },
      include: {
        vehicle: true,
        order: { include: { request: { include: { centre: true } } } },
      },
    });

    if (!delivery) {
      return res.status(404).json({ error: 'Delivery not found' });
    }

    if (delivery.status !== 'IN_TRANSIT') {
      return res.status(409).json({ error: 'This delivery is no longer in transit.' });
    }

    const completed = await completeDelivery(delivery);
    if (!completed) {
      return res.status(409).json({ error: 'This delivery was already completed.' });
    }

    res.json({ id: delivery.id, status: 'DELIVERED', progress: 1 });
  } catch (err) {
    next(err);
  }
});

export default router;