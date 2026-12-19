"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { calculate, defaults, presets, type Plan } from "../../lib/agribuild/calc";
import { KAMIS_COUNTIES, type MarketPriceResponse, type MarketPriceSummary } from "../../lib/agribuild/market-prices";
import { recommendPlans } from "../../lib/agribuild/recommendations";

const fmt = (n: number) => Math.round(n).toLocaleString();

const sections = [
  { id: "overview", label: "Overview" },
  { id: "start", label: "Budget + county" },
  { id: "recommendations", label: "Recommendations" },
  { id: "farm", label: "Farm size" },
  { id: "land", label: "Land" },
  { id: "livestock", label: "Livestock" },
  { id: "feed", label: "Feed" },
  { id: "finance", label: "Income" },
  { id: "equipment", label: "Equipment" },
  { id: "results", label: "Cost & profit" },
  { id: "market", label: "Market prices" },
  { id: "site", label: "Site setup" },
  { id: "projection", label: "Projection" },
  { id: "growth", label: "Growth" },
] as const;

function isMarketPriceResponse(value: unknown): value is MarketPriceResponse {
  return typeof value === "object" && value !== null &&
    "prices" in value && Array.isArray(value.prices) &&
    value.prices.every((price) =>
      typeof price === "object" && price !== null && "scope" in price &&
      (price.scope === "county" || price.scope === "national" || price.scope === "none")
    ) &&
    "fetchedAt" in value && typeof value.fetchedAt === "string" &&
    "sourceUrl" in value && typeof value.sourceUrl === "string";
}

function getApiError(value: unknown) {
  return typeof value === "object" && value !== null &&
    "error" in value && typeof value.error === "string"
    ? value.error
    : null;
}

function unitLabel(unit: string | null) {
  if (unit === "kg") return "kg";
  if (unit === "lt") return "litre";
  if (unit === "head") return "head";
  return unit ?? "unit";
}

