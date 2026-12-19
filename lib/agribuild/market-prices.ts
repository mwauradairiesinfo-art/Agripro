export const KAMIS_COUNTIES = [
  "Baringo", "Bomet", "Bungoma", "Busia", "Elgeyo-marakwet", "Embu", "Garissa", "Homa-bay",
  "Isiolo", "Kajiado", "Kakamega", "Kericho", "Kiambu", "Kilifi", "Kirinyaga", "Kisii",
  "Kisumu", "Kitui", "Kwale", "Laikipia", "Lamu", "Machakos", "Makueni", "Mandera",
  "Marsabit", "Meru", "Migori", "Mombasa", "Muranga", "Nairobi", "Nakuru", "Nandi",
  "Narok", "Nyamira", "Nyandarua", "Nyeri", "Samburu", "Siaya", "Taita-taveta", "Tana-river",
  "Taveta", "Tharaka-nithi", "Trans-nzoia", "Turkana", "Uasin-gishu", "Vihiga", "Wajir", "West-pokot",
] as const;

export type MarketApplyField = "milkPrice" | "cowPrice" | "feedSupplementPricePerKg";

type KAMISProduct = {
  id: string;
  name: string;
  applyTo: MarketApplyField | null;
};

export const KAMIS_PRODUCTS: KAMISProduct[] = [
  { id: "1", name: "Dry maize", applyTo: "feedSupplementPricePerKg" },
  { id: "133", name: "Cow Milk(At collection point)", applyTo: "milkPrice" },
  { id: "140", name: "Cattle", applyTo: "cowPrice" },
  { id: "217", name: "Fertilizer", applyTo: null },
  { id: "220", name: "Wheat bran", applyTo: "feedSupplementPricePerKg" },
  { id: "221", name: "Maize bran", applyTo: "feedSupplementPricePerKg" },
];

export type MarketPriceSummary = {
  productId: string;
  name: string;
  scope: "county" | "national" | "none";
  applyTo: MarketApplyField | null;
  unit: string | null;
  observations: number;
  medianWholesale: number | null;
  minWholesale: number | null;
  maxWholesale: number | null;
  medianRetail: number | null;
  latestDate: string | null;
};

export type MarketPriceResponse = {
  sourceUrl: string;
  fetchedAt: string;
  rangeStart: string;
  rangeEnd: string;
  county: string | null;
  prices: MarketPriceSummary[];
};