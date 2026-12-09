import prisma from './prisma.js';

export function getRequestDestination(request) {
  const name = request.destinationName || request.centre?.name;
  const lat = request.destinationLat ?? request.centre?.lat;
  const lng = request.destinationLng ?? request.centre?.lng;

  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error(`Delivery destination is missing for request ${request.id}.`);
  }

  return { name, lat, lng };
}

export async function completeDelivery(delivery) {
  const request = delivery.order.request;
  const destination = getRequestDestination(request);
  const isFood = delivery.order.item.toLowerCase().includes('food');

  return prisma.$transaction(async (transaction) => {
    const claimed = await transaction.delivery.updateMany({
      where: { id: delivery.id, status: 'IN_TRANSIT' },
      data: { progress: 1, etaMinutes: 0, status: 'DELIVERED' },
    });

    if (claimed.count === 0) return false;

    await transaction.vehicle.update({
      where: { id: delivery.vehicleId },
      data: { status: 'AVAILABLE', lat: destination.lat, lng: destination.lng },
    });
    await transaction.reliefRequest.update({
      where: { id: delivery.order.requestId },
      data: { status: 'DELIVERED' },
    });

    if (isFood && request.centreId) {
      await transaction.reliefCentre.update({
        where: { id: request.centreId },
        data: { foodStockUnits: { increment: delivery.order.quantity } },
      });
    }

    await transaction.agentLog.create({
      data: {
        agent: 'fleetAgent',
        level: 'INFO',
        message: `${delivery.vehicle.callsign} arrived at ${destination.name} and delivered ${delivery.order.quantity} ${delivery.order.item}.`,
        payload: {
          deliveryId: delivery.id,
          vehicle: delivery.vehicle.callsign,
          destinationName: destination.name,
        },
      },
    });

    return true;
  });
}