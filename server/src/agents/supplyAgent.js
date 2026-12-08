import prisma from '../lib/prisma.js';
import { haversineKm } from '../lib/geo.js';

/**
 * Rank suppliers by available stock for `item` and proximity to destination (lat, lng).
 * Also inspects target shelter foodStockUnits for anti-wastage flags.
 */
export async function runSupplyAgent({ item, quantity, destLat, destLng, targetCentre }) {
  const suppliers = await prisma.supplier.findMany({
    include: { inventory: true },
  });

  const ranked = suppliers
    .map((sup) => {
      const inv = sup.inventory.find(
        (i) => i.item.toLowerCase() === item.toLowerCase()
      );
      const availableQty = inv ? inv.quantity : 0;
      const distanceKm = Number(haversineKm(sup.lat, sup.lng, destLat, destLng).toFixed(2));
      const canFulfill = availableQty >= quantity;
      // Score: prioritize ability to fulfill, then shortest distance
      const score = (canFulfill ? 1000 : availableQty) - distanceKm * 12;

      return {
        id: sup.id,
        name: sup.name,
        lat: sup.lat,
        lng: sup.lng,
        availableQty,
        canFulfill,
        distanceKm,
        score,
        inventoryItemId: inv?.id || null,
      };
    })
    .filter((s) => s.availableQty > 0)
    .sort((a, b) => b.score - a.score);

  if (ranked.length === 0) {
    throw new Error(`No supplier has stock for item: ${item}`);
  }

  const isFoodOrWater =
    item.toLowerCase().includes('food') || item.toLowerCase().includes('water');
  const antiWastageWarning =
    Boolean(targetCentre) && isFoodOrWater && targetCentre.foodStockUnits >= 500;

  return {
    topSupplier: ranked[0],
    candidates: ranked,
    antiWastageWarning,
  };
}
