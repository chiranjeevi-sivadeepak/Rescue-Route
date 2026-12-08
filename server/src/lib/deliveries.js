import prisma from './prisma.js';

export async function completeDelivery(delivery) {
  const centre = delivery.order.request.centre;
  const isFood = delivery.order.item.toLowerCase().includes('food');

  return prisma.$transaction(async (transaction) => {
    const claimed = await transaction.delivery.updateMany({
      where: { id: delivery.id, status: 'IN_TRANSIT' },
      data: { progress: 1, etaMinutes: 0, status: 'DELIVERED' },
    });

    if (claimed.count === 0) return false;

    await transaction.vehicle.update({
      where: { id: delivery.vehicleId },
      data: { status: 'AVAILABLE', lat: centre.lat, lng: centre.lng },
    });
    await transaction.reliefRequest.update({
      where: { id: delivery.order.requestId },
      data: { status: 'DELIVERED' },
    });

    if (isFood) {
      await transaction.reliefCentre.update({
        where: { id: centre.id },
        data: { foodStockUnits: { increment: delivery.order.quantity } },
      });
    }

    await transaction.agentLog.create({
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
    });

    return true;
  });
}