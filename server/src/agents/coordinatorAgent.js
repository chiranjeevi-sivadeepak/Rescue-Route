import { runCoordinatorLLM } from '../lib/gemini.js';

/**
 * Evaluate shelter capacity, anti-wastage rations, and supplier/vehicle selection
 * via Gemini 2.5 Flash (Zod-validated) with deterministic fallback.
 */
export async function runCoordinatorAgent({
  item,
  requestedQuantity,
  priority,
  targetCentre,
  allCentres,
  topSupplier,
  selectedVehicle,
}) {
  const alternativeCentres = allCentres.filter((c) => c.id !== targetCentre.id);

  const decision = await runCoordinatorLLM({
    item,
    requestedQuantity,
    priority,
    targetCentre,
    alternativeCentres,
    topSupplier,
    selectedVehicle,
  });

  return decision;
}
