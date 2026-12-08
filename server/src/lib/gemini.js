import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

export const CoordinatorDecisionSchema = z.object({
  approved: z.boolean(),
  selectedSupplierId: z.string(),
  selectedVehicleId: z.string(),
  recommendedCentreId: z.string(),
  adjustedQuantity: z.number().int().nonnegative(),
  antiWastageApplied: z.boolean(),
  shelterRedirected: z.boolean(),
  reasoning: z.string().min(5),
});

function hasValidGeminiKey() {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim() && !key.includes('your_gemini_api_key'));
}

/**
 * Deterministic rule-based fallback when GEMINI_API_KEY is missing or Gemini fails.
 */
function deterministicFallback(context) {
  const {
    requestedQuantity,
    item,
    targetCentre,
    alternativeCentres,
    topSupplier,
    selectedVehicle,
  } = context;

  let recommendedCentre = targetCentre;
  let shelterRedirected = false;
  let antiWastageApplied = false;
  let adjustedQuantity = requestedQuantity;
  const reasons = [];

  const occupancyPct = targetCentre.maxCapacity > 0
    ? (targetCentre.currentOccupancy / targetCentre.maxCapacity) * 100
    : 0;

  // Anti-overcrowding: if target shelter >= 90% full, pick least-occupied alternative
  if (occupancyPct >= 90 && alternativeCentres.length > 0) {
    const sorted = [...alternativeCentres].sort(
      (a, b) => a.currentOccupancy / a.maxCapacity - b.currentOccupancy / b.maxCapacity
    );
    recommendedCentre = sorted[0];
    shelterRedirected = true;
    reasons.push(
      `${targetCentre.name} is at ${Math.round(occupancyPct)}% capacity; redirected overflow to ${recommendedCentre.name}.`
    );
  }

  // Anti-wastage: if item is food-related and target shelter has surplus (> 500 units)
  const isFood = item.toLowerCase().includes('food') || item.toLowerCase().includes('water');
  if (isFood && targetCentre.foodStockUnits >= 500) {
    antiWastageApplied = true;
    adjustedQuantity = Math.max(10, Math.round(requestedQuantity * 0.35));
    reasons.push(
      `Anti-wastage cap applied: ${targetCentre.name} already holds ${targetCentre.foodStockUnits} food/water units; reduced order from ${requestedQuantity} to ${adjustedQuantity}.`
    );
  }

  if (reasons.length === 0) {
    reasons.push(
      `Dispatched ${adjustedQuantity} ${item} from ${topSupplier.name} via ${selectedVehicle.callsign} (${selectedVehicle.type}) to ${recommendedCentre.name}.`
    );
  }

  return {
    approved: true,
    selectedSupplierId: topSupplier.id,
    selectedVehicleId: selectedVehicle.id,
    recommendedCentreId: recommendedCentre.id,
    adjustedQuantity,
    antiWastageApplied,
    shelterRedirected,
    reasoning: reasons.join(' '),
    source: 'deterministic-fallback',
  };
}

/**
 * Call Gemini 2.5 Flash with structured JSON output validated at runtime with Zod.
 * Automatically falls back to deterministic rule-based reasoning if unavailable.
 */
export async function runCoordinatorLLM(context) {
  if (!hasValidGeminiKey()) {
    return deterministicFallback(context);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const prompt = `You are the ReliefSwarm AI Emergency Coordinator.
Analyze this disaster relief dispatch decision and return ONLY valid JSON matching the exact schema.

Context:
- Requested Item: ${context.item}
- Requested Quantity: ${context.requestedQuantity}
- Priority: ${context.priority}
- Target Shelter: ${JSON.stringify({
      id: context.targetCentre.id,
      name: context.targetCentre.name,
      currentOccupancy: context.targetCentre.currentOccupancy,
      maxCapacity: context.targetCentre.maxCapacity,
      foodStockUnits: context.targetCentre.foodStockUnits,
    })}
- Alternative Shelters: ${JSON.stringify(
      context.alternativeCentres.map((c) => ({
        id: c.id,
        name: c.name,
        currentOccupancy: c.currentOccupancy,
        maxCapacity: c.maxCapacity,
        foodStockUnits: c.foodStockUnits,
      }))
    )}
- Top Ranked Supplier: ${JSON.stringify({
      id: context.topSupplier.id,
      name: context.topSupplier.name,
      distanceKm: context.topSupplier.distanceKm,
      availableQty: context.topSupplier.availableQty,
    })}
- Selected Vehicle: ${JSON.stringify({
      id: context.selectedVehicle.id,
      callsign: context.selectedVehicle.callsign,
      type: context.selectedVehicle.type,
      capacity: context.selectedVehicle.capacity,
    })}

Rules:
1. If Target Shelter occupancy >= 90%, set shelterRedirected=true and pick the least-occupied alternative shelter as recommendedCentreId.
2. If Requested Item is Food Packets or Drinking Water and Target Shelter foodStockUnits >= 500, set antiWastageApplied=true and reduce adjustedQuantity to prevent food spoilage/wastage.
3. Otherwise keep recommendedCentreId = Target Shelter id and adjustedQuantity = Requested Quantity.

Return JSON with keys:
approved (boolean), selectedSupplierId (string), selectedVehicleId (string), recommendedCentreId (string), adjustedQuantity (integer), antiWastageApplied (boolean), shelterRedirected (boolean), reasoning (string).`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const rawText = response.text?.trim() || '';
    const parsed = JSON.parse(rawText);
    const validated = CoordinatorDecisionSchema.parse(parsed);
    return { ...validated, source: 'gemini-2.5-flash' };
  } catch (err) {
    console.warn('Gemini coordinator fallback triggered:', err.message);
    return deterministicFallback(context);
  }
}
