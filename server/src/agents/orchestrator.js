import prisma from '../lib/prisma.js';
import { haversineKm, lineIntersectsPolygon } from '../lib/geo.js';
import { runSupplyAgent } from './supplyAgent.js';
import { runFleetAgent } from './fleetAgent.js';
import { runRouteAgent } from './routeAgent.js';
import { runCoordinatorAgent } from './coordinatorAgent.js';
import { getRequestDestination } from '../lib/deliveries.js';

/**
 * Full multi-agent orchestration pipeline for a ReliefRequest.
 * Persists structured AgentLog entries at every stage.
 */
export async function orchestrateReliefRequest({
  centreId,
  destination,
  item,
  quantity,
  priority = 'HIGH',
  sosAlertId = null,
}) {
  const [allCentres, floodZones, damagedRoads] = await Promise.all([
    prisma.reliefCentre.findMany(),
    prisma.floodZone.findMany({ where: { active: true } }),
    prisma.damagedRoad.findMany({ where: { active: true } }),
  ]);

  const savedCentre = allCentres.find((c) => c.id === centreId);
  if (!destination && !savedCentre) {
    throw new Error(`ReliefCentre not found: ${centreId}`);
  }
  const targetCentre = destination
    ? {
        id: null,
        name: destination.name,
        lat: destination.lat,
        lng: destination.lng,
        currentOccupancy: 0,
        maxCapacity: 0,
        foodStockUnits: 0,
        needs: [],
      }
    : savedCentre;

  // Create initial ReliefRequest
  const request = await prisma.reliefRequest.create({
    data: {
      centreId: targetCentre.id,
      destinationName: targetCentre.name,
      destinationLat: targetCentre.lat,
      destinationLng: targetCentre.lng,
      item,
      quantity,
      priority,
      status: 'REQUESTED',
      sosAlertId,
    },
  });

  await prisma.agentLog.create({
    data: {
      agent: 'orchestrator',
      level: 'INFO',
      message: `Initiated relief pipeline for ${quantity} ${item} -> ${targetCentre.name} (${priority}).`,
      payload: {
        requestId: request.id,
        centreId: targetCentre.id,
        destinationName: targetCentre.name,
        item,
        quantity,
      },
    },
  });

  // 1. Supply Agent
  const supplyResult = await runSupplyAgent({
    item,
    quantity,
    destLat: targetCentre.lat,
    destLng: targetCentre.lng,
    targetCentre,
  });

  await prisma.agentLog.create({
    data: {
      agent: 'supplyAgent',
      level: supplyResult.antiWastageWarning ? 'WARN' : 'INFO',
      message: `Selected ${supplyResult.topSupplier.name} (${supplyResult.topSupplier.availableQty} in stock, ${supplyResult.topSupplier.distanceKm} km away).`,
      payload: {
        supplierId: supplyResult.topSupplier.id,
        antiWastageWarning: supplyResult.antiWastageWarning,
      },
    },
  });

  // 2. Fleet Agent
  const fleetResult = await runFleetAgent({
    quantity,
    originLat: supplyResult.topSupplier.lat,
    originLng: supplyResult.topSupplier.lng,
    destLat: targetCentre.lat,
    destLng: targetCentre.lng,
    damagedRoads,
    preferLightVehicle: Boolean(sosAlertId) || quantity <= 60,
  });

  await prisma.agentLog.create({
    data: {
      agent: 'fleetAgent',
      level: 'INFO',
      message: `Assigned ${fleetResult.selectedVehicle.callsign} (${fleetResult.selectedVehicle.type}, cap ${fleetResult.selectedVehicle.capacity}).`,
      payload: {
        vehicleId: fleetResult.selectedVehicle.id,
        type: fleetResult.selectedVehicle.type,
        roadPassable: fleetResult.selectedVehicle.roadPassable,
      },
    },
  });

  // 3. Coordinator Agent (Gemini + Zod + Anti-wastage / Shelter redirect)
  const decision = destination
    ? {
        adjustedQuantity: quantity,
        antiWastageApplied: false,
        shelterRedirected: false,
        reasoning: `Delivery destination set to ${targetCentre.name}.`,
        source: 'place-search',
      }
    : await runCoordinatorAgent({
        item,
        requestedQuantity: quantity,
        priority,
        targetCentre,
        allCentres,
        topSupplier: supplyResult.topSupplier,
        selectedVehicle: fleetResult.selectedVehicle,
      });

  const finalCentre = destination
    ? targetCentre
    : allCentres.find((c) => c.id === decision.recommendedCentreId) || targetCentre;

  await prisma.agentLog.create({
    data: {
      agent: 'coordinatorAgent',
      level: decision.antiWastageApplied || decision.shelterRedirected ? 'WARN' : 'INFO',
      message: decision.reasoning,
      payload: {
        source: decision.source,
        adjustedQuantity: decision.adjustedQuantity,
        antiWastageApplied: decision.antiWastageApplied,
        shelterRedirected: decision.shelterRedirected,
        finalCentre: finalCentre.name,
      },
    },
  });

  // 4. Route Agent (OSRM + FloodZone & DamagedRoad avoidance)
  const routeResult = await runRouteAgent({
    startLat: supplyResult.topSupplier.lat,
    startLng: supplyResult.topSupplier.lng,
    endLat: finalCentre.lat,
    endLng: finalCentre.lng,
    vehicleType: fleetResult.selectedVehicle.type,
    floodZones,
    damagedRoads,
  });

  await prisma.agentLog.create({
    data: {
      agent: 'routeAgent',
      level: routeResult.detourUsed ? 'WARN' : 'INFO',
      message: `Route computed via ${routeResult.source} (${routeResult.distanceKm} km, ETA ${routeResult.etaMinutes} min${routeResult.detourUsed ? ', detour active' : ''}).`,
      payload: {
        source: routeResult.source,
        distanceKm: routeResult.distanceKm,
        etaMinutes: routeResult.etaMinutes,
        blockedBy: routeResult.blockedBy,
      },
    },
  });

  // 5. Persist Order, Delivery, Update Vehicle & Request, Deduct Inventory
  const updatedRequest = await prisma.reliefRequest.update({
    where: { id: request.id },
    data: {
      centreId: finalCentre.id,
      destinationName: finalCentre.name,
      destinationLat: finalCentre.lat,
      destinationLng: finalCentre.lng,
      quantity: decision.adjustedQuantity,
      status: 'IN_TRANSIT',
    },
  });

  const order = await prisma.order.create({
    data: {
      requestId: updatedRequest.id,
      supplierId: supplyResult.topSupplier.id,
      item,
      quantity: decision.adjustedQuantity,
      reasoning: decision.reasoning,
    },
  });

  if (supplyResult.topSupplier.inventoryItemId) {
    await prisma.inventoryItem.update({
      where: { id: supplyResult.topSupplier.inventoryItemId },
      data: {
        quantity: {
          decrement: Math.min(decision.adjustedQuantity, supplyResult.topSupplier.availableQty),
        },
      },
    });
  }

  await prisma.vehicle.update({
    where: { id: fleetResult.selectedVehicle.id },
    data: {
      status: 'IN_TRANSIT',
      lat: supplyResult.topSupplier.lat,
      lng: supplyResult.topSupplier.lng,
    },
  });

  const delivery = await prisma.delivery.create({
    data: {
      orderId: order.id,
      vehicleId: fleetResult.selectedVehicle.id,
      routeGeometry: routeResult.routeGeometry,
      status: 'IN_TRANSIT',
      progress: 0.05,
      etaMinutes: routeResult.etaMinutes,
      replannedCount: 0,
    },
    include: {
      vehicle: true,
      order: {
        include: {
          supplier: true,
          request: { include: { centre: true } },
        },
      },
    },
  });

  return {
    request: updatedRequest,
    order,
    delivery,
    decision,
    route: routeResult,
  };
}

