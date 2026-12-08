import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding ReliefSwarm PostgreSQL database...');

  // Clear existing data in dependency order
  await prisma.agentLog.deleteMany();
  await prisma.delivery.deleteMany();
  await prisma.order.deleteMany();
  await prisma.reliefRequest.deleteMany();
  await prisma.sOSAlert.deleteMany();
  await prisma.broadcastAlert.deleteMany();
  await prisma.damagedRoad.deleteMany();
  await prisma.floodZone.deleteMany();
  await prisma.inventoryItem.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.reliefCentre.deleteMany();
  await prisma.region.deleteMany();

  // 1. Region: Hyderabad & Musi Basin Sector
  const region = await prisma.region.create({
    data: {
      name: 'Hyderabad & Musi Basin Sector',
      centerLat: 17.385,
      centerLng: 78.4867,
      cropType: 'Paddy & Cotton',
      cropRisk: 'MODERATE',
      rainfallMm: 46.2,
    },
  });

  // 2. Initial FloodZone
  await prisma.floodZone.create({
    data: {
      regionId: region.id,
      name: 'Musi Riverbank Overflow (Puranapul)',
      severity: 'HIGH',
      active: true,
      polygon: {
        type: 'Polygon',
        coordinates: [
          [
            [78.456, 17.368],
            [78.472, 17.368],
            [78.472, 17.378],
            [78.456, 17.378],
            [78.456, 17.368],
          ],
        ],
      },
    },
  });

  // 3. Vehicle-Restricted Damaged Roads (2 segments)
  await prisma.damagedRoad.createMany({
    data: [
      {
        name: 'Chaderghat Causeway',
        reason: 'Knee-deep waterlogging & shoulder erosion (bikes only)',
        bikePassable: true,
        carPassable: false,
        lorryPassable: false,
        active: true,
        segment: {
          type: 'LineString',
          coordinates: [
            [78.488, 17.375],
            [78.496, 17.377],
            [78.503, 17.376],
          ],
        },
      },
      {
        name: 'Moosarambagh Low Bridge',
        reason: '12-ton weight restriction due to pier scour (no lorries)',
        bikePassable: true,
        carPassable: true,
        lorryPassable: false,
        active: true,
        segment: {
          type: 'LineString',
          coordinates: [
            [78.512, 17.37],
            [78.52, 17.372],
            [78.527, 17.371],
          ],
        },
      },
    ],
  });

  // 4. Suppliers (3 hubs with inventory)
  const supplier1 = await prisma.supplier.create({
    data: {
      regionId: region.id,
      name: 'Nampally Central Logistics Hub',
      lat: 17.392,
      lng: 78.468,
      inventory: {
        create: [
          { item: 'Food Packets', quantity: 2500, unit: 'packs' },
          { item: 'Drinking Water', quantity: 3000, unit: 'liters' },
          { item: 'Medical Kits', quantity: 400, unit: 'kits' },
          { item: 'Crop Salvage Kits', quantity: 250, unit: 'kits' },
        ],
      },
    },
  });

  const supplier2 = await prisma.supplier.create({
    data: {
      regionId: region.id,
      name: 'Uppal Agri-Relief Depot',
      lat: 17.402,
      lng: 78.559,
      inventory: {
        create: [
          { item: 'Food Packets', quantity: 1800, unit: 'packs' },
          { item: 'Drinking Water', quantity: 2200, unit: 'liters' },
          { item: 'Tarpaulin Sheets', quantity: 600, unit: 'sheets' },
          { item: 'Crop Salvage Kits', quantity: 500, unit: 'kits' },
        ],
      },
    },
  });

  const supplier3 = await prisma.supplier.create({
    data: {
      regionId: region.id,
      name: 'LB Nagar Medical & Ration Store',
      lat: 17.347,
      lng: 78.551,
      inventory: {
        create: [
          { item: 'Food Packets', quantity: 1400, unit: 'packs' },
          { item: 'Medical Kits', quantity: 650, unit: 'kits' },
          { item: 'Drinking Water', quantity: 1500, unit: 'liters' },
          { item: 'Tarpaulin Sheets', quantity: 300, unit: 'sheets' },
        ],
      },
    },
  });

  // 5. Vehicles (5 total: 2 Lorries, 1 Car, 2 Motorbikes)
  await prisma.vehicle.createMany({
    data: [
      {
        callsign: 'LORRY-ALPHA-01',
        type: 'LORRY',
        capacity: 1000,
        lat: 17.394,
        lng: 78.471,
        status: 'AVAILABLE',
      },
      {
        callsign: 'LORRY-BRAVO-02',
        type: 'LORRY',
        capacity: 1000,
        lat: 17.404,
        lng: 78.556,
        status: 'AVAILABLE',
      },
      {
        callsign: 'CAR-RAPID-03',
        type: 'CAR',
        capacity: 250,
        lat: 17.351,
        lng: 78.548,
        status: 'AVAILABLE',
      },
      {
        callsign: 'BIKE-SCOUT-04',
        type: 'BIKE',
        capacity: 60,
        lat: 17.386,
        lng: 78.485,
        status: 'AVAILABLE',
      },
      {
        callsign: 'BIKE-SCOUT-05',
        type: 'BIKE',
        capacity: 60,
        lat: 17.373,
        lng: 78.515,
        status: 'AVAILABLE',
      },
    ],
  });

  // 6. Relief Centres (4 centres, 1 near capacity with surplus food)
  await prisma.reliefCentre.createMany({
    data: [
      {
        regionId: region.id,
        name: 'Musi East Relief Camp',
        lat: 17.376,
        lng: 78.518,
        maxCapacity: 300,
        currentOccupancy: 288, // Near capacity (96% full)
        foodStockUnits: 1250,  // Surplus food to trigger anti-wastage guard
        needs: ['Medical Kits'],
      },
      {
        regionId: region.id,
        name: 'Amberpet Community Shelter',
        lat: 17.391,
        lng: 78.516,
        maxCapacity: 450,
        currentOccupancy: 180,
        foodStockUnits: 140,
        needs: ['Food Packets', 'Drinking Water'],
      },
      {
        regionId: region.id,
        name: 'Malakpet High School Camp',
        lat: 17.372,
        lng: 78.498,
        maxCapacity: 350,
        currentOccupancy: 120,
        foodStockUnits: 90,
        needs: ['Food Packets', 'Tarpaulin Sheets', 'Medical Kits'],
      },
      {
        regionId: region.id,
        name: 'Nagole Agri-Safe Shelter',
        lat: 17.381,
        lng: 78.562,
        maxCapacity: 500,
        currentOccupancy: 95,
        foodStockUnits: 210,
        needs: ['Crop Salvage Kits', 'Drinking Water'],
      },
    ],
  });

  // 7. Active Citizen SOS Alert (1 open beacon)
  await prisma.sOSAlert.create({
    data: {
      citizenName: 'Ramesh Goud',
      phone: '+91-98490-11223',
      lat: 17.3755,
      lng: 78.4995,
      emergencyType: 'URGENT_FOOD',
      peopleCount: 6,
      notes: 'Family stranded on 1st floor near Chaderghat causeway; need water & food.',
      status: 'OPEN',
    },
  });

  // 8. Initial Agent Logs
  await prisma.agentLog.createMany({
    data: [
      {
        agent: 'weatherAgent',
        level: 'WARN',
        message: 'Musi Basin rainfall at 46.2mm — CropRisk MODERATE for Paddy & Cotton.',
        payload: { rainfallMm: 46.2, cropRisk: 'MODERATE', region: region.name },
      },
      {
        agent: 'routeAgent',
        level: 'INFO',
        message: 'Loaded 2 damaged road constraints and 1 active flood zone polygon.',
        payload: { damagedRoads: 2, activeFloodZones: 1 },
      },
      {
        agent: 'coordinatorAgent',
        level: 'INFO',
        message: 'Anti-wastage monitor active: Musi East Relief Camp at 96% capacity with 1,250 surplus food units.',
        payload: { shelter: 'Musi East Relief Camp', occupancyPct: 96, foodStockUnits: 1250 },
      },
    ],
  });

  console.log(
    `Seed complete: 1 Region, 3 Suppliers (${supplier1.name}, ${supplier2.name}, ${supplier3.name}), 5 Vehicles, 4 Relief Centres, 2 Damaged Roads, 1 Flood Zone, 1 Open SOS.`
  );
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
