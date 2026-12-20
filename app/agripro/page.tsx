"use client";

import Link from "next/link";
import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { calculateSilage, defaultSilagePlan, type SilagePlan } from "../../lib/agripro/silage";

type Stage = "Calf" | "Heifer" | "In-calf Heifer" | "Cow" | "In-calf Cow" | "Bull";
type Animal = { id: string; name: string; earTag: string; category: Stage; breed: string; dob: string; weight: string; target: string; status: string; sex?: "Female" | "Male" | "Unknown"; motherId?: string; fatherId?: string; birthWeight?: string; birthNotes?: string };
type MilkingSession = { label: string; time?: string; litres: number };
type ProductionRecord = { id: string; cowId: string; date: string; frequency: number; sessions: MilkingSession[]; target: number };
type FeedItem = { id: string; name: string; unit: string; stock: number; minStock: number; costPerUnit: number; purchaseUnit: string; feedingUnit: string; conversionToStock: number | null };
type FeedingRecord = { id: string; date: string; feedId: string; animalIds: string[]; mode: "Individual" | "Group"; quantityPerAnimal: number; totalQuantity: number; cost: number; feedingUnit?: string; stockDeducted?: number; stockUnit?: string };
type FinancialRecord = { id: string; date: string; type: "Income" | "Expense"; category: string; description: string; amount: number; litres?: number; pricePerLitre?: number };
type BreedingRecord = { id: string; cowId: string; eventType: "Heat Detected" | "Insemination" | "Natural Mating" | "Pregnancy Diagnosis" | "Calving"; date: string; sireOrBull?: string; result?: "Pregnant" | "Not Pregnant"; expectedCalvingDate?: string; notes?: string; calfId?: string };
type DryPeriod = { id: string; cowId: string; dryOffDate: string; calvingDate?: string; expectedCalvingDate?: string; status: "Dry" | "Calved" };
type RationPlans = Record<string, Record<string, { perAnimal: string; perLitre: string }>>;
type RationRow = { groupKey: string; groupLabel: string; animalIds: string[]; animalCount: number; feed: FeedItem; perAnimal: number; perLitre: number; feedingQty: number; stockQty: number; cost: number };
type MilkCalc = { period: "7" | "30" | "month"; basis: "sales" | "estimate"; estPrice: string; whatIf: string };
type HealthRecord = { id: string; animalId: string; date: string; type: string; treatment: string; medicine: string; nextDate: string; notes: string };

const moduleTabs: Record<string, string[]> = {
  "Herd Management": ["Animal Register", "Life Stages", "Family Links", "Growth Projection"],
  "Milk Production": ["Record Milk", "Milk Tracker", "Profit Calculator", "History"],
  "Feed Management": ["Inventory", "Daily Feeding", "Feed Calculator", "Silage Calculator", "History"],
  "Financial Management": ["Overview", "Add Transaction", "Maintenance Cost", "History"],
  "Breeding & Calving": ["Record Events", "Breeding Calculator", "History"],
  "Animal Health": ["Records", "History"],
  "Farmer's Desk": ["Alerts & Actions", "Monthly Performance", "Herd Performance", "Connected Modules", "Notifications", "How It Works"],
};
const stages: Stage[] = ["Calf", "Heifer", "In-calf Heifer", "Cow", "In-calf Cow", "Bull"];
const modules = ["Overview", "Herd Management", "Milk Production", "Feed Management", "Financial Management", "Breeding & Calving", "Animal Health", "Farmer's Desk", "Reports"];
const sessionLabels = ["Morning", "Midday", "Afternoon", "Evening", "Night", "Extra Session"];
const defaultSessionTimes = ["05:00", "12:00", "15:00", "18:00", "21:00", "22:00"];
const incomeCategories = ["Milk Sales", "Manure Sales", "Calf Sales", "Animal Sales", "Other Income"];
const expenseCategories = ["Veterinary & Medicine", "Labour", "Transport", "Water & Electricity", "Breeding", "Repairs & Maintenance", "Other Expenses"];
const emptyAnimal: Animal = { id: "", name: "", earTag: "", category: "Cow", breed: "", dob: "", weight: "", target: "0", status: "Active", sex: "Female" };
const card = "rounded-xl bg-white p-5 shadow-sm";
const field = "mt-2 w-full rounded-lg border border-slate-300 p-3";
const primary = "rounded-lg bg-green-600 px-5 py-3 text-white hover:bg-green-700 disabled:opacity-50";
const secondary = "rounded-lg bg-slate-200 px-5 py-3 hover:bg-slate-300";
const addDays = (s: string, n: number) => { if (!s) return ""; const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
type ReportData = { title: string; summary: [string, string][]; columns: string[]; rows: (string | number)[][] };
const reportTypes = ["Milk Production", "Feeding", "Finance", "Breeding", "Animal Health", "Herd Register"];
const GESTATION = 283;
const daysBetween = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);
const average = (xs: number[]) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : null);
type BreedRow = { id: string; label: string; key: "preg-check" | "dry-off" | "service" | "calving" | "other"; status: string; tone: "ok" | "warn" | "alert" | "info"; detail: string; nextAction: string; nextDate: string; services: number; daysSinceCalving: number | null };
const toneClass = { ok: "bg-green-100 text-green-800", warn: "bg-amber-100 text-amber-900", alert: "bg-red-100 text-red-800", info: "bg-slate-100 text-slate-700" };
const formatDate = (s: string) => {
  if (!s) return "-";
  const [year, month, day] = s.split("-");
  return year && month && day ? `${day}/${month}/${year}` : s;
};
const money = (n: number) => `KSh ${n.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
const idFor = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const feedUnitOptions = ["Kilogram (kg)", "Gram (g)", "Litre (L)", "Jar", "Bucket", "Debe (20 L tin)", "Scoop", "Cup", "Bag", "Sack", "Bale", "Packet", "Tin", "Wheelbarrow"];
const unitShort = (u: string) => (u || "unit").replace(/\s*\(.*\)\s*$/, "").toLowerCase();

function UnitSelect({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [other, setOther] = useState(() => !!value && !feedUnitOptions.includes(value));
  return (
    <label className="text-sm font-medium">{label}
      <select className={field} value={other ? "__other" : value} onChange={e => { if (e.target.value === "__other") { setOther(true); onChange(""); } else { setOther(false); onChange(e.target.value); } }}>
        {feedUnitOptions.map(u => <option key={u} value={u}>{u}</option>)}
        <option value="__other">Other (type your own)</option>
      </select>
      {other && <input required className={field} placeholder="e.g. Basin, Sachet" value={value} onChange={e => onChange(e.target.value)} />}
    </label>
  );
}

const chartNumber = (n: number) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : `${+n.toFixed(1)}`);
function BarChart({ title, labels, series, values, unit }: { title: string; labels: string[]; series: { name: string; color: string }[]; values: number[][]; unit: string }) {
  const W = 600, H = 230, L = 46, R = 8, T = 12, B = 30;
  const max = Math.max(0, ...values.flat());
  if (!labels.length || max <= 0) return <p className="rounded-lg bg-slate-50 p-6 text-center text-sm text-slate-500">No records in this period yet.</p>;
  const p10 = Math.pow(10, Math.floor(Math.log10(max))); const n = max / p10;
  const top = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p10;
  const group = (W - L - R) / labels.length; const bw = Math.min(30, (group * 0.72) / series.length);
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const step = labels.length > 8 ? 2 : 1;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="h-auto w-full">
        {[0, 0.5, 1].map(t => <g key={t}><line x1={L} x2={W - R} y1={y(top * t)} y2={y(top * t)} stroke="#d4dfdb" /><text x={L - 6} y={y(top * t) + 4} textAnchor="end" fontSize="11" fill="#66776f">{chartNumber(top * t)}</text></g>)}
        {labels.map((label, i) => <g key={label + i}>
          {series.map((sr, k) => { const v = values[k][i] || 0; const x = L + group * i + (group - bw * series.length) / 2 + bw * k; return <rect key={sr.name} x={x} y={y(v)} width={bw} height={Math.max(0, H - B - y(v))} rx="2" fill={sr.color}><title>{`${label} · ${sr.name}: ${chartNumber(v)} ${unit}`}</title></rect>; })}
          {i % step === 0 && <text x={L + group * i + group / 2} y={H - 10} textAnchor="middle" fontSize="11" fill="#66776f">{label}</text>}
        </g>)}
      </svg>
      {series.length > 1 && <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">{series.map(sr => <span key={sr.name} className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: sr.color }} />{sr.name}</span>)}</div>}
    </div>
  );
}

const cleanEnv = (v?: string) => (v || "").trim().replace(/^["']+|["']+$/g, "").trim();
const supabaseUrl = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, "");
const supabaseKey = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const friendlyAuthError = (m: string) => /invalid api key|apikey/i.test(m) ? `The app’s Supabase key was not accepted. Open the .env.local file, check that you copied the anon (public) key from the same Supabase project as the URL, save it, then stop and restart npm run dev. The app is currently using ${supabaseUrl || "no URL"} and a key of ${supabaseKey.length} characters ending in …${supabaseKey.slice(-4)}.` : /service_role|secret|forbidden use/i.test(m) ? "A secret key was used. Use the anon (public) or publishable key instead, never the service_role or secret key." : m;
const supabase: SupabaseClient | null = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const FARM_KEYS = ["dairy-animals", "dairy-production", "dairy-feed-inventory", "dairy-feed-records", "dairy-financial-records", "dairy-breeding-records", "dairy-dry-periods", "dairy-health-records", "dairy-ration-plans", "dairy-milk-calc", "dairy-silage-plan"];
const hasData = (v: unknown) => (Array.isArray(v) ? v.length > 0 : !!v && typeof v === "object" && Object.keys(v as object).length > 0);
function normalizePhone(raw: string) {
  const d = raw.replace(/[\s()-]/g, "");
  if (d.startsWith("+")) return d;
  if (d.startsWith("00")) return `+${d.slice(2)}`;
  if (d.startsWith("0")) return `+254${d.slice(1)}`;
  if (d.startsWith("254")) return `+${d}`;
  return `+254${d}`;
}

function AuthShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="agripro-theme flex min-h-screen items-center justify-center bg-slate-100 p-4 text-slate-900">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-green-700">Becoming a Farmer</h1>
        <p className="text-sm text-slate-500">Dairy Management</p>
        <h2 className="mt-5 text-lg font-bold">{title}</h2>
        {children}
      </div>
    </main>
  );
}

function AuthScreen() {
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState("");
  const [phone, setPhone] = useState(""); const [code, setCode] = useState(""); const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [info, setInfo] = useState("");
  const client = supabase as SupabaseClient;
  async function run(task: () => Promise<void>) {
    setBusy(true); setError(""); setInfo("");
    try { await task(); } catch (e) { setError(friendlyAuthError(e instanceof Error ? e.message : "Something went wrong. Please try again.")); } finally { setBusy(false); }
  }
  function submitEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run(async () => {
      if (creating) {
        if (password.length < 6) throw new Error("Use a password of at least 6 characters.");
        if (password !== confirm) throw new Error("The two passwords do not match.");
        const { data, error } = await client.auth.signUp({ email: email.trim(), password });
        if (error) throw error;
        if (!data.session) setInfo("We sent a confirmation link to your email. Open it, then come back here and sign in.");
      } else {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    });
  }
  function sendCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run(async () => {
      const { error } = await client.auth.signInWithOtp({ phone: normalizePhone(phone) });
      if (error) throw error;
      setCodeSent(true); setInfo(`A code was sent to ${normalizePhone(phone)}.`);
    });
  }
  function verifyCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    run(async () => {
      const { error } = await client.auth.verifyOtp({ phone: normalizePhone(phone), token: code.trim(), type: "sms" });
      if (error) throw error;
    });
  }
  function forgotPassword() {
    run(async () => {
      if (!email.trim()) throw new Error("Type your email address above first.");
      const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
      if (error) throw error;
      setInfo("A password reset link was sent. Check your email.");
    });
  }
  const tab = (m: "email" | "phone", label: string) => <button type="button" onClick={() => { setMethod(m); setError(""); setInfo(""); }} className={`flex-1 rounded-lg px-4 py-2 text-sm font-medium ${method === m ? "bg-green-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{label}</button>;
  return (
    <AuthShell title={method === "email" && creating ? "Create your farm account" : "Sign in to your farm"}>
      <p className="mt-1 text-sm text-slate-600">Your records are saved safely in the cloud so you can use them on any phone or computer.</p>
      <div className="mt-4 flex gap-2">{tab("email", "Email")}{tab("phone", "Phone number")}</div>
      {method === "email" ? (
        <form onSubmit={submitEmail} className="mt-4 grid gap-3">
          <label className="text-sm font-medium">Email<input required type="email" autoComplete="email" className={field} value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label className="text-sm font-medium">Password<input required type="password" autoComplete={creating ? "new-password" : "current-password"} className={field} value={password} onChange={e => setPassword(e.target.value)} /></label>
          {creating && <label className="text-sm font-medium">Confirm password<input required type="password" autoComplete="new-password" className={field} value={confirm} onChange={e => setConfirm(e.target.value)} /></label>}
          <button className={primary} disabled={busy}>{busy ? "Please wait..." : creating ? "Create account" : "Sign in"}</button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <button type="button" className="text-green-700 hover:underline" onClick={() => { setCreating(!creating); setError(""); setInfo(""); }}>{creating ? "I already have an account" : "Create a new account"}</button>
            {!creating && <button type="button" className="text-slate-600 hover:underline" onClick={forgotPassword}>Forgot password?</button>}
          </div>
        </form>
      ) : !codeSent ? (
        <form onSubmit={sendCode} className="mt-4 grid gap-3">
          <label className="text-sm font-medium">Phone number<input required type="tel" autoComplete="tel" placeholder="0712 345 678 or +254712345678" className={field} value={phone} onChange={e => setPhone(e.target.value)} /></label>
          <p className="text-xs text-slate-500">New here? Enter your number and we will create your account when you confirm the code.</p>
          <button className={primary} disabled={busy}>{busy ? "Please wait..." : "Send me a code"}</button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="mt-4 grid gap-3">
          <label className="text-sm font-medium">Code from the SMS<input required inputMode="numeric" autoComplete="one-time-code" className={field} value={code} onChange={e => setCode(e.target.value)} /></label>
          <button className={primary} disabled={busy}>{busy ? "Please wait..." : "Confirm and sign in"}</button>
          <button type="button" className="text-left text-sm text-slate-600 hover:underline" onClick={() => { setCodeSent(false); setCode(""); setInfo(""); }}>Use a different number or send a new code</button>
        </form>
      )}
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {info && <p className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-900">{info}</p>}
    </AuthShell>
  );
}

function NewPasswordScreen({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState(""); const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError("");
    if (password.length < 6) { setError("Use a password of at least 6 characters."); return; }
    if (password !== confirm) { setError("The two passwords do not match."); return; }
    setBusy(true);
    const { error: err } = await (supabase as SupabaseClient).auth.updateUser({ password });
    setBusy(false);
    if (err) setError(err.message); else onDone();
  }
  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={save} className="mt-3 grid gap-3">
        <label className="text-sm font-medium">New password<input required type="password" autoComplete="new-password" className={field} value={password} onChange={e => setPassword(e.target.value)} /></label>
        <label className="text-sm font-medium">Confirm new password<input required type="password" autoComplete="new-password" className={field} value={confirm} onChange={e => setConfirm(e.target.value)} /></label>
        <button className={primary} disabled={busy}>{busy ? "Saving..." : "Save password"}</button>
      </form>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </AuthShell>
  );
}