/**
 * Handle a Citizen SOS beacon: find nearest shelter with capacity,
 * assign it, and dispatch immediate food/water/medical relief.
 */
export async function orchestrateSOSBeacon(sosInput) {
  const centres = await prisma.reliefCentre.findMany();
  const availableCentres = centres
    .filter((c) => c.currentOccupancy + sosInput.peopleCount <= c.maxCapacity)
    .sort(
      (a, b) =>
        haversineKm(sosInput.lat, sosInput.lng, a.lat, a.lng) -
        haversineKm(sosInput.lat, sosInput.lng, b.lat, b.lng)
    );

  const assignedCentre =
    availableCentres[0] ||
    centres.sort(
      (a, b) => a.currentOccupancy / a.maxCapacity - b.currentOccupancy / b.maxCapacity
    )[0];

  let sosAlert = await prisma.sOSAlert.create({
    data: {
      citizenName: sosInput.citizenName,
      phone: sosInput.phone,
      lat: sosInput.lat,
      lng: sosInput.lng,
      emergencyType: sosInput.emergencyType,
      peopleCount: sosInput.peopleCount,
      notes: sosInput.notes || '',
      status: 'OPEN',
      assignedCentre: assignedCentre?.name || 'Pending',
    },
  });

  await prisma.agentLog.create({
    data: {
      agent: 'orchestrator',
      level: 'ALERT',
      message: `SOS BEACON [${sosAlert.emergencyType}] from ${sosAlert.citizenName} (${sosAlert.peopleCount} people). Assigned shelter: ${assignedCentre?.name}.`,
      payload: {
        sosAlertId: sosAlert.id,
        lat: sosAlert.lat,
        lng: sosAlert.lng,
        assignedCentre: assignedCentre?.name,
      },
    },
  });

  // Determine immediate supply item based on emergency category
  const itemMap = {
    STRANDED_RESCUE: 'Drinking Water',
    URGENT_FOOD: 'Food Packets',
    MEDICAL: 'Medical Kits',
    FLOOD_RESCUE: 'Drinking Water',
  };
  const dispatchItem = itemMap[sosAlert.emergencyType] || 'Food Packets';
  const dispatchQty = Math.max(10, sosAlert.peopleCount * 4);

  let dispatchResult = null;
  if (assignedCentre) {
    dispatchResult = await orchestrateReliefRequest({
      centreId: assignedCentre.id,
      item: dispatchItem,
      quantity: dispatchQty,
      priority: 'CRITICAL',
      sosAlertId: sosAlert.id,
    });

    sosAlert = await prisma.sOSAlert.update({
      where: { id: sosAlert.id },
      data: { status: 'IN_PROGRESS' },
    });
  }

  return {
    sosAlert,
    assignedCentre,
    dispatchResult,
  };
}

