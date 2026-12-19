import { calculate, type Plan } from "./calc";

const SCENARIOS = [
  { id: "conservative", name: "Lower-risk start", reservePct: 30, note: "Keeps the largest cash reserve for feed, repairs, and delays." },
  { id: "balanced", name: "Balanced start", reservePct: 20, note: "Balances herd size with a working-capital reserve." },
  { id: "growth", name: "Growth-focused start", reservePct: 10, note: "Uses more of the budget up front; leaves a smaller reserve." },
] as const;

export type PlanRecommendation = {
  id: (typeof SCENARIOS)[number]["id"];
  name: string;
  note: string;
  reservePct: number;
  reserveKes: number;
  plan: Plan;
  results: ReturnType<typeof calculate>;
};

function affordableCows(plan: Plan, capitalLimit: number) {
  const costPerCow = plan.cowPrice * (1 + plan.heiferRatio) +
    plan.housingCostPerM2 * plan.housingM2PerCow * (1 + plan.heiferRatio);
  const upperBound = Math.min(
    Number.MAX_SAFE_INTEGER,
    Math.max(1, Math.ceil(capitalLimit / Math.max(1, costPerCow)) + 2),
  );
  const costFor = (cows: number) =>
    calculate({ ...plan, cows, landAcres: 0, landPricePerAcre: 0 }).startup;

  if (costFor(1) > capitalLimit) return 0;

  let low = 1;
  let high = upperBound;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (costFor(middle) <= capitalLimit) low = middle;
    else high = middle - 1;
  }
  return low;
}

export function recommendPlans(budget: number, assumptions: Plan): PlanRecommendation[] {
  return SCENARIOS.flatMap((scenario) => {
    const capitalLimit = budget * (1 - scenario.reservePct / 100);
    const cows = affordableCows(assumptions, capitalLimit);
    if (!cows) return [];

    let plan: Plan = {
      ...assumptions,
      budget,
      cows,
      landAcres: 0,
      landPricePerAcre: 0,
      extraCows: 0,
      expansionCapex: 0,
    };
    let results = calculate(plan);
    for (let i = 0; i < 5 && results.landNeeded !== plan.landAcres; i++) {
      plan = { ...plan, landAcres: results.landNeeded };
      results = calculate(plan);
    }

    return [{
      ...scenario,
      reserveKes: budget - results.startup,
      plan,
      results,
    }];
  });
}
