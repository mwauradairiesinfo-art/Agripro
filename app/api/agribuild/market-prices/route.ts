import { KAMIS_COUNTIES, KAMIS_PRODUCTS, type MarketPriceSummary } from "../../../../lib/agribuild/market-prices";

const SOURCE_URL = "https://kamis.kilimo.go.ke/site/market_search";
const DAY_MS = 24 * 60 * 60 * 1000;
const MARKET_WINDOW_DAYS = 90;

type KAMISRecord = {
  unit: string;
  wholesale: number | null;
  retail: number | null;
  date: string;
};

function kenyaDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function cleanHtml(value: string) {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function parsePrice(value: string) {
  const match = value.match(/([\d,]+(?:\.\d+)?)\s*\/\s*([a-z]+)/i);
  if (!match) return null;

  const amount = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(amount) ? { amount, unit: match[2].toLowerCase() } : null;
}

function parseRecords(html: string, productName: string, rangeStart: string, rangeEnd: string) {
  const expectedCommodity = normalize(productName);
  const records: KAMISRecord[] = [];

  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((cell) => cleanHtml(cell[1]));
    if (cells.length < 10 || normalize(cells[1]) !== expectedCommodity) continue;

    const market = cells[0].toLowerCase();
    const county = cells[8].toLowerCase();
    const date = cells[9];
    if (!market || market.includes("test") || county === "test" || date < rangeStart || date > rangeEnd) continue;

    const wholesale = parsePrice(cells[5]);
    const retail = parsePrice(cells[6]);
    const unit = wholesale?.unit ?? retail?.unit;
    if (!unit) continue;

    records.push({
      unit,
      wholesale: wholesale?.unit === unit ? wholesale.amount : null,
      retail: retail?.unit === unit ? retail.amount : null,
      date,
    });
  }

  return records;
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

async function fetchProductPrices(productId: string, productName: string, county: string | null, rangeStart: string, rangeEnd: string) {
  const url = new URL(SOURCE_URL);
  url.searchParams.append("product[]", productId);
  if (county) url.searchParams.append("county[]", county);
  url.searchParams.set("start", rangeStart);
  url.searchParams.set("end", rangeEnd);
  url.searchParams.set("per_page", "500");

  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "text/html" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`KAMIS returned HTTP ${response.status} for ${productName}.`);

  const html = await response.text();
  return parseRecords(html, productName, rangeStart, rangeEnd);
}

function summarize(
  product: (typeof KAMIS_PRODUCTS)[number],
  records: KAMISRecord[],
  scope: MarketPriceSummary["scope"],
): MarketPriceSummary {
  const unitCounts = new Map<string, number>();
  for (const record of records) unitCounts.set(record.unit, (unitCounts.get(record.unit) ?? 0) + 1);
  const unit = [...unitCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const selected = unit ? records.filter((record) => record.unit === unit) : [];
  const wholesale = selected.flatMap((record) => record.wholesale === null ? [] : [record.wholesale]);
  const retail = selected.flatMap((record) => record.retail === null ? [] : [record.retail]);
  const applyTo =
    (product.applyTo === "milkPrice" && unit === "lt") ||
    (product.applyTo === "cowPrice" && unit === "head") ||
    (product.applyTo === "feedSupplementPricePerKg" && unit === "kg")
      ? product.applyTo
      : null;

  return {
    productId: product.id,
    name: product.name,
    scope,
    applyTo,
    unit,
    observations: selected.length,
    medianWholesale: median(wholesale),
    minWholesale: wholesale.length ? Math.min(...wholesale) : null,
    maxWholesale: wholesale.length ? Math.max(...wholesale) : null,
    medianRetail: median(retail),
    latestDate: selected.map((record) => record.date).sort().at(-1) ?? null,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedCounty = url.searchParams.get("county");
  const county = requestedCounty
    ? KAMIS_COUNTIES.find((name) => name.toLowerCase() === requestedCounty.toLowerCase())
    : null;

  if (requestedCounty && !county) {
    return Response.json({ error: "Select a valid Kenyan county or leave the filter on Kenya-wide." }, { status: 400 });
  }

  const now = new Date();
  const rangeEnd = kenyaDate(now);
  const rangeStart = kenyaDate(new Date(now.getTime() - (MARKET_WINDOW_DAYS - 1) * DAY_MS));

  try {
    const productRecords = await Promise.all(
      KAMIS_PRODUCTS.map(async (product) => {
        const countyRecords = await fetchProductPrices(product.id, product.name, county ?? null, rangeStart, rangeEnd);
        if (!county) return { product, records: countyRecords, scope: countyRecords.length ? "national" as const : "none" as const };
        if (countyRecords.length) return { product, records: countyRecords, scope: "county" as const };

        const nationalRecords = await fetchProductPrices(product.id, product.name, null, rangeStart, rangeEnd);
        return {
          product,
          records: nationalRecords,
          scope: nationalRecords.length ? "national" as const : "none" as const,
        };
      })
    );

    const prices = productRecords.map(({ product, records, scope }) => summarize(product, records, scope));
    return Response.json({
      sourceUrl: SOURCE_URL,
      fetchedAt: now.toISOString(),
      rangeStart,
      rangeEnd,
      county: county ?? null,
      prices,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The KAMIS market service could not be reached.";
    return Response.json({ error: `Unable to fetch current market prices. ${message}` }, { status: 502 });
  }
}