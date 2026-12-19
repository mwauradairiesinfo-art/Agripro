export type Plan = {
  name: string;
  landAcres: number;
  budget: number;
  cows: number;
  heiferRatio: number;
  housingM2PerCow: number;
  housingCostPerM2: number;
  cowPrice: number;
  dmPerCowKg: number;
  fodderYieldTPerAcre: number;
  fodderCostPerAcre: number;
  storageMonths: number;
  storageCostPerTonne: number;
  feedSupplementKgPerCowDay: number;
  feedSupplementPricePerKg: number;
  equipment: number;
  infrastructure: number;
  landPricePerAcre: number;
  silageAnnualCost: number;
  biogasMaterialsCost: number;
  biogasLabourCost: number;
  infraLandPct: number;
  milkLitresPerCow: number;
  milkPrice: number;
  inMilkPct: number;
  operatingCostPerCow: number;
  priceGrowthPct: number;
  costInflationPct: number;
  discountRate: number;
  years: number;
  extraCows: number;
  expansionCapex: number;
};

export const defaults: Plan = {
  name: "My Dairy Farm",
  landAcres: 10, budget: 5_000_000, cows: 10,
  heiferRatio: 0.4, housingM2PerCow: 8, housingCostPerM2: 8000, cowPrice: 150000,
  dmPerCowKg: 16, fodderYieldTPerAcre: 25, fodderCostPerAcre: 60000,
  storageMonths: 3, storageCostPerTonne: 1500,
  feedSupplementKgPerCowDay: 0, feedSupplementPricePerKg: 0,
  equipment: 400000, infrastructure: 300000, infraLandPct: 10,
  landPricePerAcre: 0, silageAnnualCost: 0, biogasMaterialsCost: 0, biogasLabourCost: 0,
  milkLitresPerCow: 15, milkPrice: 50, inMilkPct: 85, operatingCostPerCow: 60000,
  priceGrowthPct: 5, costInflationPct: 6, discountRate: 12, years: 10,
  extraCows: 10, expansionCapex: 800000,
};

export const presets: Record<string, Partial<Plan>> = {
  "Small (10 cows)":   { cows: 10,  landAcres: 10,  budget: 5_000_000,  equipment: 400000,  infrastructure: 300000,  extraCows: 10, expansionCapex: 800000 },
  "Medium (30 cows)":  { cows: 30,  landAcres: 30,  budget: 14_000_000, equipment: 1000000, infrastructure: 800000,  extraCows: 20, expansionCapex: 1500000 },
  "Large (100 cows)":  { cows: 100, landAcres: 100, budget: 45_000_000, equipment: 3500000, infrastructure: 2500000, extraCows: 50, expansionCapex: 4000000 },
};

export type YearRow = { year: number; revenue: number; costs: number; net: number; cumulative: number };

const RAMP = [0.5, 0.8, 1];

export function calculate(p: Plan) {
  const heifers = Math.ceil(p.cows * p.heiferRatio);
  const animals = p.cows + heifers;
  const housingM2 = animals * p.housingM2PerCow;

  const feedTonnes = (animals * p.dmPerCowKg * 365) / 1000;
  const fodderAcres = Math.ceil(feedTonnes / Math.max(p.fodderYieldTPerAcre, 0.1));
  const otherLandAcres = Math.ceil(housingM2 / 4047 + (p.landAcres * p.infraLandPct) / 100);
  const landNeeded = fodderAcres + otherLandAcres;
  const landBalance = p.landAcres - landNeeded;
  const landToPurchaseAcres = Math.max(0, -landBalance);
  const storageTonnes = (feedTonnes * p.storageMonths) / 12;

  const cost = {
    land: landToPurchaseAcres * p.landPricePerAcre,
    livestock: animals * p.cowPrice,
    housing: housingM2 * p.housingCostPerM2,
    fodder: fodderAcres * p.fodderCostPerAcre,
    storage: storageTonnes * p.storageCostPerTonne,
    equipment: p.equipment,
    infrastructure: p.infrastructure,
    biogas: p.biogasMaterialsCost + p.biogasLabourCost,
  };
  const startup = Object.values(cost).reduce((a, b) => a + b, 0);

  const revenue = p.cows * (p.inMilkPct / 100) * p.milkLitresPerCow * 305 * p.milkPrice;
  const supplementFeedAnnualCost = p.cows * p.feedSupplementKgPerCowDay * 365 * p.feedSupplementPricePerKg;
  const opex = p.cows * p.operatingCostPerCow + fodderAcres * p.fodderCostPerAcre * 0.5 + p.silageAnnualCost + supplementFeedAnnualCost;
  const profit = revenue - opex;
  const payback = profit > 0 ? startup / profit : null;

  const rows: YearRow[] = [{ year: 0, revenue: 0, costs: startup, net: -startup, cumulative: -startup }];
  for (let y = 1; y <= p.years; y++) {
    const ramp = RAMP[y - 1] ?? 1;
    const rev = revenue * ramp * Math.pow(1 + p.priceGrowthPct / 100, y - 1);
    const c = opex * Math.pow(1 + p.costInflationPct / 100, y - 1);
    const net = rev - c;
    rows.push({ year: y, revenue: rev, costs: c, net, cumulative: rows[y - 1].cumulative + net });
  }
  const npvAt = (r: number) => rows.reduce((s, x) => s + x.net / Math.pow(1 + r, x.year), 0);
  const npv = npvAt(p.discountRate / 100);
  let irr: number | null = null;
  let lo = -0.9, hi = 5;
  if (npvAt(lo) * npvAt(hi) <= 0) {
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      npvAt(lo) * npvAt(mid) <= 0 ? (hi = mid) : (lo = mid);
    }
    irr = (lo + hi) / 2;
  }
  const roi = startup ? ((rows[rows.length - 1].cumulative + startup) / startup) * 100 : 0;

  return {
    heifers, animals, housingM2, feedTonnes, storageTonnes, fodderAcres, otherLandAcres,
    landNeeded, landBalance, landToPurchaseAcres, cost, startup, revenue, opex, profit, payback,
    supplementFeedAnnualCost, rows, npv, irr, roi, withinBudget: startup <= p.budget,
  };
}