function Drop({ title, defaultOpen = false, className = "", hide = false, children }: { title: string; defaultOpen?: boolean; className?: string; hide?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className={`group rounded-xl bg-white shadow-sm ${hide ? "hidden" : ""} ${className}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-5 py-4 text-lg font-bold hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span aria-hidden="true" className="text-slate-400 transition-transform group-open:rotate-180">▾</span>
      </summary>
      <div className="px-5 pb-5">{children}</div>
    </details>
  );
}

export default function DairyManagement() {
  const [active, setActive] = useState("Overview");
  const [menu, setMenu] = useState<{ m: string; left: number; top: number } | null>(null);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onClick = (e: MouseEvent) => { if (!(e.target as Element).closest("[data-nav-menu]")) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("click", onClick); document.addEventListener("keydown", onKey); window.addEventListener("resize", close);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("keydown", onKey); window.removeEventListener("resize", close); };
  }, [menu]);
  const menuItems = (m: string) => (m === "Reports" ? reportTypes : moduleTabs[m] || []);
  const menuCurrent = (m: string) => (m === "Reports" ? reportType : currentTab(m));
  const pickMenuItem = (m: string, item: string) => { setActive(m); if (m === "Reports") setReportType(item); else setSubTab(prev => ({ ...prev, [m]: item })); setMenu(null); };
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(!supabase);
  const [recovering, setRecovering] = useState(false);
  const [cloudReady, setCloudReady] = useState(!supabase);
  const [syncStatus, setSyncStatus] = useState<"local" | "loading" | "saved" | "saving" | "error">(supabase ? "loading" : "local");
  const [syncTick, setSyncTick] = useState(0);
  const lastSynced = useRef<Record<string, string>>({});
  const userId = session?.user?.id;
  const [subTab, setSubTab] = useState<Record<string, string>>({});
  const [maintPeriod, setMaintPeriod] = useState<"30" | "90" | "year">("30");
  const [growthCalc, setGrowthCalc] = useState({ horizon: "12", calfMonths: "6", interval: "", firstCalving: "", sellMales: true });
  const currentTab = (m: string) => subTab[m] || moduleTabs[m]?.[0] || "";
  const tabHidden = (m: string, t: string) => currentTab(m) !== t;
  const subBar = (m: string) => <div role="tablist" aria-label={`${m} sections`} className="mb-4 flex gap-2 overflow-x-auto rounded-xl bg-white p-2 shadow-sm">{moduleTabs[m].map(t => <button key={t} role="tab" aria-selected={currentTab(m) === t} onClick={() => setSubTab(prev => ({ ...prev, [m]: t }))} className={`shrink-0 rounded-lg px-4 py-2 text-sm font-medium ${currentTab(m) === t ? "bg-green-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{t}</button>)}</div>;
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState("");
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [records, setRecords] = useState<ProductionRecord[]>([]);
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [feedingRecords, setFeedingRecords] = useState<FeedingRecord[]>([]);
  const [financialRecords, setFinancialRecords] = useState<FinancialRecord[]>([]);
  const [breedingRecords, setBreedingRecords] = useState<BreedingRecord[]>([]);
  const [dryPeriods, setDryPeriods] = useState<DryPeriod[]>([]);
  const [healthRecords, setHealthRecords] = useState<HealthRecord[]>([]);
  const [deskMonth, setDeskMonth] = useState("");
  const [notificationSettings, setNotificationSettings] = useState({ email: "", phone: "", emailEnabled: false, smsEnabled: false });
  const [deskSettingsSaved, setDeskSettingsSaved] = useState(false);

  const [showAnimalForm, setShowAnimalForm] = useState(false);
  const [animalForm, setAnimalForm] = useState<Animal>(emptyAnimal);
  const [editingAnimalId, setEditingAnimalId] = useState("");
  const [productionDate, setProductionDate] = useState("");
  const [cowId, setCowId] = useState("");
  const [frequency, setFrequency] = useState(2);
  const [sessionValues, setSessionValues] = useState<string[]>(["", ""]);
  const [sessionTimes, setSessionTimes] = useState<string[]>(["05:00", "18:00"]);
  const [reportPeriod, setReportPeriod] = useState("Daily");

  const [showFeedForm, setShowFeedForm] = useState(false);
  const [rationPlans, setRationPlans] = useState<RationPlans>({});
  const [silagePlan, setSilagePlan] = useState<SilagePlan | null>(null);
  const [silageMessage, setSilageMessage] = useState("");
  const [bcalc, setBcalc] = useState({ vwp: "60", interval: "365", plannerDate: "" });
  const [reportType, setReportType] = useState("Milk Production");
  const [reportRange, setReportRange] = useState({ from: "", to: "" });
  const [milkCalc, setMilkCalc] = useState<MilkCalc>({ period: "30", basis: "sales", estPrice: "", whatIf: "" });
  const [showFeedingForm, setShowFeedingForm] = useState(false);
  const [newFeed, setNewFeed] = useState({ name: "", purchaseUnit: "Bag", feedingUnit: "Kilogram (kg)", stock: "", minStock: "", costPerUnit: "", conversionToStock: "" });
  const [feedingDate, setFeedingDate] = useState("");
  const [selectedFeedId, setSelectedFeedId] = useState("");
  const [feedingMode, setFeedingMode] = useState<"Individual" | "Group">("Individual");
  const [selectedAnimals, setSelectedAnimals] = useState<string[]>([]);
  const [groupCategory, setGroupCategory] = useState("All Active Animals");
  const [quantityPerAnimal, setQuantityPerAnimal] = useState("");

  const [financeDate, setFinanceDate] = useState("");
  const [financePeriod, setFinancePeriod] = useState("Monthly");
  const [showFinanceForm, setShowFinanceForm] = useState(false);
  const [financeType, setFinanceType] = useState<"Income" | "Expense">("Income");
  const [financeCategory, setFinanceCategory] = useState("Milk Sales");
  const [financeDescription, setFinanceDescription] = useState("");
  const [financeAmount, setFinanceAmount] = useState("");
  const [milkLitresSold, setMilkLitresSold] = useState("");
  const [milkPricePerLitre, setMilkPricePerLitre] = useState("");

  const [showBreedingForm, setShowBreedingForm] = useState(false);
  const [breedingCowId, setBreedingCowId] = useState("");
  const [breedingEventType, setBreedingEventType] = useState<BreedingRecord["eventType"]>("Heat Detected");
  const [breedingDate, setBreedingDate] = useState("");
  const [breedingSire, setBreedingSire] = useState("");
  const [pregnancyResult, setPregnancyResult] = useState<"Pregnant" | "Not Pregnant">("Pregnant");
  const [expectedCalvingDate, setExpectedCalvingDate] = useState("");
  const [breedingNotes, setBreedingNotes] = useState("");
  const [calfName, setCalfName] = useState("");
  const [calfEarTag, setCalfEarTag] = useState("");
  const [calfSex, setCalfSex] = useState<"Female" | "Male" | "Unknown">("Female");
  const [calfBreed, setCalfBreed] = useState("");
  const [calfWeight, setCalfWeight] = useState("");
  const [calfNotes, setCalfNotes] = useState("");
  const [dryOffCowId, setDryOffCowId] = useState("");
  const [dryOffDate, setDryOffDate] = useState("");

  const [showHealthForm, setShowHealthForm] = useState(false);
  const [healthAnimalId, setHealthAnimalId] = useState("");
  const [healthDate, setHealthDate] = useState("");
  const [healthType, setHealthType] = useState("Vaccination");
  const [healthTreatment, setHealthTreatment] = useState("");
  const [healthMedicine, setHealthMedicine] = useState("");
  const [healthNextDate, setHealthNextDate] = useState("");
  const [healthNotes, setHealthNotes] = useState("");

  const storeSetters: Record<string, (value: any) => void> = { "dairy-animals": setAnimals, "dairy-production": setRecords, "dairy-feed-inventory": setFeedItems, "dairy-feed-records": setFeedingRecords, "dairy-financial-records": setFinancialRecords, "dairy-breeding-records": setBreedingRecords, "dairy-dry-periods": setDryPeriods, "dairy-health-records": setHealthRecords, "dairy-ration-plans": setRationPlans, "dairy-milk-calc": setMilkCalc, "dairy-silage-plan": setSilagePlan };
  function applyStored(key: string, parsed: any) {
    const setter = storeSetters[key];
    if (!setter) return;
        if (key === "dairy-animals") setter(parsed.map((a: Animal) => ({ ...emptyAnimal, ...a, sex: a.sex || (a.category === "Bull" ? "Male" : "Female"), motherId: a.motherId || "" })));
        else if (key === "dairy-production") setter(parsed.map((r: any) => ({ ...r, target: Number(r.target) || 0, frequency: r.frequency || r.sessions?.length || 2, sessions: Array.isArray(r.sessions) ? r.sessions.map((session: any, i: number) => ({ ...session, time: session.time || defaultSessionTimes[i] || "" })) : [{ label: "Morning", time: "05:00", litres: Number(r.morning) || 0 }, { label: "Evening", time: "18:00", litres: Number(r.evening) || 0 }] })));
        else if (key === "dairy-feed-inventory") setter(parsed.map((f: any) => ({ ...f, purchaseUnit: f.purchaseUnit || f.unit || "unit", feedingUnit: f.feedingUnit || f.unit || "unit", conversionToStock: f.conversionToStock === undefined ? 1 : f.conversionToStock })));
        else setter(parsed);
  }
  const currentFarmValues = (): Record<string, unknown> => ({ "dairy-animals": animals, "dairy-production": records, "dairy-feed-inventory": feedItems, "dairy-feed-records": feedingRecords, "dairy-financial-records": financialRecords, "dairy-breeding-records": breedingRecords, "dairy-dry-periods": dryPeriods, "dairy-health-records": healthRecords, "dairy-ration-plans": rationPlans, "dairy-milk-calc": milkCalc, "dairy-silage-plan": silagePlan });

  useEffect(() => {
    const d = new Date();
    const localToday = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    setToday(localToday);
    setProductionDate(localToday);
    setFeedingDate(localToday);
    setFinanceDate(localToday);
    setBreedingDate(localToday);
    setDryOffDate(localToday);
    setHealthDate(localToday);
    setDeskMonth(localToday.slice(0, 7));
    try {
      const savedSettings = localStorage.getItem("dairy-farmers-desk-notifications");
      if (savedSettings) setNotificationSettings(prev => ({ ...prev, ...JSON.parse(savedSettings) }));
    } catch (e) { console.error("Could not load Farmer's Desk notification settings", e); }

    try {
      FARM_KEYS.forEach(key => { const raw = localStorage.getItem(key); if (raw) applyStored(key, JSON.parse(raw)); });
    } catch (e) { console.error("Could not load farm records", e); }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const values: [string, unknown][] = [["dairy-animals", animals], ["dairy-production", records], ["dairy-feed-inventory", feedItems], ["dairy-feed-records", feedingRecords], ["dairy-financial-records", financialRecords], ["dairy-breeding-records", breedingRecords], ["dairy-dry-periods", dryPeriods], ["dairy-health-records", healthRecords], ["dairy-ration-plans", rationPlans], ["dairy-milk-calc", milkCalc], ["dairy-silage-plan", silagePlan]];
    values.forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)));
  }, [loaded, animals, records, feedItems, feedingRecords, financialRecords, breedingRecords, dryPeriods, healthRecords, rationPlans, milkCalc, silagePlan]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthChecked(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => { setSession(next); setAuthChecked(true); if (event === "PASSWORD_RECOVERY") setRecovering(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !loaded || !userId) return;
    let cancelled = false;
    const client = supabase;
    (async () => {
      setSyncStatus("loading"); setCloudReady(false);
      const owner = localStorage.getItem("dairy-cloud-owner");
      if (owner && owner !== userId) {
        FARM_KEYS.forEach(k => localStorage.removeItem(k));
        localStorage.setItem("dairy-cloud-owner", userId);
        window.location.reload();
        return;
      }
      try {
        const { data, error } = await client.from("farm_data").select("key,value");
        if (error) throw error;
        if (cancelled) return;
        const rows = (data || []) as { key: string; value: any }[];
        if (rows.length) {
          rows.forEach(r => { if (FARM_KEYS.includes(r.key)) { lastSynced.current[r.key] = JSON.stringify(r.value); applyStored(r.key, r.value); } });
        } else {
          const local = currentFarmValues();
          const uploads = FARM_KEYS.filter(k => hasData(local[k])).map(k => ({ user_id: userId, key: k, value: local[k] }));
          if (uploads.length) {
            const { error: upErr } = await client.from("farm_data").upsert(uploads);
            if (upErr) throw upErr;
            uploads.forEach(u => { lastSynced.current[u.key] = JSON.stringify(u.value); });
          }
        }
        if (cancelled) return;
        const localNow = currentFarmValues();
        FARM_KEYS.forEach(k => { if (lastSynced.current[k] === undefined && !hasData(localNow[k])) lastSynced.current[k] = JSON.stringify(localNow[k]); });
        localStorage.setItem("dairy-cloud-owner", userId);
        setCloudReady(true); setSyncStatus("saved");
      } catch (e) {
        console.error("Could not reach the cloud", e);
        if (cancelled) return;
        if (owner === userId) { setCloudReady(true); setSyncStatus("error"); } else setSyncStatus("error");
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, loaded]);

  useEffect(() => {
    if (!supabase || !cloudReady || !userId) return;
    const client = supabase;
    const values = currentFarmValues();
    const changed = FARM_KEYS.filter(k => JSON.stringify(values[k]) !== lastSynced.current[k]);
    if (!changed.length) { if (syncStatus === "saving") setSyncStatus("saved"); return; }
    setSyncStatus("saving");
    const timer = setTimeout(async () => {
      const rows = changed.map(k => ({ user_id: userId, key: k, value: values[k] }));
      const { error } = await client.from("farm_data").upsert(rows);
      if (error) { console.error("Cloud save failed", error); setSyncStatus("error"); return; }
      rows.forEach(r => { lastSynced.current[r.key] = JSON.stringify(r.value); });
      setSyncStatus("saved");
    }, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudReady, userId, syncTick, animals, records, feedItems, feedingRecords, financialRecords, breedingRecords, dryPeriods, healthRecords, rationPlans, milkCalc, silagePlan]);

  async function signOutAndClear() {
    if (!supabase) return;
    if ((syncStatus === "saving" || syncStatus === "error") && !confirm("Some recent changes are not saved to the cloud yet. If you sign out now they will be lost. Sign out anyway?")) return;
    await supabase.auth.signOut();
    FARM_KEYS.forEach(k => localStorage.removeItem(k));
    localStorage.removeItem("dairy-cloud-owner");
    window.location.reload();
  }

  const activeAnimals = animals.filter(a => a.status === "Active");
  const activeCows = activeAnimals.filter(a => a.category === "Cow" || a.category === "In-calf Cow");
  const animalName = (id: string) => { const a = animals.find(x => x.id === id); return a ? `${a.name || "Unnamed"} (${a.id})` : id || "-"; };
  const makeAnimalId = (name: string, category: string) => {
    const prefix = name.trim() ? name.trim().split(/\s+/).map(w => w[0]).join("").toUpperCase() : ({ Cow: "COW", "In-calf Cow": "COW", Heifer: "HEI", "In-calf Heifer": "HEI", Calf: "CAL", Bull: "BUL" } as Record<string, string>)[category] || "ANI";
    let n = 1; let id = `${prefix}-${String(n).padStart(3, "0")}`;
    while (animals.some(a => a.id === id)) { n++; id = `${prefix}-${String(n).padStart(3, "0")}`; }
    return id;
  };
  const motherOf = (a: Animal) => a.motherId ? animals.find(m => m.id === a.motherId) : undefined;
  const childrenOf = (id: string) => animals.filter(a => a.motherId === id);
  const isCowDryOnDate = (id: string, date: string) => dryPeriods.some(p => p.cowId === id && p.dryOffDate <= date && (!p.calvingDate || p.calvingDate >= date));
  const latestDiagnosis = (id: string) => breedingRecords.filter(r => r.cowId === id && r.eventType === "Pregnancy Diagnosis").sort((a, b) => b.date.localeCompare(a.date))[0];
  const latestService = (id: string, date: string) => breedingRecords.filter(r => r.cowId === id && (r.eventType === "Insemination" || r.eventType === "Natural Mating") && r.date <= date).sort((a, b) => b.date.localeCompare(a.date))[0];
  const dryCows = activeCows.filter(c => isCowDryOnDate(c.id, today));
  const milkingCows = activeCows.filter(c => !isCowDryOnDate(c.id, productionDate));
  const dueSoon = breedingRecords.filter(r => r.eventType === "Pregnancy Diagnosis" && r.result === "Pregnant" && r.expectedCalvingDate && !breedingRecords.some(x => x.cowId === r.cowId && x.eventType === "Calving" && x.date >= r.date)).filter(r => { const days = Math.ceil((new Date(`${r.expectedCalvingDate}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000); return days >= 0 && days <= 60; });
  const stageCounts = stages.map(stage => [stage, activeAnimals.filter(a => a.category === stage).length] as const);

  const vwpDays = Math.max(0, Number(bcalc.vwp) || 60);
  const targetInterval = Math.max(GESTATION + 20, Number(bcalc.interval) || 365);
  const isServiceEvent = (r: BreedingRecord) => r.eventType === "Insemination" || r.eventType === "Natural Mating";
  const breedingFemales = activeAnimals.filter(a => a.sex !== "Male" && !["Calf", "Bull"].includes(a.category));
  const breedingRows: BreedRow[] = breedingFemales.flatMap((a): BreedRow[] => {
    const evs = breedingRecords.filter(r => r.cowId === a.id && r.date <= today).sort((x, y) => x.date.localeCompare(y.date));
    if (!evs.length) return [];
    const lastCalving = evs.filter(r => r.eventType === "Calving").pop();
    const since = evs.filter(r => !lastCalving || r.date > lastCalving.date);
    const services = since.filter(isServiceEvent);
    const lastService = services[services.length - 1];
    const diag = lastService ? since.filter(r => r.eventType === "Pregnancy Diagnosis" && r.date >= lastService.date).pop() : undefined;
    const dsc = lastCalving ? daysBetween(lastCalving.date, today) : null;
    const base = { id: a.id, label: animalName(a.id), services: services.length, daysSinceCalving: dsc };
    const isHeifer = a.category.includes("Heifer");
    if (lastService && diag?.result === "Pregnant") {
      const expected = diag.expectedCalvingDate || addDays(lastService.date, GESTATION);
      const toCalve = daysBetween(today, expected);
      const dryDate = addDays(expected, -60);
      const alreadyDry = isCowDryOnDate(a.id, today);
      const detail = toCalve >= 0 ? `Pregnant, ${toCalve} days to calving` : `Pregnant, ${Math.abs(toCalve)} days past expected date`;
      if (toCalve < 0) return [{ ...base, key: "calving", status: "Calving overdue", tone: "alert", detail, nextAction: "Check the animal and call the vet if needed", nextDate: expected }];
      if (toCalve <= 14) return [{ ...base, key: "calving", status: "Calving soon", tone: "warn", detail, nextAction: "Expected calving", nextDate: expected }];
      if (!isHeifer && !alreadyDry && dryDate <= today) return [{ ...base, key: "dry-off", status: "Dry-off due", tone: "warn", detail, nextAction: "Dry off now (60 days before calving)", nextDate: dryDate }];
      if (!isHeifer && !alreadyDry) return [{ ...base, key: "other", status: "Pregnant", tone: "ok", detail, nextAction: "Dry off on", nextDate: dryDate }];
      return [{ ...base, key: "other", status: alreadyDry ? "Pregnant, dry" : "Pregnant", tone: "ok", detail, nextAction: "Expected calving", nextDate: expected }];
    }
    if (lastService && diag?.result === "Not Pregnant") {
      return [{ ...base, key: "service", status: "Open, not pregnant", tone: "warn", detail: `Not pregnant at check on ${formatDate(diag.date)}`, nextAction: "Watch for heat and serve again", nextDate: "" }];
    }
    if (lastService) {
      const ds = daysBetween(lastService.date, today);
      const detail = `Served ${ds} day${ds === 1 ? "" : "s"} ago`;
      if (ds < 18) return [{ ...base, key: "other", status: "Served", tone: "info", detail, nextAction: "Watch for return heat from", nextDate: addDays(lastService.date, 18) }];
      if (ds <= 24) return [{ ...base, key: "other", status: "Return-heat window", tone: "warn", detail, nextAction: "Watch closely for heat until", nextDate: addDays(lastService.date, 24) }];
      if (ds < 35) return [{ ...base, key: "other", status: "Waiting for check", tone: "info", detail, nextAction: "Pregnancy check from", nextDate: addDays(lastService.date, 35) }];
      if (ds <= 60) return [{ ...base, key: "preg-check", status: "Pregnancy check due", tone: "warn", detail, nextAction: "Check pregnancy by", nextDate: addDays(lastService.date, 60) }];
      return [{ ...base, key: "preg-check", status: "Pregnancy check overdue", tone: "alert", detail, nextAction: "Record a pregnancy diagnosis", nextDate: addDays(lastService.date, 60) }];
    }
    if (lastCalving && dsc !== null) {
      const ready = addDays(lastCalving.date, vwpDays);
      const serveBy = addDays(lastCalving.date, targetInterval - GESTATION);
      const detail = `${dsc} days since calving`;
      if (dsc < vwpDays) return [{ ...base, key: "other", status: "Resting after calving", tone: "info", detail, nextAction: "Ready for first service", nextDate: ready }];
      if (today > serveBy) return [{ ...base, key: "service", status: "Overdue for service", tone: "alert", detail, nextAction: `Past the date needed for a ${targetInterval}-day calving interval`, nextDate: serveBy }];
      return [{ ...base, key: "service", status: "Ready for service", tone: "warn", detail, nextAction: "Serve by", nextDate: serveBy }];
    }
    return [{ ...base, key: "other", status: "Not yet served", tone: "info", detail: "No service recorded", nextAction: "Record heat or service", nextDate: "" }];
  });
  const breedingStats = (() => {
    const gaps: number[] = []; const open: number[] = []; const perConception: number[] = [];
    breedingFemales.forEach(a => {
      const evs = breedingRecords.filter(r => r.cowId === a.id && r.date <= today).sort((x, y) => x.date.localeCompare(y.date));
      const calvs = evs.filter(r => r.eventType === "Calving").map(r => r.date);
      for (let i = 1; i < calvs.length; i++) gaps.push(daysBetween(calvs[i - 1], calvs[i]));
      ([null, ...calvs] as (string | null)[]).forEach((start, i) => {
        const end = calvs[i] ?? null;
        const seg = evs.filter(r => isServiceEvent(r) && (start === null || r.date > start) && (end === null || r.date < end));
        if (!seg.length) return;
        const last = seg[seg.length - 1];
        const conceived = end !== null || evs.some(r => r.eventType === "Pregnancy Diagnosis" && r.result === "Pregnant" && r.date >= last.date);
        if (!conceived) return;
        perConception.push(seg.length);
        if (start) open.push(daysBetween(start, last.date));
      });
    });
    const diags = breedingRecords.filter(r => r.eventType === "Pregnancy Diagnosis" && r.result && r.date <= today && breedingFemales.some(a => a.id === r.cowId));
    const pregnant = diags.filter(r => r.result === "Pregnant").length;
    return { daysOpen: average(open), openN: open.length, interval: average(gaps), intervalN: gaps.length, perConception: average(perConception), perConceptionN: perConception.length, conceptionRate: diags.length ? (pregnant / diags.length) * 100 : null, diagN: diags.length };
  })();
  const countKey = (k: BreedRow["key"]) => breedingRows.filter(r => r.key === k).length;
  const plannerDate = bcalc.plannerDate || today;
  const plannerExpected = plannerDate ? addDays(plannerDate, GESTATION) : "";

  const reportFrom = reportRange.from || (today ? `${today.slice(0, 8)}01` : "");
  const reportTo = reportRange.to || today;
  const inRange = (d: string) => d >= reportFrom && d <= reportTo;
  const byDate = <T extends { date: string }>(xs: T[]) => [...xs].sort((a, b) => a.date.localeCompare(b.date));
  const report: ReportData = (() => {
    if (reportType === "Milk Production") {
      const rs = byDate(records.filter(r => inRange(r.date)));
      const litres = (r: ProductionRecord) => r.sessions.reduce((t, x) => t + x.litres, 0);
      const total = rs.reduce((t, r) => t + litres(r), 0); const target = rs.reduce((t, r) => t + r.target, 0);
      return { title: "Milk Production Report", summary: [["Total milk", `${total.toFixed(1)} L`], ["Cow-day records", String(rs.length)], ["Average per cow per day", rs.length ? `${(total / rs.length).toFixed(1)} L` : "-"], ["Achievement against target", target ? `${(total / target * 100).toFixed(0)}%` : "-"]], columns: ["Date", "Animal", "Litres by session", "Daily total (L)", "Target (L)"], rows: rs.map(r => [formatDate(r.date), animalName(r.cowId), r.sessions.map(x => `${x.label} ${x.litres.toFixed(1)}`).join(", "), litres(r).toFixed(1), r.target]) };
    }
    if (reportType === "Feeding") {
      const rs = byDate(feedingRecords.filter(r => inRange(r.date)));
      const cost = rs.reduce((t, r) => t + r.cost, 0);
      const milk = records.filter(r => inRange(r.date)).reduce((t, r) => t + r.sessions.reduce((x, y) => x + y.litres, 0), 0);
      return { title: "Feeding Report", summary: [["Total feed cost", money(cost)], ["Feeding records", String(rs.length)], ["Feed cost per litre of milk", milk > 0 ? money(cost / milk) : "-"], ["Milk in the same period", `${milk.toFixed(1)} L`]], columns: ["Date", "Feed", "Animals", "Total fed", "Cost"], rows: rs.map(r => { const f = feedItems.find(x => x.id === r.feedId); return [formatDate(r.date), f?.name || "Removed feed", r.animalIds.length, `${r.totalQuantity.toFixed(2)} ${r.feedingUnit || f?.feedingUnit || ""}`.trim(), money(r.cost)]; }) };
    }
    if (reportType === "Finance") {
      const rs = byDate(financialRecords.filter(r => inRange(r.date)));
      const income = rs.filter(r => r.type === "Income").reduce((t, r) => t + r.amount, 0); const expense = rs.filter(r => r.type === "Expense").reduce((t, r) => t + r.amount, 0);
      return { title: "Financial Report", summary: [["Total income", money(income)], ["Total expenses", money(expense)], ["Net result", money(income - expense)], ["Transactions", String(rs.length)]], columns: ["Date", "Type", "Category", "Description", "Amount"], rows: rs.map(r => [formatDate(r.date), r.type, r.category, r.description || "-", money(r.amount)]) };
    }
    if (reportType === "Breeding") {
      const rs = byDate(breedingRecords.filter(r => inRange(r.date)));
      const count = (t: BreedingRecord["eventType"]) => rs.filter(r => r.eventType === t).length;
      return { title: "Breeding & Calving Report", summary: [["Services", String(count("Insemination") + count("Natural Mating"))], ["Pregnancy diagnoses", String(count("Pregnancy Diagnosis"))], ["Calvings", String(count("Calving"))], ["Heats detected", String(count("Heat Detected"))]], columns: ["Date", "Animal", "Event", "Bull / semen", "Result", "Expected calving"], rows: rs.map(r => [formatDate(r.date), animalName(r.cowId), r.eventType, r.sireOrBull || "-", r.result || "-", formatDate(r.expectedCalvingDate || "")]) };
    }
    if (reportType === "Animal Health") {
      const rs = byDate(healthRecords.filter(r => inRange(r.date)));
      return { title: "Animal Health Report", summary: [["Health records", String(rs.length)], ["Animals treated", String(new Set(rs.map(r => r.animalId)).size)], ["Follow-ups booked", String(rs.filter(r => r.nextDate).length)]], columns: ["Date", "Animal", "Type", "Treatment", "Medicine", "Next date"], rows: rs.map(r => [formatDate(r.date), animalName(r.animalId), r.type, r.treatment || "-", r.medicine || "-", formatDate(r.nextDate)]) };
    }
    return { title: "Herd Register", summary: [["Active animals", String(activeAnimals.length)], ["All animals on record", String(animals.length)], ...stageCounts.map(([stage, n]) => [stage, String(n)] as [string, string])], columns: ["Ear tag", "ID", "Name", "Stage", "Breed", "Sex", "Status", "Weight (kg)"], rows: animals.map(a => [a.earTag || "-", a.id, a.name || "-", a.category, a.breed || "-", a.sex || "-", a.status, a.weight || "-"]) };
  })();
  function downloadReportCsv() {
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [report.columns, ...report.rows].map(r => r.map(esc).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${reportType.replace(/\W+/g, "-").toLowerCase()}-${reportFrom}-to-${reportTo}.csv`; a.click(); URL.revokeObjectURL(url);
  }

  const chartDays = today ? Array.from({ length: 14 }, (_, i) => addDays(today, i - 13)) : [];
  const chartDayLabels = chartDays.map(d => `${d.slice(8)}/${d.slice(5, 7)}`);
  const sumL = (r: ProductionRecord) => r.sessions.reduce((t, x) => t + x.litres, 0);
  const milkByDay = chartDays.map(d => records.filter(r => r.date === d).reduce((t, r) => t + sumL(r), 0));

  function saveAnimal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (animalForm.earTag.trim() && animals.some(a => a.earTag.toLowerCase() === animalForm.earTag.trim().toLowerCase() && a.id !== editingAnimalId)) { alert("This ear tag is already registered."); return; }
    const saved = { ...animalForm, id: editingAnimalId || makeAnimalId(animalForm.name, animalForm.category), earTag: animalForm.earTag.trim(), target: ["Cow", "In-calf Cow"].includes(animalForm.category) ? animalForm.target : "0" };
    setAnimals(prev => editingAnimalId ? prev.map(a => a.id === editingAnimalId ? saved : a) : [...prev, saved]);
    setAnimalForm(emptyAnimal); setEditingAnimalId(""); setShowAnimalForm(false);
  }
  function editAnimal(a: Animal) { setAnimalForm({ ...emptyAnimal, ...a }); setEditingAnimalId(a.id); setShowAnimalForm(true); }
  function deleteAnimal(id: string) {
    if (childrenOf(id).length) { alert("This animal has registered offspring. Change its status to Sold or Deceased instead of deleting it, to preserve parentage records."); return; }
    if (!confirm("Delete this animal and its linked production, feeding, breeding and health records?")) return;
    setAnimals(p => p.filter(a => a.id !== id)); setRecords(p => p.filter(r => r.cowId !== id));
    setFeedingRecords(p => p.map(r => ({ ...r, animalIds: r.animalIds.filter(x => x !== id) })).filter(r => r.animalIds.length));
    setBreedingRecords(p => p.filter(r => r.cowId !== id)); setDryPeriods(p => p.filter(r => r.cowId !== id)); setHealthRecords(p => p.filter(r => r.animalId !== id));
  }

  function saveBreedingEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!breedingCowId || !breedingDate) { alert("Select an animal and event date."); return; }
    const mother = animals.find(a => a.id === breedingCowId); if (!mother) return;
    let due = "";
    if (breedingEventType === "Pregnancy Diagnosis" && pregnancyResult === "Pregnant") { const service = latestService(breedingCowId, breedingDate); due = expectedCalvingDate || (service ? addDays(service.date, 283) : ""); if (!due) { alert("Enter an expected calving date because no service record was found."); return; } }
    if (breedingEventType === "Calving") {
      const diagnosis = latestDiagnosis(breedingCowId);
      if (!diagnosis || diagnosis.result !== "Pregnant" || diagnosis.date > breedingDate) { alert("Record a positive pregnancy diagnosis before recording calving."); return; }
      if (calfEarTag.trim() && animals.some(a => a.earTag.toLowerCase() === calfEarTag.trim().toLowerCase())) { alert("That calf ear tag is already registered. Enter a unique ear tag."); return; }
    }
    let calf: Animal | undefined;
    if (breedingEventType === "Calving") {
      const category: Stage = "Calf";
      const prefix = calfName.trim() ? calfName.trim().split(/\s+/).map(w => w[0]).join("").toUpperCase() : "CALF";
      let number = 1; let calfId = `${prefix}-${String(number).padStart(3, "0")}`;
      while (animals.some(a => a.id === calfId)) { number++; calfId = `${prefix}-${String(number).padStart(3, "0")}`; }
      calf = { id: calfId, name: calfName.trim(), earTag: calfEarTag.trim(), category, breed: calfBreed.trim() || mother.breed, dob: breedingDate, weight: calfWeight, target: "0", status: "Active", sex: calfSex, motherId: mother.id, fatherId: breedingSire.trim(), birthWeight: calfWeight, birthNotes: calfNotes.trim() || breedingNotes.trim() };
    }
    const record: BreedingRecord = { id: idFor("BREED"), cowId: breedingCowId, eventType: breedingEventType, date: breedingDate, sireOrBull: breedingSire.trim(), result: breedingEventType === "Pregnancy Diagnosis" ? pregnancyResult : undefined, expectedCalvingDate: due || undefined, notes: breedingNotes.trim(), calfId: calf?.id };
    setBreedingRecords(p => [...p, record]);
    if (breedingEventType === "Pregnancy Diagnosis") setAnimals(p => p.map(a => a.id === mother.id ? { ...a, category: pregnancyResult === "Pregnant" ? (a.category === "Heifer" || a.category === "In-calf Heifer" ? "In-calf Heifer" : "In-calf Cow") : (a.category === "In-calf Heifer" ? "Heifer" : a.category === "In-calf Cow" ? "Cow" : a.category) } : a));
    if (calf) { const registeredCalf = calf; setAnimals(p => [...p.map(a => a.id === mother.id ? { ...a, category: "Cow" as Stage, status: "Active" } : a), registeredCalf]); }
    if (breedingEventType === "Calving") setDryPeriods(p => { const open = [...p].filter(x => x.cowId === breedingCowId && x.status === "Dry" && !x.calvingDate && x.dryOffDate <= breedingDate).sort((a, b) => b.dryOffDate.localeCompare(a.dryOffDate))[0]; return open ? p.map(x => x.id === open.id ? { ...x, calvingDate: breedingDate, status: "Calved" } : x) : p; });
    setBreedingCowId(""); setBreedingSire(""); setBreedingNotes(""); setExpectedCalvingDate(""); setCalfName(""); setCalfEarTag(""); setCalfSex("Female"); setCalfBreed(""); setCalfWeight(""); setCalfNotes(""); setShowBreedingForm(false);
    alert(calf ? `Calving saved. ${calf.id} has been registered automatically and linked to ${mother.id}.` : "Breeding record saved successfully.");
  }
  function saveDryOff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const d = latestDiagnosis(dryOffCowId);
    if (!dryOffCowId || !dryOffDate || !d || d.result !== "Pregnant" || d.date > dryOffDate) { alert("A cow must have a positive pregnancy diagnosis before dry-off."); return; }
    if (isCowDryOnDate(dryOffCowId, dryOffDate) || dryPeriods.some(p => p.cowId === dryOffCowId && p.status === "Dry" && !p.calvingDate)) { alert("This cow already has an active dry period."); return; }
    setDryPeriods(p => [...p, { id: idFor("DRY"), cowId: dryOffCowId, dryOffDate, expectedCalvingDate: d.expectedCalvingDate, status: "Dry" }]); setDryOffCowId(""); alert("Dry-off record saved.");
  }

  const dailyRecords = records.filter(r => r.date === productionDate);
  const dailyTarget = milkingCows.reduce((s, a) => s + (Number(a.target) || 0), 0);
  const dailyActual = dailyRecords.filter(r => !isCowDryOnDate(r.cowId, r.date)).reduce((s, r) => s + r.sessions.reduce((x, v) => x + v.litres, 0), 0);
  const achievement = dailyTarget ? dailyActual / dailyTarget * 100 : 0;
  const dailyGap = dailyActual - dailyTarget;
  const periodRecords = records.filter(r => { if (reportPeriod === "Daily") return r.date === productionDate; const rd = new Date(`${r.date}T12:00:00`); const sd = new Date(`${productionDate}T12:00:00`); if (reportPeriod === "Weekly") { const start = new Date(sd); start.setDate(start.getDate() - 6); return rd >= start && rd <= sd; } return rd.getFullYear() === sd.getFullYear() && rd.getMonth() === sd.getMonth(); }).filter(r => !isCowDryOnDate(r.cowId, r.date));
  const periodTarget = periodRecords.reduce((s, r) => s + r.target, 0);
  const periodActual = periodRecords.reduce((s, r) => s + r.sessions.reduce((x, v) => x + v.litres, 0), 0);
  const performanceRecommendations = activeAnimals.map(c => {
    const assessmentEnd = productionDate || today;
    const cutoff = addDays(assessmentEnd, -29);
    const cowRows = records.filter(r => r.cowId === c.id && r.date >= cutoff && r.date <= assessmentEnd && !isCowDryOnDate(c.id, r.date));
    const recordedDays = new Set(cowRows.map(r => r.date)).size;
    const litres = cowRows.reduce((sum, r) => sum + r.sessions.reduce((x, session) => x + (Number(session.litres) || 0), 0), 0);
    const average = recordedDays ? litres / recordedDays : 0;
    const target = Number(c.target) || 0;
    const achievementRate = target > 0 && recordedDays ? average / target * 100 : null;
    const cowFeedRows = feedingRecords.filter(r => r.date >= cutoff && r.date <= assessmentEnd && r.animalIds.includes(c.id));
    const attributedFeedCost = cowFeedRows.reduce((sum, r) => sum + (Number(r.cost) || 0) / Math.max(r.animalIds.length, 1), 0);
    const cowHealthRows = healthRecords.filter(r => r.animalId === c.id);
    const outstandingHealth = cowHealthRows.filter(r => r.nextDate && r.nextDate <= assessmentEnd).sort((a, b) => b.nextDate.localeCompare(a.nextDate))[0];
    const recentHealth = cowHealthRows.filter(r => r.date >= cutoff && r.date <= assessmentEnd).sort((a, b) => b.date.localeCompare(a.date))[0];
    const latestPregnancy = breedingRecords.filter(r => r.cowId === c.id && r.eventType === "Pregnancy Diagnosis").sort((a, b) => b.date.localeCompare(a.date))[0];
    const pregnant = latestPregnancy?.result === "Pregnant" && !breedingRecords.some(r => r.cowId === c.id && r.eventType === "Calving" && r.date > latestPregnancy.date);
    const dry = isCowDryOnDate(c.id, assessmentEnd);
    const protectedStage = ["Calf", "Heifer", "In-calf Heifer", "In-calf Cow", "Bull"].includes(c.category) || pregnant || dry;
    const milkSales = financialRecords.filter(r => r.type === "Income" && r.category === "Milk Sales" && r.date >= cutoff && r.date <= assessmentEnd && (r.pricePerLitre || 0) > 0);
    const soldLitres = milkSales.reduce((sum, r) => sum + (r.litres || 0), 0);
    const milkRevenue = milkSales.reduce((sum, r) => sum + r.amount, 0);
    const estimatedPrice = soldLitres > 0 ? milkRevenue / soldLitres : 0;
    const estimatedMilkValue = estimatedPrice > 0 ? litres * estimatedPrice : null;
    const partialMargin = estimatedMilkValue === null ? null : estimatedMilkValue - attributedFeedCost;
    let status: "Strong performance" | "Monitor" | "Investigate" | "Review economics" | "Insufficient data" | "Not a sale candidate" = "Insufficient data";
    let reason = "Record at least 7 different days of milk production in the last 30 days to assess this animal.";
    if (protectedStage) {
      status = "Not a sale candidate";
      reason = dry ? "This animal is in a recorded dry period. Review its breeding and calving plan rather than comparing it with milking cows." : pregnant ? "A positive pregnancy diagnosis is recorded. Consider reproductive value and welfare before any herd decision." : `${c.category} animals should be assessed against age, growth and breeding goals, not milking-cow yield.`;
    } else if (recordedDays >= 7 && achievementRate !== null) {
      if (outstandingHealth) {
        status = "Investigate";
        reason = `A health follow-up (${outstandingHealth.type}: ${outstandingHealth.treatment}) is due or overdue. Resolve this and reassess production before considering an economic decision.`;
      } else if (achievementRate >= 90) {
        status = "Strong performance";
        reason = "Average daily milk is at least 90% of the animal's recorded target. Continue monitoring production, feed and health.";
      } else if (achievementRate < 60) {
        status = "Investigate";
        reason = "Average production is below 60% of target. Check illness, mastitis, feed quality, water, lactation stage and recording accuracy before any sale discussion.";
      } else {
        status = "Monitor";
        reason = "Production is between 60% and 89% of target. Review feed, health and recent production changes.";
      }
      if (partialMargin !== null && partialMargin < 0 && status !== "Investigate") {
        status = "Review economics";
        reason = "Estimated milk value is below attributed feed cost for this period. This is only a partial comparison; check missing feed, veterinary, labour and other costs before deciding.";
      }
    }
    return { cow: c, days: recordedDays, average, target, achievementRate, attributedFeedCost, estimatedMilkValue, partialMargin, outstandingHealth, recentHealth, cowFeedRows: cowFeedRows.length, pregnant, dry, status, reason };
  });
  function selectCow(id: string) { setCowId(id); const old = records.find(r => r.cowId === id && r.date === productionDate); const count = old?.frequency || 2; setFrequency(count); setSessionValues(old ? old.sessions.map(s => String(s.litres)) : Array(count).fill("")); setSessionTimes(old ? old.sessions.map((s, i) => s.time || defaultSessionTimes[i] || "") : defaultSessionTimes.slice(0, count)); }
  function saveProduction(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const cow = animals.find(a => a.id === cowId); if (!cow || isCowDryOnDate(cowId, productionDate)) { alert("Choose a cow that is not in a dry period on this date."); return; } if (sessionValues.length !== frequency || sessionValues.some(v => v.trim() === "" || !Number.isFinite(Number(v)) || Number(v) < 0)) { alert("Enter a valid non-negative quantity for every milking session."); return; } const sessions = sessionLabels.slice(0, frequency).map((label, i) => ({ label, time: sessionTimes[i] || defaultSessionTimes[i] || "", litres: Number(sessionValues[i]) })); const old = records.find(r => r.cowId === cowId && r.date === productionDate); setRecords(p => [...p.filter(r => !(r.cowId === cowId && r.date === productionDate)), { id: old?.id || `${cowId}-${productionDate}`, cowId, date: productionDate, frequency, sessions, target: Number(cow.target) || 0 }]); setCowId(""); setSessionValues(Array(frequency).fill("")); setSessionTimes(defaultSessionTimes.slice(0, frequency)); alert("Milk production saved."); }

  const activeSilagePlan = silagePlan ?? defaultSilagePlan;
  const silageEstimate = calculateSilage(activeSilagePlan);
  function updateSilageField(key: keyof SilagePlan, value: string) {
    setSilagePlan(previous => ({ ...defaultSilagePlan, ...previous, [key]: value }));
    setSilageMessage("");
  }
  function addSilageBatchToInventory() {
    const stock = silageEstimate.usableKg;
    const costPerUnit = silageEstimate.costPerUsableKg;
    if (!silageEstimate.canAddToInventory || stock === null || costPerUnit === null) return;
    const dateSuffix = today || "new batch";
    if (!confirm(`Add ${stock.toFixed(2)} kg of ${activeSilagePlan.feedName.trim()} (${dateSuffix}) to Feed Inventory at ${money(costPerUnit)} per kg?`)) return;
    const unit = "Kilogram (kg)";
    setFeedItems(previous => [...previous, {
      id: idFor("FEED"),
      name: `${activeSilagePlan.feedName.trim()} - ${dateSuffix}`,
      unit,
      purchaseUnit: unit,
      feedingUnit: unit,
      stock,
      minStock: Number(activeSilagePlan.minimumStockKg) || 0,
      costPerUnit,
      conversionToStock: 1,
    }]);
    setActive("Feed Management");
    setSubTab(previous => ({ ...previous, "Feed Management": "Feed Calculator" }));
    setSilageMessage("Batch added to Feed Inventory and is ready to use in Feed Calculator.");
  }
  const sameUnit = newFeed.purchaseUnit.trim() !== "" && newFeed.purchaseUnit.trim().toLowerCase() === newFeed.feedingUnit.trim().toLowerCase();
  function addFeed(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const stock = Number(newFeed.stock), min = Number(newFeed.minStock), cost = Number(newFeed.costPerUnit), conversion = newFeed.purchaseUnit.trim().toLowerCase() === newFeed.feedingUnit.trim().toLowerCase() ? 1 : Number(newFeed.conversionToStock); if (!newFeed.name.trim() || !newFeed.purchaseUnit.trim() || !newFeed.feedingUnit.trim() || !Number.isFinite(stock) || !Number.isFinite(min) || !Number.isFinite(cost) || stock < 0 || min < 0 || cost < 0 || !Number.isFinite(conversion) || conversion <= 0) { alert("Enter valid feed details and a conversion greater than zero."); return; } setFeedItems(p => [...p, { id: idFor("FEED"), name: newFeed.name.trim(), unit: newFeed.purchaseUnit, purchaseUnit: newFeed.purchaseUnit, feedingUnit: newFeed.feedingUnit, stock, minStock: min, costPerUnit: cost, conversionToStock: conversion }]); setNewFeed({ name: "", purchaseUnit: "Bag", feedingUnit: "Kilogram (kg)", stock: "", minStock: "", costPerUnit: "", conversionToStock: "" }); setShowFeedForm(false); }
  const selectedFeed = feedItems.find(f => f.id === selectedFeedId);
  const feedingAnimalIds = feedingMode === "Individual" ? selectedAnimals.slice(0, 1) : selectedAnimals;
  const feedQuantity = Number(quantityPerAnimal) || 0;
  const feedTotal = feedQuantity * feedingAnimalIds.length;
  const stockDeduction = selectedFeed ? feedTotal * (selectedFeed.conversionToStock || 1) : 0;
  const feedCost = selectedFeed ? stockDeduction * selectedFeed.costPerUnit : 0;
  const eligibleAnimals = activeAnimals.filter(a => groupCategory === "All Active Animals" || a.category === groupCategory);
  const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x));
  const avgMilk = (id: string) => {
    const cutoff = addDays(today, -6);
    const rows = records.filter(r => r.cowId === id && r.date >= cutoff && r.date <= today);
    const days = new Set(rows.map(r => r.date)).size;
    const litres = rows.reduce((s, r) => s + r.sessions.reduce((x, v) => x + (Number(v.litres) || 0), 0), 0);
    return days ? litres / days : 0;
  };
  const feedGroups = [
    { key: "milking", label: "Milking cows", animals: activeCows.filter(c => !isCowDryOnDate(c.id, today)) },
    { key: "dry", label: "Dry cows", animals: dryCows },
    { key: "in-calf-heifer", label: "In-calf heifers", animals: activeAnimals.filter(a => a.category === "In-calf Heifer") },
    { key: "heifer", label: "Heifers", animals: activeAnimals.filter(a => a.category === "Heifer") },
    { key: "calf", label: "Calves", animals: activeAnimals.filter(a => a.category === "Calf") },
    { key: "bull", label: "Bulls", animals: activeAnimals.filter(a => a.category === "Bull") },
  ].filter(g => g.animals.length > 0);
  const groupLitres = (g: { key: string; animals: Animal[] }) => g.key === "milking" ? g.animals.reduce((s, a) => s + avgMilk(a.id), 0) : 0;
  const autoStart = addDays(today, -6);
  const recentFeeding = feedingRecords.filter(r => r.date >= autoStart && r.date <= today);
  const autoRation = (g: { animals: Animal[] }, feedId: string) => {
    const ids = new Set(g.animals.map(a => a.id));
    const animalDays = new Set<string>();
    let total = 0;
    recentFeeding.forEach(r => r.animalIds.forEach(id => {
      if (!ids.has(id)) return;
      animalDays.add(`${id}|${r.date}`);
      if (r.feedId === feedId) total += r.quantityPerAnimal || 0;
    }));
    return animalDays.size ? total / animalDays.size : 0;
  };
  const autoAvailable = feedGroups.some(g => feedItems.some(f => autoRation(g, f.id) > 0));
  const rationRows: RationRow[] = [];
  feedGroups.forEach(g => feedItems.forEach(f => {
    const cfg = rationPlans[g.key]?.[f.id];
    const manual = cfg?.perAnimal;
    const perAnimal = manual !== undefined && manual !== "" ? Number(manual) || 0 : autoRation(g, f.id);
    const perLitre = g.key === "milking" ? Number(cfg?.perLitre) || 0 : 0;
    if (perAnimal <= 0 && perLitre <= 0) return;
    const feedingQty = perAnimal * g.animals.length + perLitre * groupLitres(g);
    const stockQty = feedingQty * (f.conversionToStock || 1);
    rationRows.push({ groupKey: g.key, groupLabel: g.label, animalIds: g.animals.map(a => a.id), animalCount: g.animals.length, feed: f, perAnimal, perLitre, feedingQty, stockQty, cost: stockQty * f.costPerUnit });
  }));
  const rationDailyCost = rationRows.reduce((s, r) => s + r.cost, 0);
  const rationByFeed = feedItems.map(f => { const rows = rationRows.filter(r => r.feed.id === f.id); const stockPerDay = rows.reduce((s, r) => s + r.stockQty, 0); return { feed: f, feedingQty: rows.reduce((s, r) => s + r.feedingQty, 0), stockPerDay, cost: rows.reduce((s, r) => s + r.cost, 0), daysLeft: stockPerDay > 0 ? f.stock / stockPerDay : null }; }).filter(x => x.stockPerDay > 0);
  const milkingGroup = feedGroups.find(g => g.key === "milking");
  const milkingLitres = milkingGroup ? groupLitres(milkingGroup) : 0;
  const milkingFeedCost = rationRows.filter(r => r.groupKey === "milking").reduce((s, r) => s + r.cost, 0);
  const feedCostPerLitre = milkingLitres > 0 && milkingFeedCost > 0 ? milkingFeedCost / milkingLitres : null;
  function setRation(groupKey: string, feedId: string, field: "perAnimal" | "perLitre", value: string) {
    setRationPlans(p => { const prev = p[groupKey]?.[feedId] ?? { perAnimal: "", perLitre: "" }; return { ...p, [groupKey]: { ...(p[groupKey] || {}), [feedId]: { ...prev, [field]: value } } }; });
  }
  function applyRationToday() {
    if (!today || !rationRows.length) { alert("Enter a ration for at least one group first."); return; }
    const fresh = rationRows.filter(r => !feedingRecords.some(x => x.date === today && x.feedId === r.feed.id && x.mode === "Group" && sameIds(x.animalIds, r.animalIds)));
    if (!fresh.length) { alert("Today's ration is already recorded, so nothing was added twice."); return; }
    const need: Record<string, number> = {};
    fresh.forEach(r => { need[r.feed.id] = (need[r.feed.id] || 0) + r.stockQty; });
    const short = feedItems.filter(f => (need[f.id] || 0) > f.stock + 1e-9);
    if (short.length) { alert(`Not enough stock for: ${short.map(f => f.name).join(", ")}. Restock first or reduce the ration.`); return; }
    const newRecords: FeedingRecord[] = fresh.map((r, i) => ({ id: `${idFor("FEEDING")}-${i}`, date: today, feedId: r.feed.id, animalIds: r.animalIds, mode: "Group", quantityPerAnimal: r.feedingQty / r.animalCount, totalQuantity: r.feedingQty, cost: r.cost, feedingUnit: r.feed.feedingUnit, stockDeducted: r.stockQty, stockUnit: r.feed.purchaseUnit }));
    setFeedingRecords(p => [...newRecords, ...p]);
    setFeedItems(p => p.map(f => need[f.id] ? { ...f, stock: f.stock - need[f.id] } : f));
    alert(`Recorded today's feeding for ${fresh.length} ration line(s) and deducted the stock.`);
  }
  const mpStart = milkCalc.period === "month" ? `${today.slice(0, 7)}-01` : addDays(today, milkCalc.period === "7" ? -6 : -29);
  const mpIn = (d: string) => !!today && d >= mpStart && d <= today;
  const mpPeriodLabel = milkCalc.period === "7" ? "the last 7 days" : milkCalc.period === "30" ? "the last 30 days" : "this month";
  const mpRecords = records.filter(r => mpIn(r.date) && !isCowDryOnDate(r.cowId, r.date));
  const mpLitres = mpRecords.reduce((s, r) => s + r.sessions.reduce((x, v) => x + (Number(v.litres) || 0), 0), 0);
  const mpDays = new Set(mpRecords.map(r => r.date)).size;
  const mpCowDays = new Set(mpRecords.map(r => `${r.cowId}|${r.date}`)).size;
  const mpSales = financialRecords.filter(r => mpIn(r.date) && r.type === "Income" && r.category === "Milk Sales");
  const mpSoldLitres = mpSales.reduce((s, r) => s + (r.litres || 0), 0);
  const mpSalesRevenue = mpSales.reduce((s, r) => s + r.amount, 0);
  const mpAvgPrice = mpSoldLitres > 0 ? mpSalesRevenue / mpSoldLitres : 0;
  const mpEstPrice = Number(milkCalc.estPrice) || 0;
  const mpPriceUsed = milkCalc.basis === "sales" ? mpAvgPrice : (mpEstPrice || mpAvgPrice);
  const mpSaleLitres = milkCalc.basis === "sales" ? mpSoldLitres : mpLitres;
  const mpRevenue = milkCalc.basis === "sales" ? mpSalesRevenue : mpLitres * mpPriceUsed;
  const mpFeedRecords = feedingRecords.filter(r => mpIn(r.date));
  const mpFeedAll = mpFeedRecords.reduce((s, r) => s + r.cost, 0);
  const mpFeedMilking = mpFeedRecords.reduce((s, r) => {
    const n = r.animalIds.filter(id => { const a = animals.find(x => x.id === id); return !!a && (a.category === "Cow" || a.category === "In-calf Cow") && !isCowDryOnDate(id, r.date); }).length;
    return s + (r.animalIds.length ? r.cost * n / r.animalIds.length : 0);
  }, 0);
  const mpExpenseByCat: Record<string, number> = {};
  financialRecords.filter(r => mpIn(r.date) && r.type === "Expense").forEach(r => { mpExpenseByCat[r.category] = (mpExpenseByCat[r.category] || 0) + r.amount; });
  const mpOther = Object.values(mpExpenseByCat).reduce((s, v) => s + v, 0);
  const mpTotalCost = mpFeedAll + mpOther;
  const mpProfit = mpRevenue - mpTotalCost;
  const mpCostPerLitre = mpLitres > 0 ? mpTotalCost / mpLitres : null;
  const mpBreakEven = mpSaleLitres > 0 ? mpTotalCost / mpSaleLitres : null;
  const mpProfitPerLitre = mpSaleLitres > 0 ? mpProfit / mpSaleLitres : null;
  const mpMarginOverFeed = mpSaleLitres > 0 ? (mpRevenue - mpFeedMilking) / mpSaleLitres : null;
  const mpFeedPerLitre = mpLitres > 0 ? mpFeedMilking / mpLitres : null;
  const mpWhatIfPrice = Number(milkCalc.whatIf) || 0;
  const mpWhatIfProfit = mpWhatIfPrice > 0 && mpSaleLitres > 0 ? mpWhatIfPrice * mpSaleLitres - mpTotalCost : null;
  const mpUnsold = mpLitres - mpSoldLitres;
  const mpReady = mpLitres > 0 && mpSaleLitres > 0 && mpPriceUsed > 0;
  const mpNotes: string[] = [];
  if (!mpLitres) mpNotes.push("No milk production is recorded for this period. Add it under Record Milk Production.");
  if (milkCalc.basis === "sales" && mpLitres > 0 && !mpSoldLitres) mpNotes.push("No milk sales are recorded for this period. Add them in Financial Management as Milk Sales, or switch to an estimated price.");
  if (milkCalc.basis === "estimate" && !mpPriceUsed) mpNotes.push("Enter an estimated price per litre to see revenue and profit.");
  if (milkCalc.basis === "sales" && mpLitres > 0 && mpSoldLitres > mpLitres * 1.05) mpNotes.push("Recorded sales are higher than recorded production. Check both for missing or mistyped entries.");
  if (milkCalc.basis === "sales" && mpLitres > 0 && mpSoldLitres > 0 && mpUnsold > mpLitres * 0.15) mpNotes.push(`${mpUnsold.toFixed(0)} L of the milk produced is not recorded as sold. It may have gone to calves, home use or spoilage.`);
  if (mpLitres > 0 && mpTotalCost === 0) mpNotes.push("No feeding or expense records exist for this period, so profit will look higher than it really is.");
  const perL = (n: number | null) => n === null ? "-" : money(n);
  const calcBox = (label: string, value: string, bg = "bg-slate-50") => <div className={`rounded-lg p-4 ${bg}`}><p className="text-sm text-slate-500">{label}</p><strong className="text-xl">{value}</strong></div>;
  const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const addMonths = (s: string, n: number) => { if (!s) return ""; const d = new Date(`${s}T12:00:00`); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return ymd(d); };
  const dayDiff = (a: string, b: string) => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);
  const n1 = (x: number) => String(Math.round(x * 10) / 10);

  // ---------- Maintenance Cost Calculator (Finance + Feed + Animal Health) ----------
  const mcStart = maintPeriod === "year" ? `${today.slice(0, 4)}-01-01` : addDays(today, maintPeriod === "30" ? -29 : -89);
  const mcIn = (d: string) => !!today && d >= mcStart && d <= today;
  const mcLabel = maintPeriod === "30" ? "the last 30 days" : maintPeriod === "90" ? "the last 90 days" : "this year";
  const mcPeriodDays = today ? dayDiff(mcStart, today) + 1 : 0;
  const mcAnimalDays = (a: Animal) => { if (!today) return 0; const from = a.dob && a.dob > mcStart ? a.dob : mcStart; return from > today ? 0 : dayDiff(from, today) + 1; };
  const mcFeedAll = feedingRecords.filter(r => mcIn(r.date));
  const mcFeedBy: Record<string, number> = {};
  mcFeedAll.forEach(r => { const n = Math.max(r.animalIds.length, 1); r.animalIds.forEach(id => { mcFeedBy[id] = (mcFeedBy[id] || 0) + r.cost / n; }); });
  const mcExpenses = financialRecords.filter(r => mcIn(r.date) && r.type === "Expense");
  const mcVet = mcExpenses.filter(r => r.category === "Veterinary & Medicine").reduce((s, r) => s + r.amount, 0);
  const mcShared = mcExpenses.filter(r => r.category !== "Veterinary & Medicine").reduce((s, r) => s + r.amount, 0);
  const mcHealthBy: Record<string, number> = {};
  healthRecords.filter(r => mcIn(r.date)).forEach(r => { mcHealthBy[r.animalId] = (mcHealthBy[r.animalId] || 0) + 1; });
  const mcHealthTotal = activeAnimals.reduce((s, a) => s + (mcHealthBy[a.id] || 0), 0);
  const mcDaysTotal = activeAnimals.reduce((s, a) => s + mcAnimalDays(a), 0);
  const mcRows = activeAnimals.map(a => {
    const days = mcAnimalDays(a); const feed = mcFeedBy[a.id] || 0;
    const vet = mcHealthTotal > 0 ? mcVet * (mcHealthBy[a.id] || 0) / mcHealthTotal : (mcDaysTotal > 0 ? mcVet * days / mcDaysTotal : 0);
    const other = mcDaysTotal > 0 ? mcShared * days / mcDaysTotal : 0;
    const total = feed + vet + other;
    return { a, days, treatments: mcHealthBy[a.id] || 0, feed, vet, other, total, perDay: days > 0 ? total / days : 0, producing: (a.category === "Cow" || a.category === "In-calf Cow") && !isCowDryOnDate(a.id, today) };
  }).sort((x, y) => y.total - x.total);
  const mcGroupName = (r: { a: Animal; producing: boolean }) => r.producing ? "Milking cows" : (r.a.category === "Cow" || r.a.category === "In-calf Cow") ? "Dry cows" : r.a.category === "Bull" ? "Bulls" : r.a.category === "Calf" ? "Calves" : "Heifers";
  const mcGroups = ["Milking cows", "Dry cows", "Heifers", "Calves", "Bulls"].map(name => { const rows = mcRows.filter(r => mcGroupName(r) === name); const total = rows.reduce((s, r) => s + r.total, 0); const days = rows.reduce((s, r) => s + r.days, 0); return { name, count: rows.length, total, perDay: days > 0 ? total / days : 0 }; }).filter(g => g.count > 0);
  const mcHerdTotal = mcRows.reduce((s, r) => s + r.total, 0);
  const mcHerdPerDay = mcPeriodDays > 0 ? mcHerdTotal / mcPeriodDays : 0;
  const mcNonProducing = mcRows.filter(r => !r.producing).reduce((s, r) => s + r.total, 0);
  const mcFeedAssigned = mcRows.reduce((s, r) => s + r.feed, 0);
  const mcFeedLost = mcFeedAll.reduce((s, r) => s + r.cost, 0) - mcFeedAssigned;
  const mcNotes: string[] = [];
  if (!activeAnimals.length) mcNotes.push("Register animals in Herd Management to see costs per animal.");
  if (activeAnimals.length && !mcFeedAll.length && !mcExpenses.length) mcNotes.push("No feeding or expense records exist for this period, so the costs shown are zero.");
  if (mcFeedLost > 1) mcNotes.push(`${money(mcFeedLost)} of feed cost went to animals that are no longer active, so it is not in the herd total above.`);
  if (mcVet > 0 && mcHealthTotal === 0) mcNotes.push("Veterinary and medicine costs are shared equally because no treatments are recorded in Animal Health for this period.");

  // ---------- Herd Growth Calculator (Herd + Breeding & Calving) ----------
  const hgHorizon = Number(growthCalc.horizon) || 12;
  const hgCalfMonths = Number(growthCalc.calfMonths) > 0 ? Number(growthCalc.calfMonths) : 6;
  const hgSellMales = growthCalc.sellMales;
  const hgCalvingsByCow: Record<string, string[]> = {};
  breedingRecords.filter(r => r.eventType === "Calving").forEach(r => { (hgCalvingsByCow[r.cowId] = hgCalvingsByCow[r.cowId] || []).push(r.date); });
  Object.values(hgCalvingsByCow).forEach(ds => ds.sort());
  const hgIntervals: number[] = [];
  Object.values(hgCalvingsByCow).forEach(ds => { for (let i = 1; i < ds.length; i++) { const g = dayDiff(ds[i - 1], ds[i]); if (g >= 250 && g <= 700) hgIntervals.push(g); } });
  const hgAutoInterval = hgIntervals.length ? Math.round(hgIntervals.reduce((s, v) => s + v, 0) / hgIntervals.length) : 0;
  const hgFirstAges: number[] = [];
  Object.entries(hgCalvingsByCow).forEach(([id, ds]) => { const a = animals.find(x => x.id === id); if (a?.dob && ds.length) { const m = dayDiff(a.dob, ds[0]) / 30.4; if (m >= 12 && m <= 60) hgFirstAges.push(m); } });
  const hgAutoFirst = hgFirstAges.length ? Math.round(hgFirstAges.reduce((s, v) => s + v, 0) / hgFirstAges.length) : 0;
  const hgInterval = Number(growthCalc.interval) > 0 ? Number(growthCalc.interval) : (hgAutoInterval || 395);
  const hgFirstMonths = Number(growthCalc.firstCalving) > 0 ? Number(growthCalc.firstCalving) : (hgAutoFirst || 24);
  const hgOffspring = animals.filter(a => a.motherId && (a.sex === "Female" || a.sex === "Male"));
  const hgFemaleShare = hgOffspring.length >= 6 ? hgOffspring.filter(a => a.sex === "Female").length / hgOffspring.length : 0.5;
  const hgEnd = today ? addMonths(today, hgHorizon) : "";
  const hgEvents: { date: string; w: number }[] = [];
  const hgCowAt: Record<string, string> = {};
  let hgOverdue = 0, hgHeiferLate = 0, hgNoPlan = 0;
  const hgAddCycle = (start: string, w: number, depth: number) => {
    let d = start;
    while (d && d <= hgEnd) {
      hgEvents.push({ date: d, w });
      const m = addMonths(d, hgFirstMonths);
      if (depth < 3 && m <= hgEnd) hgAddCycle(m, w * hgFemaleShare, depth + 1);
      d = addDays(d, hgInterval);
    }
  };
  if (today) {
    activeAnimals.filter(a => a.sex !== "Male" && a.category !== "Calf" && a.category !== "Bull").forEach(a => {
      const isHeifer = a.category === "Heifer" || a.category === "In-calf Heifer";
      const diag = breedingRecords.filter(r => r.cowId === a.id && r.eventType === "Pregnancy Diagnosis").sort((x, y) => y.date.localeCompare(x.date))[0];
      const calvedSince = !!diag && breedingRecords.some(r => r.cowId === a.id && r.eventType === "Calving" && r.date > diag.date);
      const last = (hgCalvingsByCow[a.id] || []).slice(-1)[0];
      let next = "";
      if (diag && diag.result === "Pregnant" && diag.expectedCalvingDate && !calvedSince) next = diag.expectedCalvingDate < today ? today : diag.expectedCalvingDate;
      else if (!isHeifer && last) { const c = addDays(last, hgInterval); if (c >= today) next = c; else hgOverdue++; }
      else if (isHeifer && a.dob) { const c = addMonths(a.dob, hgFirstMonths); if (c >= today) next = c; else hgHeiferLate++; }
      else hgNoPlan++;
      if (next) { if (isHeifer) hgCowAt[a.id] = next; hgAddCycle(next, 1, 0); }
    });
    activeAnimals.filter(a => a.category === "Calf" && a.dob).forEach(a => {
      if (addMonths(a.dob, hgCalfMonths) <= today) return;
      const fw = a.sex === "Female" ? 1 : a.sex === "Male" ? 0 : hgFemaleShare;
      const fc = addMonths(a.dob, hgFirstMonths);
      if (fw > 0 && fc >= today && fc <= hgEnd) hgAddCycle(fc, fw, 1);
    });
  }
  const hgOldCalves = activeAnimals.filter(a => a.category === "Calf" && a.dob && addMonths(a.dob, hgCalfMonths) <= today).length;
  const hgSnapshot = (T: string) => {
    const s = { calves: 0, heifers: 0, cows: 0, males: 0 };
    const base = T <= today;
    activeAnimals.forEach(a => {
      if (a.category === "Bull") { s.males += 1; return; }
      if (a.category === "Cow" || a.category === "In-calf Cow") { s.cows += 1; return; }
      if (a.category === "Heifer" || a.category === "In-calf Heifer") { const c = hgCowAt[a.id]; if (!base && c && c <= T) s.cows += 1; else s.heifers += 1; return; }
      const fw = a.sex === "Female" ? 1 : a.sex === "Male" ? 0 : hgFemaleShare;
      const end = a.dob ? addMonths(a.dob, hgCalfMonths) : "";
      if (base || !end || end <= today || T < end) { s.calves += 1; return; }
      if (T < addMonths(a.dob, hgFirstMonths)) s.heifers += fw; else s.cows += fw;
      if (!hgSellMales) s.males += 1 - fw;
    });
    if (!base) hgEvents.forEach(e => {
      if (e.date > T) return;
      const fw = e.w * hgFemaleShare;
      if (T < addMonths(e.date, hgCalfMonths)) s.calves += e.w;
      else { if (T < addMonths(e.date, hgFirstMonths)) s.heifers += fw; else s.cows += fw; if (!hgSellMales) s.males += e.w - fw; }
    });
    return s;
  };
  const hgStart = hgSnapshot(today);
  const hgRows = today ? Array.from({ length: hgHorizon }, (_, i) => {
    const T = addMonths(today, i + 1); const prev = i === 0 ? addDays(today, -1) : addMonths(today, i);
    const s = hgSnapshot(T);
    return { T, births: hgEvents.filter(e => e.date > prev && e.date <= T).reduce((x, e) => x + e.w, 0), ...s, total: s.calves + s.heifers + s.cows + s.males };
  }) : [];
  const hgStartTotal = hgStart.calves + hgStart.heifers + hgStart.cows + hgStart.males;
  const hgEndRow = hgRows[hgRows.length - 1];
  const hgBirthsTotal = hgEvents.reduce((s, e) => s + e.w, 0);
  const hgNotes: string[] = [];
  if (!activeAnimals.length) hgNotes.push("Register animals in Herd Management to see a projection.");
  if (hgOverdue) hgNotes.push(`${hgOverdue} cow(s) have calved before but have no pregnancy recorded and are past their usual next calving date, so they are not included. Record their breeding events to include them.`);
  if (hgHeiferLate) hgNotes.push(`${hgHeiferLate} heifer(s) are older than the usual age at first calving and are not recorded pregnant, so they are not included.`);
  if (hgNoPlan) hgNotes.push(`${hgNoPlan} breeding animal(s) have no calving history, pregnancy record or birth date, so no calvings can be projected for them.`);
  if (hgOldCalves) hgNotes.push(`${hgOldCalves} calf/calves are older than ${hgCalfMonths} months but still marked as calves. Update their life stage so the projection is accurate.`);
  function saveFeeding(e: FormEvent<HTMLFormElement>) { e.preventDefault(); if (!selectedFeed || !feedingAnimalIds.length || feedQuantity <= 0) { alert("Select a feed, animals and a valid quantity."); return; } if (stockDeduction > selectedFeed.stock) { alert("There is not enough feed stock for this entry."); return; } const r: FeedingRecord = { id: idFor("FEEDING"), date: feedingDate, feedId: selectedFeed.id, animalIds: feedingAnimalIds, mode: feedingMode, quantityPerAnimal: feedQuantity, totalQuantity: feedTotal, cost: feedCost, feedingUnit: selectedFeed.feedingUnit, stockDeducted: stockDeduction, stockUnit: selectedFeed.purchaseUnit }; setFeedingRecords(p => [r, ...p]); setFeedItems(p => p.map(f => f.id === selectedFeed.id ? { ...f, stock: f.stock - stockDeduction } : f)); setSelectedAnimals([]); setQuantityPerAnimal(""); setSelectedFeedId(""); setShowFeedingForm(false); alert("Feeding saved and stock deducted."); }
  const lowStockItems = feedItems.filter(f => f.stock <= f.minStock);
  const todayFeedRecords = feedingRecords.filter(r => r.date === today);
  const todayFeedCost = todayFeedRecords.reduce((s, r) => s + r.cost, 0);
  const totalFeedValue = feedItems.reduce((s, f) => s + f.stock * f.costPerUnit, 0);
  const feedName = (id: string) => feedItems.find(f => f.id === id)?.name || "Deleted feed item";

  function saveFinance(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const milk = financeType === "Income" && financeCategory === "Milk Sales"; const litres = Number(milkLitresSold), price = Number(milkPricePerLitre), amount = milk ? litres * price : Number(financeAmount); if (!financeDate || !Number.isFinite(amount) || amount <= 0 || (milk && (!Number.isFinite(litres) || litres <= 0 || !Number.isFinite(price) || price <= 0))) { alert("Enter a valid transaction."); return; } setFinancialRecords(p => [{ id: idFor("FIN"), date: financeDate, type: financeType, category: financeCategory, description: financeDescription.trim() || financeCategory, amount, ...(milk ? { litres, pricePerLitre: price } : {}) }, ...p]); setFinanceDescription(""); setFinanceAmount(""); setMilkLitresSold(""); setMilkPricePerLitre(""); setShowFinanceForm(false); }
  function inFinancePeriod(date: string) { if (financePeriod === "Daily") return date === financeDate; const d = new Date(`${date}T12:00:00`), selected = new Date(`${financeDate}T12:00:00`); if (financePeriod === "Weekly") { const start = new Date(selected); start.setDate(start.getDate() - 6); return d >= start && d <= selected; } return d.getFullYear() === selected.getFullYear() && d.getMonth() === selected.getMonth(); }
  const financeRows = financialRecords.filter(r => inFinancePeriod(r.date));
  const feedRows = feedingRecords.filter(r => inFinancePeriod(r.date));
  const totalIncome = financeRows.filter(r => r.type === "Income").reduce((s, r) => s + r.amount, 0);
  const otherExpenses = financeRows.filter(r => r.type === "Expense").reduce((s, r) => s + r.amount, 0);
  const feedExpense = feedRows.reduce((s, r) => s + r.cost, 0);
  const netProfit = totalIncome - otherExpenses - feedExpense;
  const milkRows = financeRows.filter(r => r.type === "Income" && r.category === "Milk Sales");
  const milkIncome = milkRows.reduce((s, r) => s + r.amount, 0);
  const milkSold = milkRows.reduce((s, r) => s + (r.litres || 0), 0);

  function saveHealth(e: FormEvent<HTMLFormElement>) { e.preventDefault(); if (!healthAnimalId || !healthDate || !healthTreatment.trim()) { alert("Select an animal, date and treatment/activity."); return; } setHealthRecords(p => [{ id: idFor("HEALTH"), animalId: healthAnimalId, date: healthDate, type: healthType, treatment: healthTreatment.trim(), medicine: healthMedicine.trim(), nextDate: healthNextDate, notes: healthNotes.trim() }, ...p]); setHealthAnimalId(""); setHealthTreatment(""); setHealthMedicine(""); setHealthNextDate(""); setHealthNotes(""); setShowHealthForm(false); }

  const deskMonthRecords = records.filter(r => r.date.startsWith(deskMonth));
  const deskMonthFeedRecords = feedingRecords.filter(r => r.date.startsWith(deskMonth));
  const deskMonthFinanceRecords = financialRecords.filter(r => r.date.startsWith(deskMonth));
  const deskMonthMilk = deskMonthRecords.reduce((sum, r) => sum + r.sessions.reduce((n, session) => n + session.litres, 0), 0);
  const deskMonthIncome = deskMonthFinanceRecords.filter(r => r.type === "Income").reduce((sum, r) => sum + r.amount, 0);
  const deskMonthExpenses = deskMonthFinanceRecords.filter(r => r.type === "Expense").reduce((sum, r) => sum + r.amount, 0) + deskMonthFeedRecords.reduce((sum, r) => sum + r.cost, 0);
  const deskMonthProfit = deskMonthIncome - deskMonthExpenses;

  // One shared farm-data snapshot feeds Farmer's Desk from the records used by
  // the individual modules. Each module continues to own its entry forms while
  // this aggregate gives the decision centre a single source to analyse.
  const farmData = {
    animals,
    milkProduction: records,
    feedInventory: feedItems,
    feeding: feedingRecords,
    finances: financialRecords,
    breeding: breedingRecords,
    dryPeriods,
    animalHealth: healthRecords,
  };
  const farmDataConnections = [
    { module: "Herd Management", description: "Animal register and life stages", count: farmData.animals.length, unit: "animals" },
    { module: "Milk Production", description: "Daily milk and milking-session records", count: farmData.milkProduction.length, unit: "production records" },
    { module: "Feed Management", description: "Feed stock and feeding history", count: farmData.feedInventory.length + farmData.feeding.length, unit: "inventory and feeding records", detail: `${farmData.feedInventory.length} feed items · ${farmData.feeding.length} feeding records` },
    { module: "Financial Management", description: "Recorded farm income and expenses", count: farmData.finances.length, unit: "transactions" },
    { module: "Breeding & Calving", description: "Breeding events and dry periods", count: farmData.breeding.length + farmData.dryPeriods.length, unit: "breeding and dry-period records", detail: `${farmData.breeding.length} breeding events · ${farmData.dryPeriods.length} dry periods` },
    { module: "Animal Health", description: "Treatments and follow-up schedules", count: farmData.animalHealth.length, unit: "health records" },
  ];
  const healthDue = healthRecords.filter(r => r.nextDate && r.nextDate >= today).sort((a, b) => a.nextDate.localeCompare(b.nextDate));
  const deskAnimalPerformance = performanceRecommendations;
  const deskReviewAnimals = deskAnimalPerformance.filter(x => x.status === "Review economics");
  const deskInvestigateAnimals = deskAnimalPerformance.filter(x => x.status === "Investigate");
  const deskMonitorAnimals = deskAnimalPerformance.filter(x => x.status === "Monitor");
  const deskKeepAnimals = deskAnimalPerformance.filter(x => x.status === "Strong performance");
  const deskAlerts = [
    ...lowStockItems.map(f => ({ level: "warning", title: `Low feed stock: ${f.name}`, detail: `Remaining stock is ${f.stock} ${f.purchaseUnit}; minimum level is ${f.minStock}.`, source: "Feed Management" })),
    ...healthDue.map(r => ({ level: "info", title: `Health follow-up: ${animalName(r.animalId)}`, detail: `${r.type}: ${r.treatment}. Due ${formatDate(r.nextDate)}.`, source: "Animal Health" })),
    ...(mpReady && mpTotalCost > 0 && mpProfit < 0 ? [{ level: "warning", title: "Milk income is below farm costs", detail: `For ${mpPeriodLabel}, costs exceed milk revenue by ${money(-mpProfit)}. Break-even price is about ${money(mpBreakEven || 0)} per litre.`, source: "Milk Profit Calculator" }] : []),
    ...rationByFeed.filter(x => x.daysLeft !== null && x.daysLeft < 7).map(x => ({ level: "warning", title: `Feed running low: ${x.feed.name}`, detail: `About ${(x.daysLeft as number).toFixed(1)} days of stock left at your planned ration.`, source: "Feed Calculator" })),
    ...dueSoon.map(r => ({ level: "info", title: `Calving approaching: ${animalName(r.cowId)}`, detail: `Expected calving date: ${formatDate(r.expectedCalvingDate || "")}.`, source: "Breeding & Calving" })),
    ...deskInvestigateAnimals.map(x => ({ level: "warning", title: `Investigate: ${animalName(x.cow.id)}`, detail: x.reason, source: "Milk Production + Animal Health" })),
    ...deskReviewAnimals.map(x => ({ level: "warning", title: `Review feed economics: ${animalName(x.cow.id)}`, detail: x.reason, source: "Milk Production + Feed Management + Finance" })),
  ];
  function saveDeskSettings(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (notificationSettings.emailEnabled && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notificationSettings.email)) { alert("Enter a valid email address or switch off email notifications."); return; }
    if (notificationSettings.smsEnabled && notificationSettings.phone.replace(/\D/g, "").length < 9) { alert("Enter a valid phone number or switch off SMS notifications."); return; }
    localStorage.setItem("dairy-farmers-desk-notifications", JSON.stringify(notificationSettings));
    setDeskSettingsSaved(true);
    alert("Notification preferences saved on this device. Automatic email/SMS delivery will be enabled after a messaging service is connected.");
  }
  const inputLabel = (label: string, child: ReactNode) => <label className="text-sm font-medium">{label}{child}</label>;
  const stat = (label: string, value: string | number) => <div className={card}><p className="text-sm text-slate-500">{label}</p><h3 className="mt-2 text-2xl font-bold">{value}</h3></div>;
  const moduleIcons: Record<string, string> = {
    Overview: "⌂",
    "Herd Management": "◉",
    "Milk Production": "◒",
    "Feed Management": "≋",
    "Financial Management": "K",
    "Breeding & Calving": "✳",
    "Animal Health": "+",
    "Farmer's Desk": "✦",
    Reports: "▤",
  };
  const moduleNav = (variant: "sidebar" | "mobile") => {
    const sidebar = variant === "sidebar";
    return (
      <nav aria-label="Dairy farm modules" className={sidebar ? "mt-4 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto" : "no-scrollbar flex gap-1.5 overflow-x-auto px-3 py-2 sm:hidden"}>
        {modules.map(m => {
          const isActive = active === m;
          const tone = isActive
            ? sidebar ? "bg-green-100 text-green-900" : "bg-green-600 text-white"
            : sidebar ? "text-slate-700 hover:bg-slate-100" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100";
          const row = sidebar
            ? "flex min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-2 text-left text-[10px] font-medium sm:gap-2 sm:px-2.5 sm:text-xs"
            : "flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium";
          const icon = <span aria-hidden="true" className="w-4 shrink-0 text-center text-sm">{moduleIcons[m]}</span>;
          if (!menuItems(m).length) {
            return (
              <button key={m} type="button" aria-current={isActive ? "page" : undefined} onClick={() => { setActive(m); setMenu(null); }} className={`${row} ${sidebar ? "w-full" : ""} ${tone}`}>
                {icon}<span className="truncate">{m}</span>
              </button>
            );
          }
          return (
            <div key={m} className={`flex shrink-0 items-center rounded-lg ${sidebar ? "w-full" : ""} ${tone}`}>
              <button type="button" aria-current={isActive ? "page" : undefined} onClick={() => { setActive(m); setMenu(null); }} className={`${row} min-w-0 flex-1`}>
                {icon}<span className="truncate">{m}</span>
              </button>
              <button
                type="button"
                data-nav-menu
                aria-haspopup="menu"
                aria-expanded={menu?.m === m}
                aria-label={`${m} sections`}
                onClick={e => {
                  const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                  setMenu(menu?.m === m ? null : { m, left: rect.left, top: rect.bottom + 4 });
                }}
                className={sidebar ? "shrink-0 px-1.5 py-2 text-[10px]" : "shrink-0 rounded-r-lg px-2 py-2 text-xs"}
              >
                ▾
              </button>
            </div>
          );
        })}
      </nav>
    );
  };

  // Keep server HTML and the browser's first render identical. Farm data and
  // today's date are loaded in useEffect, then the full dashboard is rendered.
  if (!loaded) {
    return <main className="agripro-theme flex min-h-screen items-center justify-center bg-slate-100 text-slate-700"><p className="rounded-xl bg-white px-6 py-4 shadow-sm">Loading your farm records...</p></main>;
  }
  if (supabase && !authChecked) return <main className="agripro-theme flex min-h-screen items-center justify-center bg-slate-100 text-slate-700"><p className="rounded-xl bg-white px-6 py-4 shadow-sm">Checking your account...</p></main>;
  if (supabase && recovering) return <NewPasswordScreen onDone={() => setRecovering(false)} />;
  if (supabase && !session) return <AuthScreen />;
  if (supabase && session && !cloudReady) return <main className="agripro-theme flex min-h-screen items-center justify-center bg-slate-100 text-slate-700"><div className="rounded-xl bg-white px-6 py-4 text-center shadow-sm"><p>{syncStatus === "error" ? "We could not reach your cloud records." : "Loading your farm records from the cloud..."}</p>{syncStatus === "error" && <div className="mt-3 flex justify-center gap-2"><button className={primary} onClick={() => window.location.reload()}>Try again</button><button className={secondary} onClick={signOutAndClear}>Sign out</button></div>}</div></main>;

  return (
    <main className="agripro-theme min-h-screen bg-slate-100 text-slate-900">
      <div className="mx-auto flex min-h-screen w-full max-w-[1600px]">
        <aside className="sticky top-0 hidden h-screen w-28 shrink-0 flex-col border-r border-slate-200 bg-white px-1.5 py-3 sm:flex sm:w-36 sm:px-2.5 md:w-44">
          <div className="flex items-center gap-2 border-b border-slate-200 px-1 pb-3 sm:gap-3 sm:px-2 sm:pb-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-700 text-xs font-bold text-white sm:h-10 sm:w-10 sm:rounded-xl sm:text-sm">AP</span>
            <div>
              <p className="text-xs font-bold text-slate-950 sm:text-sm">AgriPro</p>
              <p className="hidden text-[10px] text-slate-500 sm:block">Dairy management</p>
            </div>
          </div>
          {moduleNav("sidebar")}
          <div className="mt-3 border-t border-slate-200 pt-2">
            {supabase && session ? (
              <>
                {syncStatus === "error"
                  ? <button className="w-full rounded-lg bg-amber-50 px-2 py-1.5 text-left text-[10px] text-amber-800 hover:bg-amber-100 sm:text-xs" onClick={() => setSyncTick(t => t + 1)}>Cloud sync issue · retry</button>
                  : <p className="truncate px-2 py-1 text-[10px] text-slate-500 sm:text-xs">{syncStatus === "saving" ? "Saving records..." : "Saved to cloud"}</p>}
                <p className="truncate px-2 py-1 text-[10px] font-medium text-slate-700 sm:text-xs">{session.user.email || session.user.phone}</p>
                <button className="w-full rounded-lg px-2 py-1 text-left text-[10px] text-slate-600 hover:bg-slate-100 sm:text-xs" onClick={signOutAndClear}>Sign out</button>
              </>
            ) : <p className="px-2 py-1 text-[10px] text-slate-500 sm:text-xs">Saved on this device</p>}
            <Link href="/" className="mt-1 block rounded-lg px-2 py-1.5 text-[10px] text-slate-600 hover:bg-slate-100 sm:text-xs">Back to home</Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 sm:px-5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-950">{active === "Overview" ? "Good morning, farmer." : "Dairy farm workspace"}</p>
              <h1 className="truncate text-base font-bold">{active === "Overview" ? "Your dairy operation" : active}</h1>
              {active === "Overview" && <p className="text-[11px] text-slate-500">Farm overview · {today ? formatDate(today) : "Today"}</p>}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="hidden rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-600 sm:inline">{today ? formatDate(today) : "Today"}</span>
              <button type="button" onClick={() => { setActive("Milk Production"); setSubTab(prev => ({ ...prev, "Milk Production": "Record Milk" })); setProductionDate(today); setMenu(null); }} className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:px-3 sm:text-sm">
                + Record milk
              </button>
              <button
                type="button"
                aria-label={`Open farm notifications, ${deskAlerts.length} alerts`}
                onClick={() => { setActive("Farmer's Desk"); setSubTab(prev => ({ ...prev, "Farmer's Desk": "Notifications" })); setMenu(null); }}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
                </svg>
                {deskAlerts.length > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-green-700 px-1 text-[9px] font-bold text-white">{deskAlerts.length > 9 ? "9+" : deskAlerts.length}</span>}
              </button>
            </div>
          </header>
          {moduleNav("mobile")}
          {menu && <div data-nav-menu role="menu" style={{ position: "fixed", left: Math.max(8, Math.min(menu.left, window.innerWidth - 232)), top: menu.top }} className="z-50 w-56 rounded-xl bg-white p-2 shadow-xl">{menuItems(menu.m).map(item => <button key={item} role="menuitem" onClick={() => pickMenuItem(menu.m, item)} className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${active === menu.m && menuCurrent(menu.m) === item ? "bg-green-100 font-medium text-green-900" : "text-slate-700 hover:bg-slate-100"}`}>{item}</button>)}</div>}

          <section className="min-w-0 flex-1 p-3 sm:p-4">
            {active !== "Overview" && <header className="mb-4"><p className="text-sm text-slate-500">Becoming a Farmer / Dairy Farm</p><h2 className="mt-1 text-2xl font-bold">{active}</h2><p className="mt-1 text-sm text-slate-500">Manage your dairy farm efficiently.</p></header>}

    {active === "Overview" && (
      <>
        <div aria-label="Farm status" className="mb-2 grid grid-cols-2 gap-2 lg:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
            <p className="text-xs font-semibold text-slate-800">Feed inventory</p>
            <p className="text-[11px] text-slate-500">{!feedItems.length ? "No feed items recorded" : lowStockItems.length ? `${lowStockItems.length} item(s) need restocking` : "No low-stock items"}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
            <p className="text-xs font-semibold text-slate-800">Animal health</p>
            <p className="text-[11px] text-slate-500">{healthDue.length ? `${healthDue.length} follow-up(s) scheduled` : "No follow-ups scheduled"}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
            <p className="text-xs font-semibold text-slate-800">Calving schedule</p>
            <p className="text-[11px] text-slate-500">{dueSoon.length ? `${dueSoon.length} expected within 60 days` : "No calvings due in 60 days"}</p>
          </div>
        </div>
        <div className="mb-2 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <article className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"><p className="text-xs text-slate-500">Active herd</p><p className="mt-1 text-xl font-bold">{activeAnimals.length}</p><p className="text-[10px] text-slate-500">animals on farm</p></article>
          <article className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"><p className="text-xs text-slate-500">Milking cows</p><p className="mt-1 text-xl font-bold">{milkingCows.length}</p><p className="text-[10px] text-slate-500">currently eligible to milk</p></article>
          <article className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"><p className="text-xs text-slate-500">Milk today</p><p className="mt-1 text-xl font-bold">{dailyActual.toFixed(1)} L</p><p className="text-[10px] text-slate-500">Target {dailyTarget.toFixed(1)} L</p></article>
          <article className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"><p className="text-xs text-slate-500">Net this month</p><p className={`mt-1 text-lg font-bold ${deskMonthProfit >= 0 ? "text-green-700" : "text-red-600"}`}>{money(deskMonthProfit)}</p><p className="text-[10px] text-slate-500">recorded income less costs</p></article>
        </div>

        <div className="mb-2 grid items-stretch gap-2 lg:grid-cols-[1.65fr_1fr]">
          <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-bold">Milk production</h3>
              <span className="text-xs text-slate-500">Last 14 days · {milkByDay.reduce((t, x) => t + x, 0).toFixed(1)} L total</span>
            </div>
            <BarChart title="Milk production, last 14 days" labels={chartDayLabels} series={[{ name: "Milk", color: "#4f8172" }]} values={[milkByDay]} unit="L" />
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="font-bold">Farm activity</h3>
              <span className="text-xs text-slate-500">{deskAlerts.length} alerts</span>
            </div>
            {deskAlerts.length ? (
              <ul className="divide-y divide-slate-100">
                {deskAlerts.slice(0, 4).map((alert, index) => (
                  <li key={`${alert.title}-${index}`} className="flex items-start gap-2 py-2">
                    <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${alert.level === "warning" ? "bg-amber-600" : "bg-green-700"}`} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-800">{alert.title}</p>
                      <p className="truncate text-[10px] text-slate-500">{alert.source}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="py-4 text-sm text-slate-500">No outstanding follow-ups from the records entered so far.</p>}
            <button type="button" onClick={() => { setActive("Farmer's Desk"); setSubTab(prev => ({ ...prev, "Farmer's Desk": "Alerts & Actions" })); }} className="mt-2 text-xs font-semibold text-green-800 hover:underline">View all activity</button>
          </article>
        </div>

        <div className="grid items-start gap-2 md:grid-cols-3">
          <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <h3 className="font-bold">Herd by life stage</h3>
            <div className="mt-2 space-y-1">
              {stageCounts.filter(([stage]) => ["Calf", "Heifer", "Cow"].includes(stage)).map(([stage, count]) => (
                <div key={stage} className="flex justify-between border-b border-slate-100 py-1 text-xs">
                  <span className="text-slate-600">{stage}</span><strong>{count}</strong>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setActive("Herd Management")} className="mt-2 text-[10px] font-semibold text-green-800 hover:underline">Open herd register</button>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <h3 className="font-bold">Feed inventory</h3>
            <p className="mt-2 text-xs text-slate-600">{feedItems.length} feed items · stock value {money(totalFeedValue)}</p>
            <p className={`mt-1 text-xs font-semibold ${lowStockItems.length ? "text-amber-800" : "text-green-800"}`}>{lowStockItems.length ? `${lowStockItems.length} item(s) below minimum stock` : "No low-stock items"}</p>
            <button type="button" onClick={() => setActive("Feed Management")} className="mt-2 text-[10px] font-semibold text-green-800 hover:underline">Open feed management</button>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <h3 className="font-bold">Monthly finances</h3>
            <div className="mt-2 space-y-1 text-xs">
              <p className="flex justify-between gap-2"><span className="text-slate-600">Income</span><strong>{money(deskMonthIncome)}</strong></p>
              <p className="flex justify-between gap-2"><span className="text-slate-600">Costs</span><strong>{money(deskMonthExpenses)}</strong></p>
              <p className="flex justify-between gap-2 border-t border-slate-100 pt-1"><span className="text-slate-600">Net</span><strong>{money(deskMonthProfit)}</strong></p>
            </div>
            <button type="button" onClick={() => setActive("Financial Management")} className="mt-2 text-[10px] font-semibold text-green-800 hover:underline">Open finances</button>
          </article>
        </div>
      </>
    )}

    {active === "Farmer's Desk" && <>{subBar("Farmer's Desk")}
      <div className="mb-4 rounded-2xl bg-gradient-to-r from-slate-900 to-green-900 p-6 text-white">
        <p className="text-sm uppercase tracking-wide text-green-200">Your farm decision centre</p>
        <h3 className="mt-2 text-2xl font-bold">Welcome to Farmer&apos;s Desk</h3>
        <p className="mt-2 max-w-3xl text-sm text-slate-200">Insights from your herd, milk, feed, finances, breeding and animal-health records — together in one place.</p>
      </div><div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stat("Active herd", activeAnimals.length)}{stat("Milk this month", `${deskMonthMilk.toFixed(1)} L`)}{stat("Feed costs this month", money(deskMonthFeedRecords.reduce((sum, r) => sum + r.cost, 0)))}{stat("Recorded net position", money(deskMonthProfit))}
      </div><div className="grid items-start gap-4 xl:grid-cols-3"><Drop hide={tabHidden("Farmer's Desk", "Connected Modules")} title={"Connected farm modules"} className="xl:col-span-2">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><p className="mt-1 text-sm text-slate-500">Farmer&apos;s Desk reads the same records entered in each module. Select a module to open and update its records.</p></div>
          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">{farmDataConnections.length} of {farmDataConnections.length} connected</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {farmDataConnections.map(connection => (
            <button key={connection.module} type="button" onClick={() => setActive(connection.module)} className="rounded-lg border border-slate-200 p-4 text-left transition hover:border-green-400 hover:bg-green-50">
              <div className="flex items-center justify-between gap-2"><strong>{connection.module}</strong><span className="rounded-full bg-green-100 px-2 py-1 text-xs text-green-800">Connected</span></div>
              <p className="mt-1 text-sm text-slate-500">{connection.description}</p>
              <p className="mt-3 text-lg font-bold">{connection.count}</p>
              <p className="text-xs text-slate-500">{connection.detail || connection.unit}</p>
              <p className="mt-3 text-xs font-semibold text-green-700">Open module →</p>
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">Data is currently shared through this browser&apos;s saved farm records. It is not yet synced between different devices or farmer accounts.</p>
      </Drop><Drop hide={tabHidden("Farmer's Desk", "Alerts & Actions")} title={"Farm alerts and actions"} defaultOpen>
        <div className="mb-4 flex items-center justify-between gap-3"><span className="rounded-full bg-slate-100 px-3 py-1 text-sm">{deskAlerts.length} alerts</span></div>
        {deskAlerts.length ? <div className="grid gap-3 md:grid-cols-2">{deskAlerts.map((a, i) => <div key={`${a.title}-${i}`} className={`rounded-lg border p-4 ${a.level === "warning" ? "border-amber-200 bg-amber-50" : "border-blue-200 bg-blue-50"}`}><div className="flex items-center justify-between gap-2"><strong>{a.title}</strong><span className="text-xs text-slate-500">{a.source}</span></div><p className="mt-2 text-sm">{a.detail}</p></div>)}</div> : <p className="text-sm text-slate-500">No active alerts from the records currently entered. Keep farm records updated for useful guidance.</p>}
      </Drop><div className="contents">
        <Drop hide={tabHidden("Farmer's Desk", "Monthly Performance")} title={"Monthly farm performance"} defaultOpen>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><input aria-label="Report month" type="month" className="rounded-lg border border-slate-300 p-2" value={deskMonth} onChange={e => setDeskMonth(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3"><div className="rounded-lg bg-green-50 p-3"><p className="text-sm text-green-800">Milk recorded</p><strong className="text-xl">{deskMonthMilk.toFixed(1)} L</strong></div><div className="rounded-lg bg-blue-50 p-3"><p className="text-sm text-blue-800">Income recorded</p><strong className="text-xl">{money(deskMonthIncome)}</strong></div><div className="rounded-lg bg-amber-50 p-3"><p className="text-sm text-amber-800">Expenses incl. feed</p><strong className="text-xl">{money(deskMonthExpenses)}</strong></div><div className={`rounded-lg p-3 ${deskMonthProfit >= 0 ? "bg-green-50" : "bg-red-50"}`}><p className="text-sm">Recorded net position</p><strong className="text-xl">{money(deskMonthProfit)}</strong></div></div>
          <p className="mt-3 text-xs text-slate-500">This is based only on transactions entered for the selected month. It is not a full profit calculation if costs or income have not been recorded.</p>
        </Drop>
        <Drop hide={tabHidden("Farmer's Desk", "Herd Performance")} title={"Herd performance guidance"} className="xl:col-span-2">
          
          <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4"><div className="rounded-lg bg-green-50 p-3"><strong className="block text-2xl text-green-700">{deskKeepAnimals.length}</strong><span className="text-xs">Strong</span></div><div className="rounded-lg bg-amber-50 p-3"><strong className="block text-2xl text-amber-700">{deskMonitorAnimals.length}</strong><span className="text-xs">Monitor</span></div><div className="rounded-lg bg-orange-50 p-3"><strong className="block text-2xl text-orange-700">{deskInvestigateAnimals.length}</strong><span className="text-xs">Investigate</span></div><div className="rounded-lg bg-red-50 p-3"><strong className="block text-2xl text-red-700">{deskReviewAnimals.length}</strong><span className="text-xs">Review economics</span></div></div>
          <p className="mt-3 text-sm text-slate-600">Assessments combine 30-day milk records, attributed feed costs, health follow-ups, breeding status and life stage. They are decision-support prompts, not automatic sale instructions.</p>
          <div className="mt-3 space-y-2">{deskAnimalPerformance.map(x => <div key={x.cow.id} className="rounded-lg border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{animalName(x.cow.id)}</strong><span className={`rounded-full px-2 py-1 text-xs ${x.status === "Strong performance" ? "bg-green-100 text-green-800" : x.status === "Monitor" ? "bg-amber-100 text-amber-800" : x.status === "Investigate" ? "bg-orange-100 text-orange-800" : x.status === "Review economics" ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-700"}`}>{x.status}</span></div><p className="mt-1 text-sm text-slate-600">{x.reason}</p><div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-500 sm:grid-cols-4"><span>{x.days} milk-recorded days</span><span>{x.average.toFixed(1)} L/day average</span><span>Feed allocated: {money(x.attributedFeedCost)}</span><span>{x.estimatedMilkValue === null ? "Milk value: not available" : `Est. milk value: ${money(x.estimatedMilkValue)}`}</span></div>{x.partialMargin !== null && <p className="mt-1 text-xs text-slate-500">Partial milk value less allocated feed cost: {money(x.partialMargin)} (not farm profit)</p>}</div>)}{!deskAnimalPerformance.length && <p className="text-sm text-slate-500">Register animals and enter production, feeding, health and breeding records to receive more complete assessments.</p>}</div>
        </Drop>
      </div><Drop hide={tabHidden("Farmer's Desk", "Notifications")} title={"Monthly report notifications"} className="xl:col-span-2">
        
        <p className="mb-4 text-sm text-slate-600">Choose where you would like to receive your end-of-month farm summary. Your preferences are currently saved in this browser.</p>
        <form onSubmit={saveDeskSettings} className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={notificationSettings.emailEnabled} onChange={e => setNotificationSettings(p => ({ ...p, emailEnabled: e.target.checked }))} /> Receive monthly report by email</label><input type="email" className={field} placeholder="Your email address" value={notificationSettings.email} onChange={e => setNotificationSettings(p => ({ ...p, email: e.target.value }))} /></div>
          <div className="space-y-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={notificationSettings.smsEnabled} onChange={e => setNotificationSettings(p => ({ ...p, smsEnabled: e.target.checked }))} /> Receive monthly summary by SMS</label><input type="tel" className={field} placeholder="Phone number, e.g. +2547..." value={notificationSettings.phone} onChange={e => setNotificationSettings(p => ({ ...p, phone: e.target.value }))} /></div>
          <div className="flex flex-wrap items-center gap-3 md:col-span-2"><button className={primary} type="submit">Save notification preferences</button>{deskSettingsSaved && <span className="text-sm text-green-700">Preferences saved on this device.</span>}</div>
        </form>
        <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><strong>Delivery setup still required:</strong> This version records your preferences and prepares the report figures, but it does not send emails or SMS yet. Automatic end-of-month delivery needs a secure server, database and connected email/SMS provider. We will connect these before enabling real sending.</div>
      </Drop><Drop hide={tabHidden("Farmer's Desk", "How It Works")} title={"How Farmer's Desk makes decisions"}><p className="text-sm leading-6 text-slate-600">Farmer&apos;s Desk reads the records already entered in the other modules. It highlights patterns and follow-ups, explains which records support each insight, and leaves final decisions to the farmer. It will not recommend selling an animal from milk yield alone: health, feed, breeding stage, age and costs must also be considered as those records become available.</p></Drop></div>
    </>}

    {active === "Herd Management" && <>{subBar("Herd Management")}<div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stat("Total Animals", animals.length)}{stat("Active Animals", activeAnimals.length)}{stat("Calves", animals.filter(a => a.status === "Active" && a.category === "Calf").length)}{stat("In-calf Animals", animals.filter(a => a.status === "Active" && ["In-calf Cow", "In-calf Heifer"].includes(a.category)).length)}</div><div className="grid items-start gap-4 xl:grid-cols-3"><Drop hide={tabHidden("Herd Management", "Animal Register")} title="Animal Register" defaultOpen className="xl:col-span-2"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><button onClick={() => { setAnimalForm(emptyAnimal); setEditingAnimalId(""); setShowAnimalForm(!showAnimalForm); }} className={primary}>{showAnimalForm ? "Close Form" : "+ Register Animal"}</button></div>{showAnimalForm && <form onSubmit={saveAnimal} className="mb-4 grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2"><h3 className="text-xl font-bold sm:col-span-2">{editingAnimalId ? "Update Animal" : "Register Animal"}</h3>{inputLabel("Animal name", <input className={field} value={animalForm.name} onChange={e => setAnimalForm({ ...animalForm, name: e.target.value })} placeholder="e.g. Daisy" />)}{inputLabel("Animal ID", <input readOnly className={`${field} bg-slate-100`} value={editingAnimalId || makeAnimalId(animalForm.name, animalForm.category)} />)}{inputLabel("Ear tag", <input className={field} value={animalForm.earTag} onChange={e => setAnimalForm({ ...animalForm, earTag: e.target.value })} />)}{inputLabel("Life stage", <select className={field} value={animalForm.category} onChange={e => setAnimalForm({ ...animalForm, category: e.target.value as Stage, sex: e.target.value === "Bull" ? "Male" : e.target.value === "Calf" ? animalForm.sex : "Female", target: ["Cow", "In-calf Cow"].includes(e.target.value) ? animalForm.target : "0" })}>{stages.map(s => <option key={s}>{s}</option>)}</select>)}{inputLabel("Sex", <select className={field} value={animalForm.sex || "Unknown"} onChange={e => setAnimalForm({ ...animalForm, sex: e.target.value as Animal["sex"] })}><option>Female</option><option>Male</option><option>Unknown</option></select>)}{inputLabel("Breed", <input required className={field} value={animalForm.breed} onChange={e => setAnimalForm({ ...animalForm, breed: e.target.value })} placeholder="e.g. Friesian" />)}{inputLabel("Date of birth", <input required type="date" className={field} value={animalForm.dob} onChange={e => setAnimalForm({ ...animalForm, dob: e.target.value })} />)}{inputLabel("Weight (kg)", <input type="number" min="0" className={field} value={animalForm.weight} onChange={e => setAnimalForm({ ...animalForm, weight: e.target.value })} />)}{inputLabel("Daily milk target (L)", <input type="number" min="0" step="0.1" disabled={!(["Cow", "In-calf Cow"].includes(animalForm.category))} className={`${field} disabled:bg-slate-100`} value={animalForm.target} onChange={e => setAnimalForm({ ...animalForm, target: e.target.value })} />)}{inputLabel("Mother (if known)", <select className={field} value={animalForm.motherId || ""} onChange={e => setAnimalForm({ ...animalForm, motherId: e.target.value })}><option value="">No mother linked</option>{animals.filter(a => a.id !== editingAnimalId).map(a => <option key={a.id} value={a.id}>{animalName(a.id)}</option>)}</select>)}{inputLabel("Father / bull ID (optional)", <input className={field} value={animalForm.fatherId || ""} onChange={e => setAnimalForm({ ...animalForm, fatherId: e.target.value })} />)}{inputLabel("Status", <select className={field} value={animalForm.status} onChange={e => setAnimalForm({ ...animalForm, status: e.target.value })}><option>Active</option><option>Sold</option><option>Deceased</option></select>)}<div className="flex gap-3 sm:col-span-2"><button className={primary} type="submit">{editingAnimalId ? "Update Animal" : "Save Animal"}</button><button type="button" className={secondary} onClick={() => { setShowAnimalForm(false); setEditingAnimalId(""); }}>Cancel</button></div></form>}<div className="overflow-x-auto rounded-xl bg-white shadow-sm"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["ID", "Name", "Ear Tag", "Stage", "Sex", "Mother", "Breed", "DOB", "Weight", "Target/day", "Status", "Actions"].map(h => <th key={h} className="whitespace-nowrap p-3">{h}</th>)}</tr></thead><tbody>{animals.map(a => <tr key={a.id} className="border-t"><td className="p-3 font-medium">{a.id}</td><td className="p-3">{a.name || "-"}</td><td className="p-3">{a.earTag || "-"}</td><td className="p-3">{a.category}</td><td className="p-3">{a.sex || "-"}</td><td className="p-3">{a.motherId ? animalName(a.motherId) : "-"}</td><td className="p-3">{a.breed}</td><td className="p-3">{formatDate(a.dob)}</td><td className="p-3">{a.weight ? `${a.weight} kg` : "-"}</td><td className="p-3">{["Cow", "In-calf Cow"].includes(a.category) ? `${a.target} L` : "-"}</td><td className="p-3">{a.status}</td><td className="whitespace-nowrap p-3"><button onClick={() => editAnimal(a)} className="mr-3 text-green-700">Edit</button><button onClick={() => deleteAnimal(a.id)} className="text-red-600">Delete</button></td></tr>)}{!animals.length && <tr><td colSpan={12} className="p-8 text-center text-slate-500">No animals registered yet.</td></tr>}</tbody></table></div></Drop><div className="space-y-4"><Drop hide={tabHidden("Herd Management", "Life Stages")} title="Herd by Life Stage" defaultOpen><div className="grid grid-cols-2 gap-3">{stageCounts.map(([s, n]) => <div key={s} className="rounded-lg bg-white p-3 text-sm shadow-sm"><span className="text-slate-500">{s}</span><strong className="float-right">{n}</strong></div>)}</div></Drop><Drop hide={tabHidden("Herd Management", "Family Links")} title={"Mother and offspring links"}>{animals.filter(a => childrenOf(a.id).length).map(m => <div key={m.id} className="border-b py-2 text-sm"><strong>{animalName(m.id)}</strong><span className="text-slate-500"> — offspring: </span>{childrenOf(m.id).map(c => `${c.name || "Unnamed"} (${c.id})`).join(", ")}</div>)}{!animals.some(a => childrenOf(a.id).length) && <p className="text-sm text-slate-500">Calves registered during calving will appear here under their mothers.</p>}</Drop></div></div><Drop hide={tabHidden("Herd Management", "Growth Projection")} title="Herd Growth Calculator" defaultOpen>
  <p className="mb-4 text-sm text-slate-600">Projected from your current animals, recorded pregnancies and calving history. Nothing to type: it updates whenever you record animals, breeding events or calvings. The boxes below are optional adjustments.</p>
  <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {inputLabel("Look ahead", <select aria-label="Projection length" className={field} value={growthCalc.horizon} onChange={e => setGrowthCalc(p => ({ ...p, horizon: e.target.value }))}><option value="6">6 months</option><option value="12">12 months</option><option value="24">24 months</option></select>)}
    {inputLabel("Calf stage lasts (months)", <input aria-label="Calf stage months" type="number" min="1" step="1" className={field} value={growthCalc.calfMonths} onChange={e => setGrowthCalc(p => ({ ...p, calfMonths: e.target.value }))} />)}
    {inputLabel("Days between calvings", <input aria-label="Days between calvings" type="number" min="200" step="1" className={field} placeholder={String(hgAutoInterval || 395)} value={growthCalc.interval} onChange={e => setGrowthCalc(p => ({ ...p, interval: e.target.value }))} />)}
    {inputLabel("Age at first calving (months)", <input aria-label="Age at first calving" type="number" min="12" step="1" className={field} placeholder={String(hgAutoFirst || 24)} value={growthCalc.firstCalving} onChange={e => setGrowthCalc(p => ({ ...p, firstCalving: e.target.value }))} />)}
  </div>
  <label className="mb-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={growthCalc.sellMales} onChange={e => setGrowthCalc(p => ({ ...p, sellMales: e.target.checked }))} /> Bull calves leave the herd when the calf stage ends</label>
  <div className="mb-4 flex flex-wrap gap-2 text-xs">
    <span className="rounded-full bg-slate-100 px-3 py-1">Calving interval: {hgInterval} days ({Number(growthCalc.interval) > 0 ? "your number" : hgAutoInterval ? `from ${hgIntervals.length} of your records` : "standard default"})</span>
    <span className="rounded-full bg-slate-100 px-3 py-1">First calving at {hgFirstMonths} months ({Number(growthCalc.firstCalving) > 0 ? "your number" : hgAutoFirst ? `from ${hgFirstAges.length} of your records` : "standard default"})</span>
    <span className="rounded-full bg-slate-100 px-3 py-1">Female calves: {(hgFemaleShare * 100).toFixed(0)}% ({hgOffspring.length >= 6 ? `from ${hgOffspring.length} registered calves` : "standard default"})</span>
  </div>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {calcBox("Herd today", String(hgStartTotal))}
    {calcBox(`Expected calvings in ${hgHorizon} months`, n1(hgBirthsTotal))}
    {calcBox("Expected female calves (future heifers)", n1(hgBirthsTotal * hgFemaleShare))}
    {calcBox(`Herd in ${hgHorizon} months`, hgEndRow ? n1(hgEndRow.total) : "-", hgEndRow && hgEndRow.total >= hgStartTotal ? "bg-green-50" : "bg-slate-50")}
  </div>
  {hgNotes.length > 0 && <ul className="mt-3 space-y-2">{hgNotes.map(n => <li key={n} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{n}</li>)}</ul>}
  <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Month", "Calvings", "Calves", "Heifers", "Cows", "Bulls / males", "Total herd"].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>
    <tr className="border-t font-semibold"><td className="p-2">Today</td><td className="p-2">-</td><td className="p-2">{n1(hgStart.calves)}</td><td className="p-2">{n1(hgStart.heifers)}</td><td className="p-2">{n1(hgStart.cows)}</td><td className="p-2">{n1(hgStart.males)}</td><td className="p-2">{n1(hgStartTotal)}</td></tr>
    {hgRows.map(r => <tr key={r.T} className="border-t"><td className="p-2">{new Date(`${r.T}T12:00:00`).toLocaleDateString("en-KE", { month: "short", year: "numeric" })}</td><td className="p-2">{n1(r.births)}</td><td className="p-2">{n1(r.calves)}</td><td className="p-2">{n1(r.heifers)}</td><td className="p-2">{n1(r.cows)}</td><td className="p-2">{n1(r.males)}</td><td className="p-2 font-semibold">{n1(r.total)}</td></tr>)}
  </tbody></table></div>
  <p className="mt-3 text-xs text-slate-500">This is an expected-value projection, so numbers can be fractions. It counts calvings from recorded pregnancies, from cows&apos; usual calving interval and from heifers reaching calving age. It does not include deaths, culling or sales of cows and heifers, and it will be less accurate when records are missing.</p>
</Drop></>}

    {active === "Milk Production" && <>{subBar("Milk Production")}<div className="grid items-start gap-4 xl:grid-cols-2"><Drop hide={tabHidden("Milk Production", "Milk Tracker")} title="Milk Production Tracker" defaultOpen><div className="mb-4 flex flex-wrap items-end justify-between gap-4">{inputLabel("Production date", <input type="date" className={field} value={productionDate} onChange={e => { setProductionDate(e.target.value); setCowId(""); setSessionValues(["", ""]); setSessionTimes(["05:00", "18:00"]); setFrequency(2); }} />)}</div><div className="mb-4 grid gap-4 sm:grid-cols-2">{stat("Target", `${dailyTarget.toFixed(1)} L`)}{stat("Actual", `${dailyActual.toFixed(1)} L`)}{stat("Difference", `${dailyGap.toFixed(1)} L`)}{stat("Achievement", `${achievement.toFixed(1)}%`)}</div></Drop><Drop hide={tabHidden("Milk Production", "Record Milk")} title={"Record Milk Production"} defaultOpen><form onSubmit={saveProduction} className="grid gap-4 sm:grid-cols-2">{inputLabel("Select milking cow", <select required className={field} value={cowId} onChange={e => selectCow(e.target.value)}><option value="">Choose cow</option>{milkingCows.map(c => <option key={c.id} value={c.id}>{animalName(c.id)}</option>)}</select>)}{inputLabel("Milking sessions per day", <select className={field} value={frequency} onChange={e => { const n = Number(e.target.value); setFrequency(n); setSessionValues(Array.from({ length: n }, (_, i) => sessionValues[i] || "")); setSessionTimes(Array.from({ length: n }, (_, i) => sessionTimes[i] || defaultSessionTimes[i] || "")); }}><option value={2}>2 times</option><option value={3}>3 times</option><option value={4}>4 times</option><option value={5}>5 times</option><option value={6}>6 times</option></select>)}<div className="rounded-lg bg-green-50 p-4"><p className="text-sm text-green-800">Total milk</p><strong className="text-2xl">{sessionValues.reduce((s, v) => s + (Number(v) || 0), 0).toFixed(1)} L</strong></div><div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">{sessionLabels.slice(0, frequency).map((label, i) => <div key={label} className="rounded-lg border border-slate-200 p-3"><p className="mb-2 font-semibold">{label} milking</p>{inputLabel("Milking time", <input required type="time" className={field} value={sessionTimes[i] || ""} onChange={e => setSessionTimes(p => p.map((v, j) => j === i ? e.target.value : v))} />)}{inputLabel("Litres produced", <input required type="number" min="0" step="0.1" className={field} value={sessionValues[i] || ""} onChange={e => setSessionValues(p => p.map((v, j) => j === i ? e.target.value : v))} />)}</div>)}</div><button className={`${primary} sm:col-span-2`} disabled={!cowId}>Save Production</button></form></Drop><Drop hide={tabHidden("Milk Production", "Profit Calculator")} title="Milk Profit Calculator" defaultOpen className="xl:col-span-2">
  <p className="mb-4 text-sm text-slate-600">This reads the milk you recorded, your milk sales, feeding and expenses, so there is nothing to type twice. Add records in the other tabs and these figures update by themselves.</p>
  <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {inputLabel("Period", <select aria-label="Report period" className={field} value={milkCalc.period} onChange={e => setMilkCalc(p => ({ ...p, period: e.target.value as MilkCalc["period"] }))}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="month">This month</option></select>)}
    {inputLabel("Revenue based on", <select aria-label="Revenue basis" className={field} value={milkCalc.basis} onChange={e => setMilkCalc(p => ({ ...p, basis: e.target.value as MilkCalc["basis"] }))}><option value="sales">Recorded milk sales</option><option value="estimate">Estimated price × litres produced</option></select>)}
    {inputLabel("Estimated price per litre (KSh)", <input aria-label="Estimated price per litre" type="number" min="0" step="any" className={field} value={milkCalc.estPrice} onChange={e => setMilkCalc(p => ({ ...p, estPrice: e.target.value }))} />)}
    {inputLabel("Test a selling price (KSh/litre)", <input aria-label="Test a selling price" type="number" min="0" step="any" className={field} value={milkCalc.whatIf} onChange={e => setMilkCalc(p => ({ ...p, whatIf: e.target.value }))} />)}
  </div>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {calcBox("Milk produced", `${mpLitres.toFixed(1)} L`)}
    {calcBox("Average per day", mpDays ? `${(mpLitres / mpDays).toFixed(1)} L` : "-")}
    {calcBox("Per cow per day", mpCowDays ? `${(mpLitres / mpCowDays).toFixed(1)} L` : "-")}
    {calcBox("Price per litre used", mpPriceUsed > 0 ? money(mpPriceUsed) : "-")}
    {calcBox("Milk revenue", money(mpRevenue))}
    {calcBox("Total costs (feed + expenses)", money(mpTotalCost))}
    {calcBox(mpProfit >= 0 ? "Profit" : "Loss", money(mpProfit), mpProfit >= 0 ? "bg-green-50" : "bg-red-50")}
    {calcBox("Profit per litre sold", perL(mpProfitPerLitre))}
    {calcBox("Cost to produce a litre", perL(mpCostPerLitre))}
    {calcBox("Break-even price per litre", perL(mpBreakEven))}
    {calcBox("Feed cost per litre (milking cows)", perL(mpFeedPerLitre))}
    {calcBox("Margin over feed per litre", perL(mpMarginOverFeed))}
  </div>
  {mpWhatIfProfit !== null && <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">Selling {mpSaleLitres.toFixed(1)} L at KSh {mpWhatIfPrice.toLocaleString("en-KE")} per litre over {mpPeriodLabel} would give a {mpWhatIfProfit >= 0 ? "profit" : "loss"} of <strong>{money(Math.abs(mpWhatIfProfit))}</strong>.</p>}
  {mpNotes.length > 0 && <ul className="mt-3 space-y-2">{mpNotes.map(n => <li key={n} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{n}</li>)}</ul>}
  <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-2">Where the money went ({mpPeriodLabel})</th><th className="p-2">Amount</th></tr></thead><tbody>
    <tr className="border-t"><td className="p-2">Feed (all animals)</td><td className="p-2">{money(mpFeedAll)}</td></tr>
    {Object.entries(mpExpenseByCat).sort((a, b) => b[1] - a[1]).map(([cat, amt]) => <tr key={cat} className="border-t"><td className="p-2">{cat}</td><td className="p-2">{money(amt)}</td></tr>)}
    <tr className="border-t font-semibold"><td className="p-2">Total costs</td><td className="p-2">{money(mpTotalCost)}</td></tr>
    <tr className="border-t text-slate-500"><td className="p-2">Of the feed cost, fed to milking cows</td><td className="p-2">{money(mpFeedMilking)}</td></tr>
  </tbody></table></div>
  <p className="mt-3 text-xs text-slate-500">This is milk profit only: income from manure, calves or animal sales is not counted. All feed and expenses recorded in the period are counted, including those for calves, heifers and dry cows, because the whole herd is paid for from milk. It is an estimate based on the records you have entered.</p>
</Drop><Drop hide={tabHidden("Milk Production", "History")} title="Production History" className="xl:col-span-2"><div className="mb-4 flex items-center justify-between"><select className="rounded-lg border bg-white p-3" value={reportPeriod} onChange={e => setReportPeriod(e.target.value)}><option>Daily</option><option>Weekly</option><option>Monthly</option></select></div><div className="mb-4 grid gap-4 sm:grid-cols-3">{stat("Period target", `${periodTarget.toFixed(1)} L`)}{stat("Period actual", `${periodActual.toFixed(1)} L`)}{stat("Achievement", `${periodTarget ? (periodActual / periodTarget * 100).toFixed(1) : "0.0"}%`)}</div><div className="overflow-x-auto rounded-xl bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Cow", "Date", "Milking times", "Litres by session", "Daily total", "Target"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{periodRecords.map(r => <tr key={r.id} className="border-t align-top"><td className="p-3">{animalName(r.cowId)}</td><td className="p-3">{formatDate(r.date)}</td><td className="p-3">{r.sessions.map((session, i) => <div key={i}>{session.label}: {session.time || "Time not recorded"}</div>)}</td><td className="p-3">{r.sessions.map((session, i) => <div key={i}>{session.litres.toFixed(1)} L</div>)}</td><td className="p-3 font-bold">{r.sessions.reduce((sum, x) => sum + x.litres, 0).toFixed(1)} L</td><td className="p-3">{r.target} L</td></tr>)}{!periodRecords.length && <tr><td colSpan={6} className="p-8 text-center text-slate-500">No production records for this period.</td></tr>}</tbody></table></div></Drop></div></>}

    {active === "Feed Management" && <>{subBar("Feed Management")}<div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stat("Feed types", feedItems.length)}{stat("Feed cost today", money(todayFeedCost))}{stat("Low stock alerts", lowStockItems.length)}{stat("Planned feed cost/day", money(rationDailyCost))}</div><div className="grid items-start gap-4 xl:grid-cols-2"><Drop hide={tabHidden("Feed Management", "Inventory")} title={"Feed Inventory"} defaultOpen><div className="mb-4 flex items-center justify-between"><div><p className="text-sm text-slate-500">Stock value: {money(totalFeedValue)}</p></div><button className={primary} onClick={() => setShowFeedForm(!showFeedForm)}>+ Add Feed</button></div>{showFeedForm && <form onSubmit={addFeed} className="mb-5 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">{inputLabel("Feed name", <input required className={field} value={newFeed.name} onChange={e => setNewFeed({ ...newFeed, name: e.target.value })} />)}<UnitSelect label="Purchase unit (how you buy it)" value={newFeed.purchaseUnit} onChange={v => setNewFeed(n => ({ ...n, purchaseUnit: v }))} /><UnitSelect label="Feeding unit (how you give it)" value={newFeed.feedingUnit} onChange={v => setNewFeed(n => ({ ...n, feedingUnit: v }))} />{inputLabel(`Stock quantity (${unitShort(newFeed.purchaseUnit)})`, <input required type="number" min="0" step="0.01" className={field} value={newFeed.stock} onChange={e => setNewFeed({ ...newFeed, stock: e.target.value })} />)}{inputLabel(`Low stock level (${unitShort(newFeed.purchaseUnit)})`, <input required type="number" min="0" step="0.01" className={field} value={newFeed.minStock} onChange={e => setNewFeed({ ...newFeed, minStock: e.target.value })} />)}{inputLabel(`Cost per ${unitShort(newFeed.purchaseUnit)} (KSh)`, <input required type="number" min="0" step="0.01" className={field} value={newFeed.costPerUnit} onChange={e => setNewFeed({ ...newFeed, costPerUnit: e.target.value })} />)}{sameUnit ? <p className="rounded-lg bg-white p-3 text-sm text-slate-600 sm:self-end">Buying and feeding use the same unit, so no conversion is needed.</p> : inputLabel(`How many ${unitShort(newFeed.purchaseUnit)} in 1 ${unitShort(newFeed.feedingUnit)}? (e.g. 1 kg = 0.02 bag of 50 kg)`, <input required type="number" min="0.000001" step="0.0001" className={field} value={newFeed.conversionToStock} onChange={e => setNewFeed({ ...newFeed, conversionToStock: e.target.value })} />)}<button className={`${primary} sm:col-span-2`}>Save Feed Item</button></form>}<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Feed", "Stock", "Purchase unit", "Feeding unit", "Cost/unit", "Status", "Action"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{feedItems.map(f => <tr key={f.id} className="border-t"><td className="p-3">{f.name}</td><td className="p-3">{f.stock.toFixed(2)}</td><td className="p-3">{f.purchaseUnit}</td><td className="p-3">{f.feedingUnit}</td><td className="p-3">{money(f.costPerUnit)}</td><td className="p-3">{f.stock <= f.minStock ? <span className="text-red-600">Low stock</span> : "Available"}</td><td className="p-3"><button className="text-green-700" onClick={() => { const n = Number(prompt(`How many ${f.purchaseUnit} are being added?`)); if (Number.isFinite(n) && n > 0) setFeedItems(p => p.map(x => x.id === f.id ? { ...x, stock: x.stock + n } : x)); }}>Restock</button></td></tr>)}{!feedItems.length && <tr><td colSpan={7} className="p-8 text-center text-slate-500">No feed items registered.</td></tr>}</tbody></table></div></Drop><Drop hide={tabHidden("Feed Management", "Daily Feeding")} title={"Daily Feeding"} defaultOpen><div className="flex items-center justify-between"><div><p className="text-sm text-slate-500">Feed records can be assigned to calves, heifers, dry cows and milking cows.</p></div><button className={primary} onClick={() => setShowFeedingForm(!showFeedingForm)}>+ Record Feeding</button></div>{showFeedingForm && <form onSubmit={saveFeeding} className="mt-5 grid gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">{inputLabel("Date", <input required type="date" className={field} value={feedingDate} onChange={e => setFeedingDate(e.target.value)} />)}{inputLabel("Feed item", <select required className={field} value={selectedFeedId} onChange={e => setSelectedFeedId(e.target.value)}><option value="">Select feed</option>{feedItems.map(f => <option key={f.id} value={f.id}>{f.name} ({f.stock} {f.purchaseUnit})</option>)}</select>)}{inputLabel("Feeding mode", <select className={field} value={feedingMode} onChange={e => { setFeedingMode(e.target.value as "Individual" | "Group"); setSelectedAnimals([]); }}><option>Individual</option><option>Group</option></select>)}{feedingMode === "Group" && inputLabel("Animal stage", <select className={field} value={groupCategory} onChange={e => { setGroupCategory(e.target.value); setSelectedAnimals(activeAnimals.filter(a => e.target.value === "All Active Animals" || a.category === e.target.value).map(a => a.id)); }}><option>All Active Animals</option>{stages.map(s => <option key={s}>{s}</option>)}</select>)}<div className="sm:col-span-2"><p className="mb-2 text-sm font-medium">Select animals</p><div className="grid max-h-56 gap-2 overflow-y-auto rounded-lg border bg-white p-3 sm:grid-cols-2">{eligibleAnimals.map(a => <label key={a.id} className="flex gap-2 text-sm"><input type={feedingMode === "Individual" ? "radio" : "checkbox"} checked={selectedAnimals.includes(a.id)} onChange={() => setSelectedAnimals(p => feedingMode === "Individual" ? [a.id] : p.includes(a.id) ? p.filter(x => x !== a.id) : [...p, a.id])} />{animalName(a.id)} · {a.category}</label>)}</div></div>{inputLabel(`Quantity per animal (${selectedFeed?.feedingUnit || "unit"})`, <input required type="number" min="0.01" step="0.01" className={field} value={quantityPerAnimal} onChange={e => setQuantityPerAnimal(e.target.value)} />)}<div className="rounded-lg bg-white p-4 text-sm"><p>Animals: <strong>{feedingAnimalIds.length}</strong></p><p>Total quantity: <strong>{feedTotal.toFixed(2)} {selectedFeed?.feedingUnit}</strong></p><p>Stock deducted: <strong>{stockDeduction.toFixed(2)} {selectedFeed?.purchaseUnit}</strong></p><p>Estimated cost: <strong>{money(feedCost)}</strong></p></div><button className={`${primary} sm:col-span-2`} disabled={!selectedFeed || !feedingAnimalIds.length}>Save Feeding</button></form>}</Drop><Drop hide={tabHidden("Feed Management", "Feed Calculator")} title={"Feed Calculator"} defaultOpen>
{!activeAnimals.length ? <p className="text-sm text-slate-500">Register animals in Herd Management first. The calculator builds feeding groups from your herd.</p> : !feedItems.length ? <p className="text-sm text-slate-500">Add feed items under Feed Inventory first. The calculator uses their stock, units and prices.</p> : <>
  <p className="mb-4 text-sm text-slate-600">Groups are built from your herd and each animal&apos;s life stage. Quantities fill in automatically from what you actually fed over the last 7 days, and stock and prices come from your Feed Inventory. Type a number only if you want to plan something different.</p>
  {!autoAvailable && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">No feeding has been recorded in the last 7 days, so there is nothing to fill in automatically yet. Record daily feeding, or type a planned quantity.</p>}
  <div className="space-y-4">
    {feedGroups.map(g => <div key={g.key} className="rounded-lg border border-slate-200 p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2"><strong>{g.label} · {g.animals.length} {g.animals.length === 1 ? "animal" : "animals"}</strong>{g.key === "milking" && <span className="text-xs text-slate-500">Recent average: {groupLitres(g).toFixed(1)} L/day in total</span>}</div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-2">Feed</th><th className="p-2">Per animal per day</th>{g.key === "milking" && <th className="p-2">Extra per litre of milk</th>}<th className="p-2">Group per day</th><th className="p-2">Cost per day</th></tr></thead><tbody>
        {feedItems.map(f => { const row = rationRows.find(r => r.groupKey === g.key && r.feed.id === f.id); const cfg = rationPlans[g.key]?.[f.id]; return <tr key={f.id} className="border-t"><td className="p-2">{f.name}</td>
          <td className="p-2"><input type="number" min="0" step="any" aria-label={`${g.label}: ${f.name} per animal per day`} className="w-24 rounded-lg border border-slate-300 p-2" placeholder={autoRation(g, f.id) > 0 ? autoRation(g, f.id).toFixed(2) : ""} value={cfg?.perAnimal || ""} onChange={e => setRation(g.key, f.id, "perAnimal", e.target.value)} /> <span className="text-xs text-slate-500">{f.feedingUnit}</span>{(cfg?.perAnimal ?? "") === "" ? (autoRation(g, f.id) > 0 ? <span className="ml-1 rounded bg-green-100 px-1.5 py-0.5 text-xs text-green-800">auto</span> : null) : <span className="ml-1 text-xs text-amber-700">your number</span>}</td>
          {g.key === "milking" && <td className="p-2"><input type="number" min="0" step="any" aria-label={`${f.name} extra per litre of milk`} className="w-24 rounded-lg border border-slate-300 p-2" value={cfg?.perLitre || ""} onChange={e => setRation(g.key, f.id, "perLitre", e.target.value)} /> <span className="text-xs text-slate-500">{f.feedingUnit}/L</span></td>}
          <td className="p-2">{row ? `${row.feedingQty.toFixed(2)} ${f.feedingUnit}` : "-"}</td><td className="p-2">{row ? money(row.cost) : "-"}</td></tr>; })}
      </tbody></table></div></div>)}
  </div>
  <div className="mt-5 grid gap-3 sm:grid-cols-3">
    <div className="rounded-lg bg-slate-50 p-4"><p className="text-sm text-slate-500">Planned feed cost per day</p><strong className="text-xl">{money(rationDailyCost)}</strong></div>
    <div className="rounded-lg bg-slate-50 p-4"><p className="text-sm text-slate-500">Next 30 days</p><strong className="text-xl">{money(rationDailyCost * 30)}</strong></div>
    <div className="rounded-lg bg-slate-50 p-4"><p className="text-sm text-slate-500">Feed cost per litre (milking cows)</p><strong className="text-xl">{feedCostPerLitre === null ? "Needs milk records" : money(feedCostPerLitre)}</strong></div>
  </div>
  <div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Feed", "Needed per day", "In stock", "Days of stock left"].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>
    {rationByFeed.map(x => <tr key={x.feed.id} className="border-t"><td className="p-2">{x.feed.name}</td><td className="p-2">{x.feedingQty.toFixed(2)} {x.feed.feedingUnit} ({x.stockPerDay.toFixed(2)} {x.feed.purchaseUnit})</td><td className="p-2">{x.feed.stock.toFixed(2)} {x.feed.purchaseUnit}</td><td className={`p-2 font-semibold ${x.daysLeft !== null && x.daysLeft < 3 ? "text-red-600" : x.daysLeft !== null && x.daysLeft < 7 ? "text-amber-600" : "text-green-700"}`}>{x.daysLeft === null ? "-" : x.daysLeft.toFixed(1)}</td></tr>)}
    {!rationByFeed.length && <tr><td colSpan={4} className="p-4 text-center text-slate-500">Enter quantities above to see stock needs.</td></tr>}
  </tbody></table></div>
  <div className="mt-5 flex flex-wrap gap-3"><button type="button" className={primary} disabled={!rationRows.length} onClick={applyRationToday}>Record today&apos;s feeding from this plan</button><button type="button" className={secondary} onClick={() => { if (confirm("Reset to the automatic quantities from your feeding records?")) setRationPlans({}); }}>Reset to automatic</button></div>
  <p className="mt-3 text-xs text-slate-500">Quantities marked auto come from your last 7 days of feeding records; anything you type overrides them until you reset, and is saved on this device. Recording today&apos;s feeding adds normal feeding records, deducts stock and updates feed costs, finances and Farmer&apos;s Desk. It will not add the same group and feed twice in one day. These quantities are your own estimates, not a nutrition recommendation. Ask a livestock extension officer or animal nutritionist to check your rations.</p>
</>}
</Drop><Drop hide={tabHidden("Feed Management", "Silage Calculator")} title="Silage and Stock Calculator" className="xl:col-span-2" defaultOpen>
  <p className="mb-4 text-sm text-slate-600">Estimate usable silage after storage and feed-out losses, include the costs of making it, and see how long the batch may last. Adding the batch to inventory makes its stock and cost available in Feed Calculator.</p>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {inputLabel("Silage batch name", <input className={field} value={activeSilagePlan.feedName} onChange={e => updateSilageField("feedName", e.target.value)} />)}
    {inputLabel("Fresh forage harvested (kg)", <input type="number" min="0.01" step="any" className={field} value={activeSilagePlan.harvestedKg} onChange={e => updateSilageField("harvestedKg", e.target.value)} />)}
    {inputLabel("Expected storage and feed-out loss (%)", <input type="number" min="0" max="100" step="any" className={field} value={activeSilagePlan.expectedLossPercent} onChange={e => updateSilageField("expectedLossPercent", e.target.value)} />)}
    {inputLabel("Growing costs (land, seed, fertilizer) (KSh)", <input type="number" min="0" step="any" className={field} value={activeSilagePlan.growingCost} onChange={e => updateSilageField("growingCost", e.target.value)} />)}
    {inputLabel("Harvesting and chopping (KSh)", <input type="number" min="0" step="any" className={field} value={activeSilagePlan.harvestChopCost} onChange={e => updateSilageField("harvestChopCost", e.target.value)} />)}
    {inputLabel("Transport (KSh)", <input type="number" min="0" step="any" className={field} value={activeSilagePlan.transportCost} onChange={e => updateSilageField("transportCost", e.target.value)} />)}
    {inputLabel("Silo and covering materials (KSh)", <input type="number" min="0" step="any" className={field} value={activeSilagePlan.storageCost} onChange={e => updateSilageField("storageCost", e.target.value)} />)}
    {inputLabel("Labour and other costs (KSh)", <input type="number" min="0" step="any" className={field} value={activeSilagePlan.otherCost} onChange={e => updateSilageField("otherCost", e.target.value)} />)}
    {inputLabel("Expected whole-herd feed-out per day (kg, optional)", <input type="number" min="0" step="any" className={field} value={activeSilagePlan.dailyFeedOutKg} onChange={e => updateSilageField("dailyFeedOutKg", e.target.value)} />)}
    {inputLabel("Low-stock alert level (kg, optional)", <input type="number" min="0" step="any" className={field} value={activeSilagePlan.minimumStockKg} onChange={e => updateSilageField("minimumStockKg", e.target.value)} />)}
  </div>
  <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <div className="rounded-lg bg-slate-50 p-4"><p className="text-sm text-slate-500">Estimated usable silage</p><strong className="text-xl">{silageEstimate.usableKg === null ? "—" : `${silageEstimate.usableKg.toLocaleString("en-KE", { maximumFractionDigits: 2 })} kg`}</strong></div>
    <div className="rounded-lg bg-slate-50 p-4"><p className="text-sm text-slate-500">Total batch cost</p><strong className="text-xl">{silageEstimate.totalCost === null ? "Check costs" : money(silageEstimate.totalCost)}</strong></div>
    <div className="rounded-lg bg-slate-50 p-4"><p className="text-sm text-slate-500">Cost per usable kg</p><strong className="text-xl">{silageEstimate.costPerUsableKg === null ? "—" : money(silageEstimate.costPerUsableKg)}</strong></div>
    <div className="rounded-lg bg-slate-50 p-4"><p className="text-sm text-slate-500">Stock coverage</p><strong className="text-xl">{silageEstimate.stockDays === null ? "Enter daily feed-out" : `${silageEstimate.stockDays.toLocaleString("en-KE", { maximumFractionDigits: 1 })} days`}</strong></div>
  </div>
  {silageEstimate.issues.length > 0 && <ul className="mt-4 space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{silageEstimate.issues.map(issue => <li key={issue}>{issue}</li>)}</ul>}
  {silageMessage && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-900">{silageMessage}</p>}
  <div className="mt-4 flex flex-wrap gap-3">
    <button type="button" className={primary} disabled={!silageEstimate.canAddToInventory} onClick={addSilageBatchToInventory}>Add batch to Feed Inventory and Calculator</button>
    <button type="button" className={secondary} onClick={() => { setSilagePlan(null); setSilageMessage(""); }}>Clear calculator</button>
  </div>
  <p className="mt-4 text-xs text-slate-500">Loss and cost figures are estimates from your own records; actual usable stock depends on crop, moisture, packing and storage. This calculator does not assess silage quality or formulate a balanced ration. Do not feed visibly moldy or spoiled silage; seek advice from a local livestock extension officer.</p>
</Drop><Drop hide={tabHidden("Feed Management", "History")} title={"Feeding History"}><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Date", "Feed", "Animals", "Quantity/animal", "Total", "Cost"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{feedingRecords.map(r => <tr key={r.id} className="border-t"><td className="p-3">{formatDate(r.date)}</td><td className="p-3">{feedName(r.feedId)}</td><td className="p-3">{r.animalIds.map(id => animalName(id)).join(", ")}</td><td className="p-3">{r.quantityPerAnimal} {r.feedingUnit}</td><td className="p-3">{r.totalQuantity} {r.feedingUnit}</td><td className="p-3">{money(r.cost)}</td></tr>)}{!feedingRecords.length && <tr><td colSpan={6} className="p-8 text-center text-slate-500">No feeding records yet.</td></tr>}</tbody></table></div></Drop></div></>}

    


    {active === "Financial Management" && <>{subBar("Financial Management")}<Drop hide={tabHidden("Financial Management", "Overview")} title="Farm Finances" defaultOpen><div className="mb-4 flex flex-wrap items-center justify-between"><div><p className="text-sm text-slate-500">Feed consumption costs from all animals are included in profit.</p></div><button className={primary} onClick={() => setShowFinanceForm(!showFinanceForm)}>+ Add Transaction</button></div><div className="mb-4 grid items-start gap-4 xl:grid-cols-3"><div className="flex flex-wrap gap-4 rounded-xl bg-white p-4">{inputLabel("Report date", <input type="date" className={field} value={financeDate} onChange={e => setFinanceDate(e.target.value)} />)}{inputLabel("Period", <select className={field} value={financePeriod} onChange={e => setFinancePeriod(e.target.value)}><option>Daily</option><option>Weekly</option><option>Monthly</option></select>)}</div><div className="grid gap-4 sm:grid-cols-2 xl:col-span-2 xl:grid-cols-4">{stat("Total income", money(totalIncome))}{stat("Feed consumption", money(feedExpense))}{stat("Other expenses", money(otherExpenses))}{stat("Net profit/loss", money(netProfit))}</div></div><div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">Feed costs are automatically calculated from feeding records for every animal, including calves, heifers and dry cows. Do not enter those same feed consumption costs again as expenses.</div></Drop><div className="grid items-start gap-4 xl:grid-cols-5">{showFinanceForm && <Drop hide={tabHidden("Financial Management", "Add Transaction")} title={"Add Transaction"} className="xl:col-span-2" defaultOpen><form onSubmit={saveFinance} className="grid gap-4 sm:grid-cols-2">{inputLabel("Type", <select className={field} value={financeType} onChange={e => { const t = e.target.value as "Income" | "Expense"; setFinanceType(t); setFinanceCategory(t === "Income" ? "Milk Sales" : expenseCategories[0]); }}><option>Income</option><option>Expense</option></select>)}{inputLabel("Date", <input type="date" required className={field} value={financeDate} onChange={e => setFinanceDate(e.target.value)} />)}{inputLabel("Category", <select className={field} value={financeCategory} onChange={e => setFinanceCategory(e.target.value)}>{(financeType === "Income" ? incomeCategories : expenseCategories).map(c => <option key={c}>{c}</option>)}</select>)}{financeType === "Income" && financeCategory === "Milk Sales" ? <>{inputLabel("Litres sold", <input required type="number" min="0.01" step="0.01" className={field} value={milkLitresSold} onChange={e => setMilkLitresSold(e.target.value)} />)}{inputLabel("Price per litre (KSh)", <input required type="number" min="0.01" step="0.01" className={field} value={milkPricePerLitre} onChange={e => setMilkPricePerLitre(e.target.value)} />)}<div className="rounded-lg bg-green-50 p-4 sm:col-span-2">Calculated income: <strong>{money((Number(milkLitresSold) || 0) * (Number(milkPricePerLitre) || 0))}</strong></div></> : inputLabel("Amount (KSh)", <input required type="number" min="0.01" step="0.01" className={field} value={financeAmount} onChange={e => setFinanceAmount(e.target.value)} />)}{inputLabel("Description", <input className={field} value={financeDescription} onChange={e => setFinanceDescription(e.target.value)} />)}<button className={`${primary} sm:col-span-2`}>Save Transaction</button></form></Drop>}<div className={showFinanceForm ? "xl:col-span-3" : "xl:col-span-5"}><Drop hide={tabHidden("Financial Management", "History")} title={"Transaction History"}><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Date", "Type", "Category", "Description", "Amount", "Action"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{financeRows.map(r => <tr key={r.id} className="border-t"><td className="p-3">{formatDate(r.date)}</td><td className="p-3">{r.type}</td><td className="p-3">{r.category}</td><td className="p-3">{r.description}</td><td className="p-3">{money(r.amount)}</td><td className="p-3"><button className="text-red-600" onClick={() => { if (confirm("Delete this transaction?")) setFinancialRecords(p => p.filter(x => x.id !== r.id)); }}>Delete</button></td></tr>)}{!financeRows.length && <tr><td colSpan={6} className="p-8 text-center text-slate-500">No transactions in this period.</td></tr>}</tbody></table></div><p className="mt-4 text-sm text-slate-500">Milk sales: {money(milkIncome)} from {milkSold.toFixed(2)} litres. Estimated profit is recorded income minus feed consumption and other recorded expenses.</p></Drop></div></div><Drop hide={tabHidden("Financial Management", "Maintenance Cost")} title="Maintenance Cost Calculator" defaultOpen>
  <p className="mb-4 text-sm text-slate-600">Worked out from your feeding records, expenses and animal health records. Nothing to type: it updates whenever you record feeding, an expense or a treatment.</p>
  <div className="mb-4 max-w-xs">{inputLabel("Period", <select aria-label="Maintenance period" className={field} value={maintPeriod} onChange={e => setMaintPeriod(e.target.value as "30" | "90" | "year")}><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="year">This year</option></select>)}</div>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {calcBox("Active animals", String(activeAnimals.length))}
    {calcBox(`Total cost (${mcLabel})`, money(mcHerdTotal))}
    {calcBox("Herd cost per day", money(mcHerdPerDay))}
    {calcBox("Average per animal per day", mcDaysTotal > 0 ? money(mcHerdTotal / mcDaysTotal) : "-")}
    {calcBox("Monthly run rate (30 days)", money(mcHerdPerDay * 30))}
    {calcBox("Yearly run rate", money(mcHerdPerDay * 365))}
    {calcBox("Cost of animals not producing milk", money(mcNonProducing))}
    {calcBox("Share of herd cost", mcHerdTotal > 0 ? `${(mcNonProducing / mcHerdTotal * 100).toFixed(0)}%` : "-")}
  </div>
  {mcNotes.length > 0 && <ul className="mt-3 space-y-2">{mcNotes.map(n => <li key={n} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{n}</li>)}</ul>}
  <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Group", "Animals", "Total cost", "Per animal per day"].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>
    {mcGroups.map(g => <tr key={g.name} className="border-t"><td className="p-2">{g.name}</td><td className="p-2">{g.count}</td><td className="p-2">{money(g.total)}</td><td className="p-2">{money(g.perDay)}</td></tr>)}
    {!mcGroups.length && <tr><td colSpan={4} className="p-4 text-center text-slate-500">No active animals yet.</td></tr>}
  </tbody></table></div>
  <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Animal", "Stage", "Days", "Feed", "Veterinary share", "Other shared costs", "Total", "Per day"].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>
    {mcRows.map(r => <tr key={r.a.id} className="border-t"><td className="p-2">{animalName(r.a.id)}</td><td className="p-2">{r.a.category}{r.a.category !== "Calf" && r.a.category !== "Bull" && r.a.category !== "Heifer" && r.a.category !== "In-calf Heifer" && !r.producing ? " (dry)" : ""}</td><td className="p-2">{r.days}</td><td className="p-2">{money(r.feed)}</td><td className="p-2">{money(r.vet)}{r.treatments > 0 ? ` (${r.treatments} treatment${r.treatments > 1 ? "s" : ""})` : ""}</td><td className="p-2">{money(r.other)}</td><td className="p-2 font-semibold">{money(r.total)}</td><td className="p-2">{money(r.perDay)}</td></tr>)}
  </tbody></table></div>
  <p className="mt-3 text-xs text-slate-500">Feed is each animal&apos;s share of the feeding records it appears in. Veterinary and medicine expenses are shared according to the treatments recorded for each animal. All other expenses are shared equally per animal per day, from the day each animal was born or the start of the period. Only animals that are still active are counted.</p>
</Drop></>}

    {active === "Breeding & Calving" && <>{subBar("Breeding & Calving")}<div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stat("Breeding events", breedingRecords.length)}{stat("Dry cows", dryCows.length)}{stat("Due within 60 days", dueSoon.length)}{stat("In-calf animals", animals.filter(a => ["In-calf Cow", "In-calf Heifer"].includes(a.category) && a.status === "Active").length)}</div><div className="mb-4 grid items-start gap-4 xl:grid-cols-3"><div className="contents"><Drop hide={tabHidden("Breeding & Calving", "Record Events")} title={"Breeding & Calving Event"} defaultOpen><button className={`${primary} mt-4`} onClick={() => setShowBreedingForm(!showBreedingForm)}>{showBreedingForm ? "Close Form" : "+ Add Event"}</button>{showBreedingForm && <form onSubmit={saveBreedingEvent} className="mt-5 grid gap-4">{inputLabel("Select cow / heifer", <select required className={field} value={breedingCowId} onChange={e => { setBreedingCowId(e.target.value); const a = animals.find(x => x.id === e.target.value); setCalfBreed(a?.breed || ""); }}><option value="">Choose animal</option>{activeAnimals.filter(a => a.sex !== "Male" && a.category !== "Calf").map(a => <option key={a.id} value={a.id}>{animalName(a.id)} · {a.category}</option>)}</select>)}{inputLabel("Event type", <select className={field} value={breedingEventType} onChange={e => setBreedingEventType(e.target.value as BreedingRecord["eventType"])}><option>Heat Detected</option><option>Insemination</option><option>Natural Mating</option><option>Pregnancy Diagnosis</option><option>Calving</option></select>)}{inputLabel("Event date", <input required type="date" className={field} value={breedingDate} onChange={e => setBreedingDate(e.target.value)} />)}{["Insemination", "Natural Mating"].includes(breedingEventType) && inputLabel("Bull / semen ID", <input className={field} value={breedingSire} onChange={e => setBreedingSire(e.target.value)} />)}{breedingEventType === "Pregnancy Diagnosis" && <>{inputLabel("Diagnosis", <select className={field} value={pregnancyResult} onChange={e => setPregnancyResult(e.target.value as "Pregnant" | "Not Pregnant")}><option>Pregnant</option><option>Not Pregnant</option></select>)}{pregnancyResult === "Pregnant" && inputLabel("Expected calving date", <input type="date" className={field} value={expectedCalvingDate || (latestService(breedingCowId, breedingDate) ? addDays(latestService(breedingCowId, breedingDate)!.date, 283) : "")} onChange={e => setExpectedCalvingDate(e.target.value)} />)}</>}{breedingEventType === "Calving" && <div className="rounded-lg border border-green-200 bg-green-50 p-4 sm:col-span-2"><h4 className="font-bold text-green-900">New calf details — calf is registered automatically</h4><p className="mt-1 text-xs text-green-800">The calf will be added to your herd and linked to its mother. Leave the name or ear tag blank if not yet assigned.</p>{inputLabel("Calf name", <input className={field} value={calfName} onChange={e => setCalfName(e.target.value)} placeholder="Optional" />)}{inputLabel("Calf ear tag", <input className={field} value={calfEarTag} onChange={e => setCalfEarTag(e.target.value)} placeholder="Optional, must be unique" />)}{inputLabel("Calf sex", <select className={field} value={calfSex} onChange={e => setCalfSex(e.target.value as "Female" | "Male" | "Unknown")}><option>Female</option><option>Male</option><option>Unknown</option></select>)}{inputLabel("Breed", <input className={field} value={calfBreed} onChange={e => setCalfBreed(e.target.value)} placeholder="Defaults to mother's breed" />)}{inputLabel("Birth weight (kg)", <input type="number" min="0" step="0.1" className={field} value={calfWeight} onChange={e => setCalfWeight(e.target.value)} />)}{inputLabel("Birth observations", <textarea className={field} rows={2} value={calfNotes} onChange={e => setCalfNotes(e.target.value)} placeholder="Calving observations, assistance, twins note, etc." />)}</div>}{inputLabel("Notes", <textarea rows={2} className={field} value={breedingNotes} onChange={e => setBreedingNotes(e.target.value)} />)}<button className={primary}>Save Breeding Event</button></form>}</Drop><Drop hide={tabHidden("Breeding & Calving", "Record Events")} title={"Record Dry-Off"}><form onSubmit={saveDryOff} className="mt-4 grid gap-4">{inputLabel("Pregnant cow", <select required className={field} value={dryOffCowId} onChange={e => setDryOffCowId(e.target.value)}><option value="">Choose cow</option>{activeCows.filter(c => latestDiagnosis(c.id)?.result === "Pregnant" && !dryPeriods.some(p => p.cowId === c.id && p.status === "Dry" && !p.calvingDate)).map(c => <option key={c.id} value={c.id}>{animalName(c.id)}</option>)}</select>)}{inputLabel("Dry-off date", <input required type="date" className={field} value={dryOffDate} onChange={e => setDryOffDate(e.target.value)} />)}<button className={primary}>Save Dry-Off</button></form><p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Dry cows are excluded from milk entries until the day after calving.</p></Drop></div><Drop hide={tabHidden("Breeding & Calving", "Breeding Calculator")} title={"Expected Calvings"} defaultOpen>{dueSoon.map(r => <p key={r.id} className="border-b py-2 text-sm">{animalName(r.cowId)} — {formatDate(r.expectedCalvingDate || "")}</p>)}{!dueSoon.length && <p className="text-sm text-slate-500">No expected calvings within 60 days.</p>}</Drop></div><Drop hide={tabHidden("Breeding & Calving", "Breeding Calculator")} title={"Breeding Calculator"} defaultOpen className="mb-4"><p className="mb-4 text-sm text-slate-600">Worked out from your insemination, mating, pregnancy diagnosis and calving records. Nothing to type: it updates every time you record a breeding event.</p>
  <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stat("Average days open", breedingStats.daysOpen === null ? "-" : `${breedingStats.daysOpen.toFixed(0)} days`)}{stat("Average calving interval", breedingStats.interval === null ? "-" : `${breedingStats.interval.toFixed(0)} days`)}{stat("Services per conception", breedingStats.perConception === null ? "-" : breedingStats.perConception.toFixed(1))}{stat("Conception rate", breedingStats.conceptionRate === null ? "-" : `${breedingStats.conceptionRate.toFixed(0)}%`)}</div>
  <p className="mb-4 text-xs text-slate-500">Based on {breedingStats.openN} completed cycle{breedingStats.openN === 1 ? "" : "s"} for days open, {breedingStats.intervalN} calving interval{breedingStats.intervalN === 1 ? "" : "s"}, {breedingStats.perConceptionN} conception{breedingStats.perConceptionN === 1 ? "" : "s"} and {breedingStats.diagN} pregnancy diagnos{breedingStats.diagN === 1 ? "is" : "es"}. A dash means there are not enough records yet. Typical dairy targets: about 85 to 115 days open, a calving interval of 12 to 13 months, and under 2 services per conception.</p>
  <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stat("Need service", countKey("service"))}{stat("Pregnancy checks due", countKey("preg-check"))}{stat("Dry-off due", countKey("dry-off"))}{stat("Calving within 14 days", countKey("calving"))}</div>
  <div className="mb-4 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">{inputLabel("Wait after calving before first service (days)", <input type="number" min="0" className={field} value={bcalc.vwp} onChange={e => setBcalc({ ...bcalc, vwp: e.target.value })} />)}{inputLabel("Target calving interval (days)", <input type="number" min="300" className={field} value={bcalc.interval} onChange={e => setBcalc({ ...bcalc, interval: e.target.value })} />)}<p className="text-xs text-slate-500 sm:col-span-2">With gestation of {GESTATION} days, a {targetInterval}-day calving interval means a cow must be successfully served within {targetInterval - GESTATION} days of calving.</p></div>
  <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Animal", "Status", "Days since calving", "Services this cycle", "Next step", "Date"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{[...breedingRows].sort((x, y) => ({ alert: 0, warn: 1, info: 2, ok: 3 })[x.tone] - ({ alert: 0, warn: 1, info: 2, ok: 3 })[y.tone]).map(r => <tr key={r.id} className="border-t align-top"><td className="p-3">{r.label}</td><td className="p-3"><span className={`rounded px-2 py-0.5 text-xs font-medium ${toneClass[r.tone]}`}>{r.status}</span><div className="mt-1 text-xs text-slate-500">{r.detail}</div></td><td className="p-3">{r.daysSinceCalving ?? "-"}</td><td className="p-3">{r.services}</td><td className="p-3">{r.nextAction}</td><td className="p-3">{r.nextDate ? formatDate(r.nextDate) : "-"}</td></tr>)}{!breedingRows.length && <tr><td colSpan={6} className="p-8 text-center text-slate-500">No breeding records yet. Record a heat, insemination, pregnancy diagnosis or calving above and this table fills in.</td></tr>}</tbody></table></div>
  <div className="mt-5 rounded-lg border border-slate-200 p-4"><h4 className="font-bold">Service date planner</h4><p className="mt-1 text-xs text-slate-500">Pick a service date to see the dates to plan around. This does not save anything.</p><div className="mt-3 grid gap-3 sm:grid-cols-3">{inputLabel("Service date", <input type="date" className={field} value={plannerDate} onChange={e => setBcalc({ ...bcalc, plannerDate: e.target.value })} />)}<div className="rounded-lg bg-slate-50 p-3 text-sm sm:col-span-2">{plannerDate ? <><p>Return heat expected: <strong>{formatDate(addDays(plannerDate, 18))} to {formatDate(addDays(plannerDate, 24))}</strong></p><p>Pregnancy check: <strong>from {formatDate(addDays(plannerDate, 35))}</strong>, best by {formatDate(addDays(plannerDate, 60))}</p><p>Expected calving: <strong>{formatDate(plannerExpected)}</strong></p><p>Dry off cow: <strong>{formatDate(addDays(plannerExpected, -60))}</strong></p><p>Next service after that calving: <strong>{formatDate(addDays(plannerExpected, vwpDays))}</strong></p></> : <p className="text-slate-500">Choose a date.</p>}</div></div></div>
</Drop><div className="grid items-start gap-4 xl:grid-cols-3"><Drop hide={tabHidden("Breeding & Calving", "History")} title={"Breeding History"} className="xl:col-span-2"><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Date", "Animal", "Event", "Bull/semen", "Result", "Expected calving", "Calf registered"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{[...breedingRecords].sort((a, b) => b.date.localeCompare(a.date)).map(r => <tr key={r.id} className="border-t"><td className="p-3">{formatDate(r.date)}</td><td className="p-3">{animalName(r.cowId)}</td><td className="p-3">{r.eventType}</td><td className="p-3">{r.sireOrBull || "-"}</td><td className="p-3">{r.result || "-"}</td><td className="p-3">{formatDate(r.expectedCalvingDate || "")}</td><td className="p-3">{r.calfId ? animalName(r.calfId) : "-"}</td></tr>)}{!breedingRecords.length && <tr><td colSpan={7} className="p-8 text-center text-slate-500">No breeding events yet.</td></tr>}</tbody></table></div></Drop><Drop hide={tabHidden("Breeding & Calving", "History")} title={"Dry Period History"}><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Cow", "Dry-off", "Expected calving", "Actual calving", "Status"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{dryPeriods.map(p => <tr key={p.id} className="border-t"><td className="p-3">{animalName(p.cowId)}</td><td className="p-3">{formatDate(p.dryOffDate)}</td><td className="p-3">{formatDate(p.expectedCalvingDate || "")}</td><td className="p-3">{formatDate(p.calvingDate || "")}</td><td className="p-3">{p.status}</td></tr>)}</tbody></table></div></Drop></div></>}

    {active === "Animal Health" && <>{subBar("Animal Health")}<div className="mb-4 grid gap-4 sm:grid-cols-3">{stat("Registered animals", animals.length)}{stat("Health records", healthRecords.length)}{stat("Upcoming follow-ups", healthRecords.filter(r => r.nextDate && r.nextDate >= today).length)}</div><div className="grid items-start gap-4 xl:grid-cols-5"><Drop hide={tabHidden("Animal Health", "Records")} title={"Animal Health Records"} className="xl:col-span-2" defaultOpen><div className="flex items-center justify-between"><button className={primary} onClick={() => setShowHealthForm(!showHealthForm)}>+ Add Health Record</button></div>{showHealthForm && <form onSubmit={saveHealth} className="mt-5 grid gap-4 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">{inputLabel("Animal", <select required className={field} value={healthAnimalId} onChange={e => setHealthAnimalId(e.target.value)}><option value="">Choose animal</option>{animals.map(a => <option key={a.id} value={a.id}>{animalName(a.id)}</option>)}</select>)}{inputLabel("Date", <input required type="date" className={field} value={healthDate} onChange={e => setHealthDate(e.target.value)} />)}{inputLabel("Activity", <select className={field} value={healthType} onChange={e => setHealthType(e.target.value)}>{["Vaccination", "Deworming", "Illness", "Treatment", "Veterinary Visit", "Hoof Care", "Other"].map(x => <option key={x}>{x}</option>)}</select>)}{inputLabel("Treatment / activity", <input required className={field} value={healthTreatment} onChange={e => setHealthTreatment(e.target.value)} />)}{inputLabel("Medicine / product", <input className={field} value={healthMedicine} onChange={e => setHealthMedicine(e.target.value)} />)}{inputLabel("Next follow-up", <input type="date" className={field} value={healthNextDate} onChange={e => setHealthNextDate(e.target.value)} />)}{inputLabel("Notes", <textarea rows={2} className={field} value={healthNotes} onChange={e => setHealthNotes(e.target.value)} />)}<button className={`${primary} sm:col-span-2`}>Save Health Record</button></form>}</Drop><Drop hide={tabHidden("Animal Health", "History")} title={"Health History"} className="xl:col-span-3"><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["Date", "Animal", "Activity", "Treatment", "Medicine", "Follow-up", "Notes", "Action"].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{healthRecords.map(r => <tr key={r.id} className="border-t"><td className="p-3">{formatDate(r.date)}</td><td className="p-3">{animalName(r.animalId)}</td><td className="p-3">{r.type}</td><td className="p-3">{r.treatment}</td><td className="p-3">{r.medicine || "-"}</td><td className="p-3">{formatDate(r.nextDate)}</td><td className="p-3">{r.notes || "-"}</td><td className="p-3"><button className="text-red-600" onClick={() => { if (confirm("Delete this health record?")) setHealthRecords(p => p.filter(x => x.id !== r.id)); }}>Delete</button></td></tr>)}{!healthRecords.length && <tr><td colSpan={8} className="p-8 text-center text-slate-500">No health records yet.</td></tr>}</tbody></table></div></Drop></div></>}

    {active === "Reports" && <>
      <style>{`@media print { body * { visibility: hidden; } .print-area, .print-area * { visibility: visible; } .print-area { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none; } @page { margin: 14mm; } }`}</style>
      <div className={`${card} mb-4 print:hidden`}>
        <h3 className="text-lg font-bold">Printable reports</h3>
        <p className="mt-1 text-sm text-slate-600">Choose a report and a period, then print it or save it as a PDF. The CSV button gives you a spreadsheet file.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          {inputLabel("Report", <select className={field} value={reportType} onChange={e => setReportType(e.target.value)}>{reportTypes.map(t => <option key={t}>{t}</option>)}</select>)}
          {reportType !== "Herd Register" && <>{inputLabel("From", <input type="date" className={field} value={reportFrom} onChange={e => setReportRange({ ...reportRange, from: e.target.value })} />)}{inputLabel("To", <input type="date" className={field} value={reportTo} onChange={e => setReportRange({ ...reportRange, to: e.target.value })} />)}</>}
          <div className="flex items-end gap-2"><button className={primary} onClick={() => window.print()}>Print / Save PDF</button><button className={secondary} onClick={downloadReportCsv}>CSV</button></div>
        </div>
        {reportFrom > reportTo && reportType !== "Herd Register" && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">The start date is after the end date, so no records will show.</p>}
      </div>
      <div className="print-area rounded-xl bg-white p-6 shadow-sm">
        <h2 className="text-2xl font-bold">{report.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{reportType === "Herd Register" ? `As at ${formatDate(today)}` : `${formatDate(reportFrom)} to ${formatDate(reportTo)}`} · Printed {formatDate(today)}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{report.summary.map(([label, value]) => <div key={label} className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-bold">{value}</p></div>)}</div>
        <div className="mt-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{report.columns.map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{report.rows.map((r, i) => <tr key={i} className="border-t">{r.map((c, j) => <td key={j} className="p-2 align-top">{c}</td>)}</tr>)}{!report.rows.length && <tr><td colSpan={report.columns.length} className="p-8 text-center text-slate-500">No records for this period.</td></tr>}</tbody></table></div>
        <p className="mt-4 text-xs text-slate-500">Prepared from the records entered in the Dairy Farm Management System. Figures are only as complete as the records kept.</p>
      </div>
    </>}

          </section>
        </div>
      </div>
    </main>
  );
}
