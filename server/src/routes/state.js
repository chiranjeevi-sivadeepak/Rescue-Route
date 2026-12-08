import { Router } from 'express';
import prisma from '../lib/prisma.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const [
      regions,
      floodZones,
      damagedRoads,
      suppliers,
      vehicles,
      reliefCentres,
      reliefRequests,
      sosAlerts,
      broadcastAlerts,
      deliveries,
      agentLogs,
    ] = await Promise.all([
      prisma.region.findMany(),
      prisma.floodZone.findMany({ where: { active: true }, orderBy: { createdAt: 'desc' } }),
      prisma.damagedRoad.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.supplier.findMany({ include: { inventory: true } }),
      prisma.vehicle.findMany({ orderBy: { callsign: 'asc' } }),
      prisma.reliefCentre.findMany({ orderBy: { name: 'asc' } }),
      prisma.reliefRequest.findMany({
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: { centre: true },
      }),
      prisma.sOSAlert.findMany({ orderBy: { createdAt: 'desc' }, take: 25 }),
      prisma.broadcastAlert.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
      prisma.delivery.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 25,
        include: {
          vehicle: true,
          order: {
            include: {
              supplier: true,
              request: { include: { centre: true } },
            },
          },
        },
      }),
      prisma.agentLog.findMany({ orderBy: { timestamp: 'desc' }, take: 60 }),
    ]);

    const activeDeliveries = deliveries.filter((d) => d.status === 'IN_TRANSIT');
    const deliveredCount = deliveries.filter((d) => d.status === 'DELIVERED').length;
    const replannedTotal = deliveries.reduce((acc, d) => acc + (d.replannedCount || 0), 0);
    const avgEtaMinutes =
      activeDeliveries.length > 0
        ? Math.round(
            activeDeliveries.reduce((acc, d) => acc + d.etaMinutes, 0) / activeDeliveries.length
          )
        : 0;
    const latestWeatherLog = agentLogs.find((log) => log.agent === 'weatherAgent');
    const weatherPayload = latestWeatherLog?.payload;
    const weather = weatherPayload
      ? {
          source: weatherPayload.source || null,
          precipitationMm:
            weatherPayload.precipitationMm ?? weatherPayload.rainfallMm ?? regions[0]?.rainfallMm ?? 0,
          precipitationPeriod: weatherPayload.precipitationPeriod || 'recent reading',
          temperatureC: weatherPayload.temperatureC ?? null,
          condition: weatherPayload.condition || 'Conditions unavailable',
          weatherRisk:
            weatherPayload.weatherRisk || weatherPayload.cropRisk || regions[0]?.cropRisk || 'LOW',
        }
      : null;
    const openSosCount = sosAlerts.filter(
      (s) => ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'DISPATCHED'].includes(s.status)
    ).length;

    res.json({
      region: regions[0] || null,
      floodZones,
      damagedRoads,
      suppliers,
      vehicles,
      reliefCentres,
      reliefRequests,
      sosAlerts,
      broadcastAlerts,
      deliveries,
      agentLogs,
      weather,
      kpis: {
        requestsServed: reliefRequests.length,
        deliveredCount,
        activeDeliveries: activeDeliveries.length,
        replannedCount: replannedTotal,
        avgEtaMinutes,
        weatherRisk: weather?.weatherRisk || regions[0]?.cropRisk || 'LOW',
        openSosCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
