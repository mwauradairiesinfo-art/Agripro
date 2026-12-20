export type SilagePlan = {
  feedName: string;
  harvestedKg: string;
  expectedLossPercent: string;
  growingCost: string;
  harvestChopCost: string;
  transportCost: string;
  storageCost: string;
  otherCost: string;
  dailyFeedOutKg: string;
  minimumStockKg: string;
};

export const defaultSilagePlan: SilagePlan = {
  feedName: "Silage",
  harvestedKg: "",
  expectedLossPercent: "",
  growingCost: "",
  harvestChopCost: "",
  transportCost: "",
  storageCost: "",
  otherCost: "",
  dailyFeedOutKg: "",
  minimumStockKg: "",
};

export function calculateSilage(plan: SilagePlan) {
  const numberFrom = (value: string) => value.trim() === "" ? 0 : Number(value);
  const harvestedKg = numberFrom(plan.harvestedKg);
  const expectedLossPercent = numberFrom(plan.expectedLossPercent);
  const costs = [
    numberFrom(plan.growingCost),
    numberFrom(plan.harvestChopCost),
    numberFrom(plan.transportCost),
    numberFrom(plan.storageCost),
    numberFrom(plan.otherCost),
  ];
  const costSum = costs.reduce((total, cost) => total + cost, 0);
  const totalCost = costs.every((cost) => Number.isFinite(cost) && cost >= 0) && Number.isFinite(costSum)
    ? costSum
    : null;
  const dailyFeedOutKg = numberFrom(plan.dailyFeedOutKg);
  const minimumStockKg = numberFrom(plan.minimumStockKg);
  const validLoss = plan.expectedLossPercent.trim() !== "" &&
    Number.isFinite(expectedLossPercent) &&
    expectedLossPercent >= 0 &&
    expectedLossPercent <= 100;
  const calculatedUsableKg = Number.isFinite(harvestedKg) && harvestedKg > 0 && validLoss
    ? harvestedKg * (1 - expectedLossPercent / 100)
    : null;
  const usableKg = calculatedUsableKg !== null && Number.isFinite(calculatedUsableKg) ? calculatedUsableKg : null;
  const calculatedCostPerKg = usableKg && usableKg > 0 && totalCost && totalCost > 0
    ? totalCost / usableKg
    : null;
  const costPerUsableKg = calculatedCostPerKg !== null && Number.isFinite(calculatedCostPerKg) ? calculatedCostPerKg : null;
  const calculatedStockDays = usableKg && usableKg > 0 &&
    plan.dailyFeedOutKg.trim() !== "" &&
    Number.isFinite(dailyFeedOutKg) &&
    dailyFeedOutKg > 0
    ? usableKg / dailyFeedOutKg
    : null;
  const stockDays = calculatedStockDays !== null && Number.isFinite(calculatedStockDays) ? calculatedStockDays : null;

  const issues: string[] = [];
  if (!plan.feedName.trim()) issues.push("Enter a name for this silage batch.");
  if (!Number.isFinite(harvestedKg) || harvestedKg <= 0) issues.push("Enter harvested forage above 0 kg.");
  if (!validLoss) issues.push("Enter an expected storage and feed-out loss from 0% to 100%.");
  if (totalCost === null) issues.push("Enter valid non-negative amounts for every cost.");
  else if (totalCost <= 0) issues.push("Enter the batch costs to calculate a cost per kilogram.");
  if (!Number.isFinite(dailyFeedOutKg) || dailyFeedOutKg < 0) issues.push("Daily feed-out must be zero or more.");
  if (!Number.isFinite(minimumStockKg) || minimumStockKg < 0) issues.push("Minimum stock must be zero or more.");
  if (usableKg === 0) issues.push("No usable silage remains after the expected loss.");
  if (calculatedUsableKg !== null && usableKg === null) issues.push("The usable stock is outside the calculator's supported range.");
  if (calculatedCostPerKg !== null && costPerUsableKg === null) issues.push("The cost per kilogram is outside the calculator's supported range.");

  return {
    harvestedKg,
    usableKg,
    totalCost,
    costPerUsableKg,
    stockDays,
    canAddToInventory: issues.length === 0,
    issues,
  };
}
