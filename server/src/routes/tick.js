import { Router } from 'express';
import prisma from '../lib/prisma.js';
import { interpolateAlongRoute } from '../lib/geo.js';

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
      const centre = delivery.order.request.centre;
      const isFoodOrWater =
        delivery.order.item.toLowerCase().includes('food') ||
        delivery.order.item.toLowerCase().includes('water');

      await prisma.$transaction([
        prisma.delivery.update({
          where: { id: delivery.id },
          data: {
            progress: 1,
            etaMinutes: 0,
            status: 'DELIVERED',
          },
        }),
        prisma.vehicle.update({
          where: { id: delivery.vehicleId },
          data: {
            status: 'AVAILABLE',
            lat: centre.lat,
            lng: centre.lng,
          },
        }),
        prisma.reliefRequest.update({
          where: { id: delivery.order.requestId },
          data: { status: 'DELIVERED' },
        }),
        ...(isFoodOrWater
          ? [
              prisma.reliefCentre.update({
                where: { id: centre.id },
                data: {
                  foodStockUnits: { increment: delivery.order.quantity },
                },
              }),
            ]
          : []),
        prisma.agentLog.create({
          data: {
            agent: 'fleetAgent',
            level: 'INFO',
            message: `${delivery.vehicle.callsign} arrived at ${centre.name} and delivered ${delivery.order.quantity} ${delivery.order.item}.`,
            payload: {
              deliveryId: delivery.id,
              vehicle: delivery.vehicle.callsign,
              centre: centre.name,
            },
          },
        }),
      ]);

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
