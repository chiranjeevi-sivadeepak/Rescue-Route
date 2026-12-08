import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { interpolateAlongRoute } from '../lib/geo.js';
import { completeDelivery } from '../lib/deliveries.js';

const router = Router();

/**
 * Advance all IN_TRANSIT deliveries along their routeGeometry and mark arrivals DELIVERED.
 */
export async function advanceDeliveriesTick() {
  const activeDeliveries = await prisma.delivery.findMany({
    where: { status: 'IN_TRANSIT' },
    include: {
      vehicle: true,
      order: {
        include: {
          request: { include: { centre: true } },
        },
      },
    },
  });

  const updated = [];

  for (const delivery of activeDeliveries) {
    const nextProgress = Math.min(1, Number((delivery.progress + 0.14).toFixed(2)));
    const pos = interpolateAlongRoute(delivery.routeGeometry, nextProgress);

    if (nextProgress >= 1) {
      await completeDelivery(delivery);

      updated.push({ id: delivery.id, status: 'DELIVERED', progress: 1 });
    } else {
      const remainingEta = Math.max(1, Math.round(delivery.etaMinutes * (1 - nextProgress)));
      await prisma.$transaction([
        prisma.delivery.update({
          where: { id: delivery.id },
          data: {
            progress: nextProgress,
            etaMinutes: remainingEta,
          },
        }),
        ...(pos
          ? [
              prisma.vehicle.update({
                where: { id: delivery.vehicleId },
                data: {
                  lat: pos.lat,
                  lng: pos.lng,
                },
              }),
            ]
          : []),
      ]);

      updated.push({ id: delivery.id, status: 'IN_TRANSIT', progress: nextProgress });
    }
  }

  return updated;
}

router.post('/', async (req, res, next) => {
  try {
    const updated = await advanceDeliveriesTick();
    res.json({ ticked: updated.length, deliveries: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