/**
 * Audit all IN_TRANSIT deliveries against a newly injected FloodZone.
 * Automatically re-plans intersecting routes via routeAgent.
 */
export async function replanActiveDeliveriesForFlood(newFloodZone) {
  const [activeDeliveries, floodZones, damagedRoads] = await Promise.all([
    prisma.delivery.findMany({
      where: { status: 'IN_TRANSIT' },
      include: {
        vehicle: true,
        order: {
          include: {
            request: { include: { centre: true } },
          },
        },
      },
    }),
    prisma.floodZone.findMany({ where: { active: true } }),
    prisma.damagedRoad.findMany({ where: { active: true } }),
  ]);

  const replanned = [];

  for (const delivery of activeDeliveries) {
    const intersects = lineIntersectsPolygon(delivery.routeGeometry, newFloodZone.polygon);
    if (!intersects) continue;

    const destination = getRequestDestination(delivery.order.request);
    const detourRoute = await runRouteAgent({
      startLat: delivery.vehicle.lat,
      startLng: delivery.vehicle.lng,
      endLat: destination.lat,
      endLng: destination.lng,
      vehicleType: delivery.vehicle.type,
      floodZones,
      damagedRoads,
      bypassCache: true,
    });

    const updated = await prisma.delivery.update({
      where: { id: delivery.id },
      data: {
        routeGeometry: detourRoute.routeGeometry,
        etaMinutes: detourRoute.etaMinutes + 4,
        replannedCount: { increment: 1 },
      },
    });

    await prisma.agentLog.create({
      data: {
        agent: 'orchestrator',
        level: 'ALERT',
        message: `AUTO RE-PLANNED ${delivery.vehicle.callsign}: Route intersected "${newFloodZone.name}". Computed flood-free detour (ETA ${updated.etaMinutes} min).`,
        payload: {
          deliveryId: delivery.id,
          vehicle: delivery.vehicle.callsign,
          floodZone: newFloodZone.name,
          replannedCount: updated.replannedCount,
        },
      },
    });

    replanned.push(updated);
  }

  if (replanned.length === 0) {
    await prisma.agentLog.create({
      data: {
        agent: 'orchestrator',
        level: 'WARN',
        message: `Flood zone "${newFloodZone.name}" audited: 0 active deliveries intersected.`,
        payload: { floodZoneId: newFloodZone.id },
      },
    });
  }

  return replanned;
}