function Field({ label, value, onChange }: { label: string; value: number | string; onChange: (v: string) => void }) {
  return (
    <label className="mb-1 block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <input
        type={typeof value === "number" ? "number" : "text"}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none transition focus:border-green-700 focus:ring-2 focus:ring-green-700/15"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export default function AgriBuild() {
  const [plan, setPlan] = useState<Plan>(defaults);
  const [loaded, setLoaded] = useState(false);
  const [marketCounty, setMarketCounty] = useState("");
  const [marketData, setMarketData] = useState<MarketPriceResponse | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketError, setMarketError] = useState("");
  const [startBudget, setStartBudget] = useState(String(defaults.budget));
  const [activeSection, setActiveSection] = useState<(typeof sections)[number]["id"]>("overview");
  const [generated, setGenerated] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [recommendationError, setRecommendationError] = useState("");

  useEffect(() => {
    try {
      const s = localStorage.getItem("agribuild") ?? localStorage.getItem("agriplan");
      if (s) setPlan({ ...defaults, ...JSON.parse(s) });
    } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) localStorage.setItem("agribuild", JSON.stringify(plan));
  }, [plan, loaded]);

  const r = useMemo(() => calculate(plan), [plan]);
  const recommendations = useMemo(
    () => generated ? recommendPlans(Number(startBudget), plan) : [],
    [generated, startBudget, plan]
  );
  const ex = useMemo(
    () => calculate({ ...plan, cows: plan.cows + plan.extraCows, equipment: plan.equipment + plan.expansionCapex }),
    [plan]
  );
  const costBreakdown = Object.entries(r.cost).sort(([, a], [, b]) => b - a).slice(0, 4);

  const num = (k: keyof Plan, label: string) => (
    <Field label={label} value={plan[k] as number} onChange={(v) => setPlan({ ...plan, [k]: Number(v) })} />
  );

  async function loadMarketPrices(): Promise<MarketPriceResponse | null> {
    setMarketLoading(true);
    setMarketError("");
    try {
      const query = marketCounty ? `?county=${encodeURIComponent(marketCounty)}` : "";
      const response = await fetch(`/api/agribuild/market-prices${query}`);
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getApiError(payload) ?? `Market data request failed (${response.status}).`);
      }
      if (!isMarketPriceResponse(payload)) {
        throw new Error("The market data service returned an unexpected response.");
      }
      setMarketData(payload);
      return payload;
    } catch (error) {
      setMarketError(error instanceof Error ? error.message : "Could not load market prices.");
      setMarketData(null);
      return null;
    } finally {
      setMarketLoading(false);
    }
  }

  async function generateRecommendations() {
    const budget = Number(startBudget);
    if (!marketCounty) {
      setRecommendationError("Choose a county to base the recommendations and market lookup on.");
      return;
    }
    if (!Number.isFinite(budget) || budget <= 0) {
      setRecommendationError("Enter a budget greater than KES 0.");
      return;
    }

    setGenerating(true);
    setRecommendationError("");
    const prices = await loadMarketPrices();
    const milkPrice = prices?.prices.find((price) => price.applyTo === "milkPrice")?.medianWholesale;
    const cowPrice = prices?.prices.find((price) => price.applyTo === "cowPrice")?.medianWholesale;
    const feedPrice = prices?.prices.find((price) => price.applyTo === "feedSupplementPricePerKg")?.medianWholesale;
    setPlan((current) => ({
      ...current,
      budget,
      ...(milkPrice !== null && milkPrice !== undefined ? { milkPrice } : {}),
      ...(cowPrice !== null && cowPrice !== undefined ? { cowPrice } : {}),
      ...(feedPrice !== null && feedPrice !== undefined ? { feedSupplementPricePerKg: feedPrice } : {}),
    }));
    setGenerated(true);
    setActiveSection("recommendations");
    setGenerating(false);
  }

  function applyMarketPrice(price: MarketPriceSummary) {
    const field = price.applyTo;
    const value = price.medianWholesale;
    if (!field || value === null) return;
    setPlan((current) => ({ ...current, [field]: value }));
  }

  const hasNationalFallback = marketData?.prices.some(
    (price) => price.scope === "national" && price.medianWholesale !== null
  ) ?? false;
  const sectionClass = (id: (typeof sections)[number]["id"]) =>
    activeSection === id
      ? `flex flex-1 flex-col ${id === "overview" ? "gap-2" : "justify-between"}`
      : "hidden";
  const sectionButton = (section: (typeof sections)[number], variant: "sidebar" | "horizontal") => {
    const active = activeSection === section.id;
    const size = variant === "sidebar"
      ? "w-full justify-start gap-1.5 rounded-lg px-1.5 py-2 text-left sm:gap-2 sm:px-3"
      : "shrink-0 rounded-lg px-4 py-2";
    const color = active
      ? "bg-green-800 text-white"
      : variant === "sidebar"
        ? "text-slate-700 hover:bg-green-50"
        : "border border-slate-300 bg-white text-slate-700 hover:bg-green-50";

    return (
      <button
        key={section.id}
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={() => setActiveSection(section.id)}
        className={`flex items-center text-[10px] font-semibold transition sm:text-sm ${size} ${color}`}
      >
        <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${active ? "bg-[#bcf920]" : "bg-slate-400"}`} />
        {section.label}
      </button>
    );
  };
  const isCalculatorSection = ["farm", "land", "livestock", "feed", "finance", "equipment", "results"].includes(activeSection);

  return (
    <div className="agribuild-theme min-h-screen bg-[#f0f1e4] text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-row">
        <aside className="sticky top-0 hidden h-screen w-28 shrink-0 flex-col border-r border-slate-200 bg-[#f8f7ed] px-1.5 py-3 min-[420px]:flex sm:w-36 sm:px-2.5 md:w-44">
          <div className="flex items-center gap-2 border-b border-slate-200 px-1 pb-3 sm:gap-3 sm:px-2 sm:pb-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-800 text-xs font-bold text-white sm:h-10 sm:w-10 sm:rounded-xl sm:text-sm">AB</span>
            <div>
              <p className="text-xs font-bold text-slate-950 sm:text-sm">AgriBuild</p>
              <p className="hidden text-[10px] text-slate-500 sm:block">Dairy farm planner</p>
            </div>
          </div>
          <nav aria-label="Farm plan sections" className="mt-4 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
            {sections.map((section) => sectionButton(section, "sidebar"))}
          </nav>
          <Link href="/" className="mt-3 rounded-lg border border-slate-200 px-1.5 py-2 text-center text-[10px] font-medium text-slate-700 transition hover:bg-green-50 sm:px-3 sm:text-sm">
            <span className="sm:hidden">Home</span>
            <span className="hidden sm:inline">Back to home</span>
          </Link>
        </aside>
        <div className="flex w-full max-w-7xl min-w-0 flex-1 flex-col px-3 py-0 sm:px-6 md:px-4 md:py-3">
        <header className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-slate-950">{activeSection === "overview" ? "Good morning, farmer." : "Farm planning workspace"}</p>
            <h1 className="mt-0.5 text-base font-bold tracking-tight text-slate-950">{activeSection === "overview" ? "Your dairy farm overview" : plan.name || "Your farm plan"}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setActiveSection("start")} className="rounded-lg bg-green-800 px-3 py-2 text-sm font-semibold text-white transition hover:bg-green-900">
              + New
            </button>
            <button onClick={() => window.print()} className={`${activeSection === "overview" ? "hidden" : "block"} rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50`}>
              Print farm plan
            </button>
            <button onClick={() => setPlan(defaults)} className={`${activeSection === "overview" ? "hidden" : "block"} rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50`}>
              Reset plan
            </button>
          </div>
        </header>

        <div aria-label="Farm plan summary" className={`${activeSection === "overview" ? "hidden" : "flex"} no-scrollbar mb-1 flex-nowrap items-center gap-x-4 overflow-x-auto whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700`}>
          <span><b>Startup</b> {fmt(r.startup)} KES ({r.withinBudget ? "within budget" : `over by ${fmt(r.startup - plan.budget)}`})</span>
          <span><b>Land</b> {r.landNeeded}/{plan.landAcres} acres</span>
          <span><b>Annual profit</b> {fmt(r.profit)} KES</span>
          <span><b>Payback</b> {r.payback ? `${r.payback.toFixed(1)} years` : "n/a"}</span>
        </div>

        {activeSection === "overview" && (
          <div aria-label="Farm plan status" className="mb-1 grid grid-cols-2 gap-1.5 lg:grid-cols-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2">
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${r.withinBudget ? "bg-green-700" : "bg-amber-600"}`} />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800">{r.withinBudget ? "Budget on track" : "Budget needs review"}</p>
                <p className="truncate text-[11px] text-slate-500">{r.withinBudget ? "Startup estimate fits" : `KES ${fmt(r.startup - plan.budget)} over budget`}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2">
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${r.landBalance >= 0 ? "bg-green-700" : "bg-amber-600"}`} />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800">{r.landBalance >= 0 ? "Land estimate covered" : "Land needed"}</p>
                <p className="truncate text-[11px] text-slate-500">{r.landBalance >= 0 ? `${r.landBalance} acres available` : `${-r.landBalance} acres short`}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2">
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${marketData ? "bg-green-700" : marketError ? "bg-amber-600" : "bg-slate-400"}`} />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800">{marketCounty ? marketCounty.replace(/-/g, " ") : "County & market"}</p>
                <p className="truncate text-[11px] text-slate-500">{marketData ? "Prices checked" : marketError ? "Lookup unavailable" : "Select county to begin"}</p>
              </div>
            </div>
          </div>
        )}

        <nav aria-label="Farm plan sections" className="no-scrollbar mb-1 flex gap-1.5 overflow-x-auto whitespace-nowrap pb-1 min-[420px]:hidden">
          {sections.map((section) => sectionButton(section, "horizontal"))}
        </nav>

        <section className={`${sectionClass("overview")} gap-2`}>
          <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-4">
            <article className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 shadow-sm">
              <p className="truncate text-[11px] font-medium text-slate-600">Startup investment</p>
              <p className="mt-0.5 truncate text-sm font-bold text-slate-950">KES {fmt(r.startup)}</p>
              <p className={`truncate text-[10px] ${r.withinBudget ? "text-green-800" : "text-amber-800"}`}>{r.withinBudget ? "Within budget" : "Over budget"}</p>
            </article>
            <article className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 shadow-sm">
              <p className="truncate text-[11px] font-medium text-slate-600">Milking herd</p>
              <p className="mt-0.5 truncate text-sm font-bold text-slate-950">{plan.cows} cows</p>
              <p className="truncate text-[10px] text-slate-500">{r.animals} animals overall</p>
            </article>
            <article className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 shadow-sm">
              <p className="truncate text-[11px] font-medium text-slate-600">Land required</p>
              <p className="mt-0.5 truncate text-sm font-bold text-slate-950">{r.landNeeded} acres</p>
              <p className="truncate text-[10px] text-slate-500">{r.fodderAcres} for fodder</p>
            </article>
            <article className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 shadow-sm">
              <p className="truncate text-[11px] font-medium text-slate-600">Annual profit</p>
              <p className="mt-0.5 truncate text-sm font-bold text-slate-950">KES {fmt(r.profit)}</p>
              <p className="truncate text-[10px] text-slate-500">{r.payback ? `${r.payback.toFixed(1)} year payback` : "Payback unavailable"}</p>
            </article>
          </div>

          <div className="grid min-h-0 gap-1.5 md:grid-cols-[1.65fr_1fr]">
            <article className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-950">Farm space plan</h2>
                <span className="text-[10px] text-slate-500">Illustrative · not a parcel survey</span>
              </div>
              <div className="mt-2 grid h-36 grid-cols-4 grid-rows-2 gap-1.5 md:h-48 lg:h-56">
                <div className="col-span-2 row-span-2 flex flex-col justify-between rounded-md border border-green-200 bg-green-100 p-2">
                  <span className="text-[10px] font-medium text-green-900">Fodder production</span>
                  <span className="text-lg font-bold text-green-950">{r.fodderAcres} acres</span>
                  <span className="text-[10px] text-green-800">Annual feed demand</span>
                </div>
                <div className="col-span-2 flex flex-col justify-between rounded-md border border-amber-200 bg-amber-50 p-2">
                  <span className="text-[10px] font-medium text-amber-900">Housing & infrastructure</span>
                  <span className="text-sm font-bold text-amber-950">{r.otherLandAcres} acres planned</span>
                </div>
                <div className={`col-span-2 flex flex-col justify-between rounded-md border p-2 ${r.landBalance >= 0 ? "border-slate-200 bg-slate-50" : "border-red-200 bg-red-50"}`}>
                  <span className="text-[10px] font-medium text-slate-600">{r.landBalance >= 0 ? "Land reserve" : "Additional land to source"}</span>
                  <span className="text-sm font-bold text-slate-950">{r.landBalance >= 0 ? `${r.landBalance} acres` : `${-r.landBalance} acres`}</span>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                <span>Available land: {plan.landAcres} acres · Required: {r.landNeeded} acres</span>
                <button type="button" onClick={() => setActiveSection("land")} className="font-semibold text-green-800 hover:underline">Edit land plan</button>
              </div>
            </article>

            <article className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-950">Planning activity</h2>
                <span className="text-[10px] text-slate-500">Input-based checks</span>
              </div>
              <ul className="mt-1 divide-y divide-slate-100">
                <li className="flex items-center gap-2 py-1.5">
                  <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${marketCounty ? "bg-green-700" : "bg-amber-600"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">{marketCounty ? `${marketCounty.replace(/-/g, " ")} selected` : "Select a starting county"}</p>
                    <p className="truncate text-[10px] text-slate-500">{marketCounty ? (marketData ? "Market reports available" : "County price lookup not run") : "Needed for local recommendations"}</p>
                  </div>
                  {!marketCounty && <button type="button" onClick={() => setActiveSection("start")} className="text-[10px] font-semibold text-green-800">Set</button>}
                </li>
                <li className="flex items-center gap-2 py-1.5">
                  <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${r.landBalance >= 0 ? "bg-green-700" : "bg-amber-600"}`} />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">{r.landBalance >= 0 ? "Land estimate covered" : `${-r.landBalance} acres still needed`}</p>
                    <p className="truncate text-[10px] text-slate-500">{r.landNeeded} acres required for this herd</p>
                  </div>
                </li>
                <li className="flex items-center gap-2 py-1.5">
                  <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${r.withinBudget ? "bg-green-700" : "bg-amber-600"}`} />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">{r.withinBudget ? "Startup within budget" : "Startup over budget"}</p>
                    <p className="truncate text-[10px] text-slate-500">{r.withinBudget ? `KES ${fmt(plan.budget - r.startup)} remains` : `KES ${fmt(r.startup - plan.budget)} above budget`}</p>
                  </div>
                </li>
              </ul>
              <button
                type="button"
                onClick={() => marketCounty ? void generateRecommendations() : setActiveSection("start")}
                disabled={generating || marketLoading}
                className="mt-1 w-full rounded-md bg-green-800 px-2 py-1.5 text-xs font-semibold text-white transition hover:bg-green-900 disabled:cursor-wait disabled:opacity-60"
              >
                {generating || marketLoading ? "Checking county prices..." : "Compare recommended plans"}
              </button>
            </article>
          </div>

          <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-3">
            <article className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm">
              <h3 className="text-xs font-bold text-slate-950">Feed plan</h3>
              <p className="mt-1 text-xs text-slate-600">{fmt(r.feedTonnes)} tonnes needed yearly</p>
              <p className="mt-1 text-xs text-slate-600">{r.fodderAcres} fodder acres · {fmt(r.storageTonnes)} tonnes storage</p>
              <button type="button" onClick={() => setActiveSection("feed")} className="mt-1 text-[10px] font-semibold text-green-800 hover:underline">Edit feed assumptions</button>
            </article>
            <article className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm">
              <h3 className="text-xs font-bold text-slate-950">Largest startup costs</h3>
              <div className="mt-1 space-y-1">
                {costBreakdown.slice(0, 2).map(([category, amount]) => (
                  <div key={category} className="flex justify-between gap-1 text-[10px]">
                    <span className="capitalize text-slate-600">{category}</span>
                    <span className="font-semibold text-slate-800">KES {fmt(amount)}</span>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => setActiveSection("results")} className="mt-1 text-[10px] font-semibold text-green-800 hover:underline">View all costs</button>
            </article>
            <article className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-sm">
              <h3 className="text-xs font-bold text-slate-950">Income outlook</h3>
              <p className="mt-1 text-xs text-slate-600">Revenue KES {fmt(r.revenue)}</p>
              <p className="mt-1 text-xs text-slate-600">Operating costs KES {fmt(r.opex)}</p>
              <p className="mt-1 text-[10px] font-semibold text-green-800">{r.payback ? `${r.payback.toFixed(1)} years to pay back` : "Payback unavailable"}</p>
            </article>
          </div>
        </section>

        <section className={`${sectionClass("start")} rounded-2xl border border-green-200 bg-white p-4 shadow-sm`}>
          <div className="max-w-3xl">
            <p className="text-sm font-medium text-green-800">Start with two details</p>
            <h2 className="mt-1 text-xl font-bold text-slate-950">Enter your budget and county</h2>
            <p className="mt-1 text-sm text-slate-600">AgriBuild checks recent KAMIS prices, then compares three dairy herd sizes.</p>
          </div>
          <div className="mt-3 grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <label className="block text-sm font-medium text-slate-700">
              County to start in
              <select
                aria-label="County for recommendations"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                value={marketCounty}
                onChange={(event) => {
                  setMarketCounty(event.target.value);
                  setGenerated(false);
                  setActiveSection("start");
                  setMarketData(null);
                  setMarketError("");
                }}
              >
                <option value="">Choose a county</option>
                {KAMIS_COUNTIES.map((county) => <option key={county} value={county}>{county.replace(/-/g, " ")}</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Total investment budget (KES)
              <input
                aria-label="Total investment budget in KES"
                type="number"
                min="1"
                step="any"
                inputMode="numeric"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                value={startBudget}
                onChange={(event) => setStartBudget(event.target.value)}
              />
            </label>
            <button
              type="button"
              onClick={() => void generateRecommendations()}
              disabled={generating || marketLoading}
              className="col-span-2 rounded-lg bg-green-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-900 disabled:cursor-wait disabled:opacity-60 sm:col-span-1"
            >
              {generating || marketLoading ? "Checking county prices..." : "Recommend my plans"}
            </button>
          </div>
          {recommendationError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{recommendationError}</p>}

        </section>

        <section className={`${sectionClass("recommendations")} rounded-2xl border border-slate-200 bg-white p-3 shadow-sm`}>
          {generated ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-bold text-slate-950">Plans for {marketCounty.replace(/-/g, " ")}</h2>
                <p className="text-sm text-slate-600">Budget: KES {fmt(Number(startBudget))}</p>
              </div>
              {marketError && <p role="status" className="mt-1 text-sm text-amber-800">Market lookup unavailable; saved price assumptions were used.</p>}
              {!marketError && marketData && !marketData.prices.some((price) => price.applyTo && price.medianWholesale !== null) && (
                <p role="status" className="mt-1 text-sm text-amber-800">No matching KAMIS prices found; saved price assumptions were used.</p>
              )}
              {!marketError && hasNationalFallback && (
                <p role="status" className="mt-1 text-sm text-blue-800">No county report for some items; those estimates use national KAMIS prices.</p>
              )}
              {recommendations.length ? (
                <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
                  {recommendations.map((item) => (
                    <article key={item.id} className="min-w-[300px] flex-1 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-bold text-slate-950">{item.name}</h3>
                        <span className="shrink-0 rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-900">
                          {item.reservePct}% buffer
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{item.note}</p>
                      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                        <div><dt className="text-xs text-slate-600">Milking cows</dt><dd className="text-sm font-semibold">{item.plan.cows}</dd></div>
                        <div><dt className="text-xs text-slate-600">Land needed</dt><dd className="text-sm font-semibold">{item.results.landNeeded} acres</dd></div>
                        <div><dt className="text-xs text-slate-600">Setup estimate</dt><dd className="text-sm font-semibold">KES {fmt(item.results.startup)}</dd></div>
                        <div><dt className="text-xs text-slate-600">Budget remaining*</dt><dd className="text-sm font-semibold">KES {fmt(item.reserveKes)}</dd></div>
                        <div><dt className="text-xs text-slate-600">Annual profit</dt><dd className={`text-sm font-semibold ${item.results.profit >= 0 ? "text-green-800" : "text-amber-800"}`}>KES {fmt(item.results.profit)}</dd></div>
                      </dl>
                      <button
                        type="button"
                        onClick={() => setPlan(item.plan)}
                        className="mt-2 w-full rounded-lg border border-green-800/30 bg-white px-3 py-1.5 text-sm font-semibold text-green-900 transition hover:bg-green-50"
                      >
                        Use this plan
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
                  This budget is below the minimum startup estimate. Try a higher budget or adjust costs.
                </p>
              )}
              <p className="mt-1 text-xs leading-snug text-amber-900">
                *Estimates exclude land purchase or lease; verify local costs with suppliers before investing.
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-600">Enter your budget and county in the first tab to generate recommendations.</p>
          )}
        </section>

        <main className={`${isCalculatorSection ? "flex flex-1 flex-col" : "hidden"} mt-0`}>
          <div className="flex flex-1 flex-col">
            <section className={`${sectionClass("farm")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
              <h2 className="text-xl font-bold text-slate-950">Farm size and budget</h2>
              <p className="mt-1 text-sm text-slate-600">Choose a starting scale or enter your own farm figures.</p>
              <div className="mt-2">
                <span className="mb-1 block text-sm font-medium text-slate-700">Quick start</span>
                {Object.keys(presets).map((k) => (
                  <button key={k} onClick={() => setPlan({ ...plan, ...presets[k] })} className="mr-1 mb-1 rounded-lg border border-green-800/25 bg-green-50 px-3 py-1.5 text-xs font-medium text-green-900 transition hover:bg-green-100">
                    {k}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-x-3 md:grid-cols-4">
                <div className="md:col-span-2">
                  <Field label="Farm name" value={plan.name} onChange={(v) => setPlan({ ...plan, name: v })} />
                </div>
                {num("landAcres", "Land available (acres)")}
                {num("budget", "Investment budget")}
                {num("cows", "Target milking cows")}
              </div>
            </section>

            <section className={`${sectionClass("land")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
              <h2 className="text-xl font-bold text-slate-950">Land and infrastructure</h2>
              <p className="mt-1 text-sm text-slate-600">
                Land required: <b>{r.landNeeded} acres</b> ({r.fodderAcres} fodder + {r.otherLandAcres} housing and infrastructure).
                {r.landBalance < 0 ? ` You are ${-r.landBalance} acres short.` : ` ${r.landBalance} acres remain.`}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-x-3 md:grid-cols-3">
                {num("infraLandPct", "Land reserved for roads, water, other (%)")}
                {num("infrastructure", "Roads, water, fencing cost")}
                {num("landPricePerAcre", "Local land price per acre")}
              </div>
              <p className="mt-1 text-sm text-slate-500">Land purchase cost is added only when your land is below the calculated requirement.</p>
              {marketCounty && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(`land for sale ${marketCounty.replace(/-/g, " ")} Kenya farming site:jiji.co.ke OR site:property24.co.ke`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Search sale listings
                  </a>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(`farm land for lease ${marketCounty.replace(/-/g, " ")} Kenya`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Search lease listings
                  </a>
                  <span className="text-slate-500">External listings are unverified.</span>
                </div>
              )}
            </section>

            <section className={`${sectionClass("livestock")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
              <h2 className="text-xl font-bold text-slate-950">Livestock and housing</h2>
              <p className="mt-1 text-sm text-slate-600">
                {r.animals} animals total: {plan.cows} cows and {r.heifers} heifers, with {fmt(r.housingM2)} m² of housing.
              </p>
              <div className="mt-2 grid grid-cols-2 min-[520px]:grid-cols-4 gap-x-3">
                {num("heiferRatio", "Heifers per cow")}
                {num("housingM2PerCow", "Housing area per animal (m²)")}
                {num("housingCostPerM2", "Housing cost per m²")}
                {num("cowPrice", "Price per animal")}
              </div>
            </section>

            <section className={`${sectionClass("feed")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
              <h2 className="text-xl font-bold text-slate-950">Feed, fodder and storage</h2>
              <p className="mt-1 text-sm text-slate-600">
                Annual feed: {fmt(r.feedTonnes)} tonnes; storage: {fmt(r.storageTonnes)} tonnes; fodder: {r.fodderAcres} acres.
              </p>
              <div className="mt-2 grid grid-cols-2 gap-x-3 min-[520px]:grid-cols-4">
                {num("dmPerCowKg", "Daily dry matter per animal (kg)")}
                {num("fodderYieldTPerAcre", "Fodder yield per acre/year (tonnes)")}
                {num("fodderCostPerAcre", "Fodder cost per acre")}
                {num("storageMonths", "Feed storage months")}
                {num("storageCostPerTonne", "Storage cost per tonne")}
                {num("feedSupplementKgPerCowDay", "Feed per cow/day (kg)")}
                {num("feedSupplementPricePerKg", "Feed price per kg")}
                {num("silageAnnualCost", "Annual silage budget")}
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Use a KAMIS or local quote. Don&apos;t count annual feed and silage again as operating costs.
              </p>
            </section>

            <section className={`${sectionClass("finance")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
              <h2 className="text-xl font-bold text-slate-950">Milk income and financial assumptions</h2>
              <p className="mt-1 text-sm text-slate-600">These figures drive the annual profit and investment projections.</p>
              <div className="mt-2 grid grid-cols-2 gap-x-3 md:grid-cols-4">
                {num("milkLitresPerCow", "Litres per cow per day")}
                {num("milkPrice", "Milk price per litre")}
                {num("inMilkPct", "Cows in milk (%)")}
                {num("operatingCostPerCow", "Operating cost per cow per year")}
                {num("priceGrowthPct", "Milk price growth (%/yr)")}
                {num("costInflationPct", "Cost inflation (%/yr)")}
                {num("discountRate", "Discount rate (%)")}
                {num("years", "Projection years")}
              </div>
            </section>

            <section className={`${sectionClass("equipment")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
              <h2 className="text-xl font-bold text-slate-950">Equipment and future growth</h2>
              <p className="mt-1 text-sm text-slate-600">Include equipment, biogas construction quotes, and compare the estimated effect of adding more cows.</p>
              <div className="mt-2 grid grid-cols-2 gap-x-3 md:grid-cols-4">
                {num("equipment", "Equipment cost")}
                {num("biogasMaterialsCost", "Biogas materials quote")}
                {num("biogasLabourCost", "Biogas installation/labour quote")}
                {num("extraCows", "Additional cows")}
                {num("expansionCapex", "Additional expansion costs")}
              </div>
              <p className="mt-1 text-sm text-slate-500">Use a local installer quote; biogas material prices are not included in the live market feed.</p>
            </section>
          </div>

          <aside className={`${activeSection === "results" ? "flex flex-1" : "hidden"} no-scrollbar gap-2 overflow-x-auto`}>
            <section className="min-w-[270px] flex-1 rounded-2xl bg-green-900 p-4 text-white shadow-sm">
              <p className="text-sm font-medium text-green-100">Combined startup cost</p>
              <p className="mt-1 text-2xl font-bold">{fmt(r.startup)}</p>
              <p className={`mt-1 text-xs font-medium ${r.withinBudget ? "text-green-200" : "text-amber-200"}`}>
                {r.withinBudget ? `Within budget of ${fmt(plan.budget)}` : `Over budget by ${fmt(r.startup - plan.budget)}`}
              </p>
            </section>

            <section className="min-w-[260px] flex-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <h2 className="text-lg font-bold text-slate-950">Combined cost breakdown</h2>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-sm">
                  <tbody>
                    {Object.entries(r.cost).map(([k, v]) => (
                      <tr key={k} className="border-b border-slate-100">
                        <td className="py-0.5 capitalize text-slate-600">{k}</td>
                        <td className="py-0.5 text-right font-medium text-slate-900">{fmt(v)}</td>
                      </tr>
                    ))}
                    <tr className="font-bold text-slate-950">
                      <td className="py-1">Total startup cost</td>
                      <td className="py-1 text-right">{fmt(r.startup)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="min-w-[240px] flex-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <h2 className="text-xl font-bold text-slate-950">Estimated farm outlook</h2>
              <dl className="mt-2 divide-y divide-slate-100 text-sm">
                <div className="flex justify-between gap-3 py-1.5"><dt className="text-slate-600">Annual revenue</dt><dd className="font-semibold">{fmt(r.revenue)}</dd></div>
                <div className="flex justify-between gap-3 py-1.5"><dt className="text-slate-600">Supplemental feed</dt><dd className="font-semibold">{fmt(r.supplementFeedAnnualCost)}</dd></div>
                <div className="flex justify-between gap-3 py-1.5"><dt className="text-slate-600">Annual operating cost</dt><dd className="font-semibold">{fmt(r.opex)}</dd></div>
                <div className="flex justify-between gap-3 py-1.5"><dt className="text-slate-600">Annual profit</dt><dd className="font-semibold">{fmt(r.profit)}</dd></div>
                <div className="flex justify-between gap-3 py-1.5"><dt className="text-slate-600">Payback period</dt><dd className="font-semibold">{r.payback ? `${r.payback.toFixed(1)} years` : "n/a"}</dd></div>
                <div className="flex justify-between gap-3 py-1.5"><dt className="text-slate-600">Net present value</dt><dd className="font-semibold">{fmt(r.npv)}</dd></div>
                <div className="flex justify-between gap-3 py-1.5"><dt className="text-slate-600">Internal return</dt><dd className="font-semibold">{r.irr === null ? "n/a" : `${(r.irr * 100).toFixed(1)}%`}</dd></div>
              </dl>
            </section>
          </aside>
        </main>

        <section className={`${sectionClass("market")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-950">Current Kenyan market prices</h2>
              <p className="mt-1 text-sm text-slate-600">
                Wholesale and retail reports from KAMIS over the last 90 days{marketCounty ? `, prioritizing ${marketCounty.replace(/-/g, " ")}` : ""}. Missing county reports fall back to national data and are labeled.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <button
                onClick={() => void loadMarketPrices()}
                disabled={marketLoading}
                className="rounded-lg bg-green-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-900 disabled:cursor-wait disabled:opacity-60"
              >
                {marketLoading ? "Fetching prices..." : "Fetch latest prices"}
              </button>
            </div>
          </div>

          {marketError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{marketError}</p>}
          {marketData && (
            <p className="mt-4 text-sm text-slate-500">
              Reports dated {marketData.rangeStart} to {marketData.rangeEnd}; fetched {new Date(marketData.fetchedAt).toLocaleString()}.
              {" "}<a href={marketData.sourceUrl} target="_blank" rel="noreferrer" className="font-medium text-green-800 underline">View KAMIS source</a>.
            </p>
          )}

          {marketData && (
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
              {marketData.prices.map((price) => (
                <article key={price.productId} className="min-w-[260px] flex-1 rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{price.name}</h3>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${price.scope === "county" ? "bg-green-100 text-green-900" : price.scope === "national" ? "bg-blue-100 text-blue-900" : "bg-slate-100 text-slate-600"}`}>
                      {price.scope === "county" ? "County reports" : price.scope === "national" ? "National fallback" : "No recent reports"}
                    </span>
                  </div>
                  {price.medianWholesale !== null ? (
                    <>
                      <p className="mt-2 text-xl font-bold text-green-900">
                        KES {fmt(price.medianWholesale)} / {unitLabel(price.unit)}
                      </p>
                      {price.minWholesale !== null && price.maxWholesale !== null && (
                        <p className="text-sm text-slate-500">
                          Recent wholesale range: KES {fmt(price.minWholesale)}-{fmt(price.maxWholesale)} / {unitLabel(price.unit)}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">No recent wholesale reports for this product.</p>
                  )}
                  <p className="mt-2 text-sm text-slate-500">
                    {price.observations} market reports{price.latestDate ? ` | latest ${price.latestDate}` : ""}
                    {price.medianRetail !== null ? ` | retail median KES ${fmt(price.medianRetail)} / ${unitLabel(price.unit)}` : ""}
                  </p>
                  {price.applyTo && price.medianWholesale !== null ? (
                    <button onClick={() => applyMarketPrice(price)} className="mt-3 rounded-lg border border-green-800/30 px-4 py-2.5 text-sm font-semibold text-green-900 transition hover:bg-green-50">
                      Use median as {price.applyTo === "milkPrice" ? "milk price" : price.applyTo === "cowPrice" ? "price per animal" : "feed price per kg"}
                    </button>
                  ) : (
                    <p className="mt-3 text-sm text-slate-500">Reference only; check the unit and local grade before using.</p>
                  )}
                </article>
              ))}
            </div>
          )}

          {!marketData && !marketLoading && !marketError && (
            <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-900">
              Fetch the latest market reports to view current prices. Kenya-wide values summarize reporting markets, not every seller.
            </p>
          )}
          <p className="mt-4 text-sm text-slate-500">
            KAMIS does not provide verified live prices for land, fodder establishment, silage, or biogas materials. Enter local quotations in the calculator; those values are not guessed or auto-filled.
          </p>
        </section>

        <section className={`${sectionClass("site")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
          <h2 className="text-xl font-bold text-slate-950">Farm needs and site setup checklist</h2>
          <p className="mt-1 text-sm text-slate-600">Calculated from your herd size and editable feed, land, and housing assumptions.</p>
          <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
            <div className="min-w-[210px] flex-1 rounded-xl bg-green-50 p-3"><p className="text-sm text-slate-600">Land to plan for</p><p className="mt-1 text-base font-bold text-slate-950">{r.landNeeded} acres total</p><p className="text-sm text-slate-600">{r.landToPurchaseAcres} acres to source</p></div>
            <div className="min-w-[210px] flex-1 rounded-xl bg-green-50 p-3"><p className="text-sm text-slate-600">Housing</p><p className="mt-1 text-base font-bold text-slate-950">{fmt(r.housingM2)} m²</p><p className="text-sm text-slate-600">For {r.animals} animals</p></div>
            <div className="min-w-[210px] flex-1 rounded-xl bg-green-50 p-3"><p className="text-sm text-slate-600">Annual feed need</p><p className="mt-1 text-base font-bold text-slate-950">{fmt(r.feedTonnes)} tonnes</p><p className="text-sm text-slate-600">{r.fodderAcres} fodder acres</p></div>
            <div className="min-w-[210px] flex-1 rounded-xl bg-green-50 p-3"><p className="text-sm text-slate-600">Feed storage</p><p className="mt-1 text-base font-bold text-slate-950">{fmt(r.storageTonnes)} tonnes</p><p className="text-sm text-slate-600">{plan.storageMonths} months</p></div>
          </div>
          <ul className="no-scrollbar mt-2 flex gap-2 overflow-x-auto text-sm text-slate-700">
            <li className="min-w-[220px] rounded-lg border border-slate-200 p-3">Secure clean water and a site with good drainage.</li>
            <li className="min-w-[220px] rounded-lg border border-slate-200 p-3">Plan access for feed, milk collection, vets, and manure removal.</li>
            <li className="min-w-[220px] rounded-lg border border-slate-200 p-3">Protect feed and silage from rain, pests, and contamination.</li>
            <li className="min-w-[220px] rounded-lg border border-slate-200 p-3">Get qualified advice on manure handling and biogas safety.</li>
          </ul>
          <p className="mt-2 text-xs text-slate-500">Planning guide only, not a parcel survey or engineering design. Confirm local soil, water, climate, and quotations.</p>
        </section>

        <section className={`${sectionClass("projection")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
          <h2 className="text-xl font-bold text-slate-950">Year-by-year projection</h2>
          <p className="mt-1 text-sm text-slate-600">Revenue, costs, and cumulative cash flow using the assumptions above.</p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2">Measure</th>
                  {r.rows.map((row) => <th key={row.year} className="px-2 py-2">{row.year === 0 ? "Setup" : `Year ${row.year}`}</th>)}
                </tr>
              </thead>
              <tbody>
                {[
                  { label: "Revenue", values: r.rows.map((row) => row.revenue) },
                  { label: "Costs", values: r.rows.map((row) => row.costs) },
                  { label: "Net", values: r.rows.map((row) => row.net) },
                  { label: "Cumulative", values: r.rows.map((row) => row.cumulative) },
                ].map((metric) => (
                  <tr key={metric.label} className="border-b border-slate-100">
                    <th className="py-2 text-left font-medium text-slate-600">{metric.label}</th>
                    {metric.values.map((value, index) => (
                      <td key={index} className="px-2 py-2">{fmt(value)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={`${sectionClass("growth")} rounded-2xl border border-slate-200 bg-white p-4 shadow-sm`}>
          <h2 className="text-xl font-bold text-slate-950">Growth comparison</h2>
          <p className="mt-1 text-sm text-slate-600">Compare your current plan with the additional cows and investment entered above.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead><tr className="border-b border-slate-200 text-left text-slate-500"><th className="py-2"></th><th>Current plan</th><th>After growth</th></tr></thead>
              <tbody>
                <tr className="border-b border-slate-100"><td className="py-2">Milking cows</td><td>{plan.cows}</td><td>{plan.cows + plan.extraCows}</td></tr>
                <tr className="border-b border-slate-100"><td className="py-2">Combined startup cost</td><td>{fmt(r.startup)}</td><td>{fmt(ex.startup)}</td></tr>
                <tr className="border-b border-slate-100"><td className="py-2">Land required</td><td>{r.landNeeded} acres</td><td>{ex.landNeeded} acres {ex.landBalance < 0 ? `(${ -ex.landBalance} short)` : ""}</td></tr>
                <tr className="border-b border-slate-100"><td className="py-2">Annual profit</td><td>{fmt(r.profit)}</td><td>{fmt(ex.profit)}</td></tr>
                <tr><td className="py-2">Payback period</td><td>{r.payback ? `${r.payback.toFixed(1)} years` : "n/a"}</td><td>{ex.payback ? `${ex.payback.toFixed(1)} years` : "n/a"}</td></tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
      </div>
    </div>
  );
}