import Image from "next/image";
import Link from "next/link";

export const metadata = {
  title: "Becoming a Farmer | Learn farming and use free farm tools",
  description:
    "Practical farming lessons and tools for Kenyan farmers. Start with dairy: learn, plan and manage your farm.",
};

// Fill these in when you are ready. A link or email only shows when it is not empty.
const FACEBOOK_URL = "";
const TIKTOK_URL = "";
const CONTACT_EMAIL = "";

// The homepage uses a softened green-and-gold version of the farm logo palette.
const agriProFeatures = [
  "Herd register and life stages",
  "Milk records and profit",
  "Feed stock, feeding and rations",
  "Farm income and expenses",
  "Breeding and calving dates",
  "Animal health records",
  "Printable reports",
];

const upcomingLearningTopics = [
  { title: "Crop production", detail: "Soil health, planting, crop care, and harvest planning." },
  { title: "Poultry farming", detail: "Layers, broilers, housing, feeding, and flock health." },
  { title: "Goats & sheep", detail: "Small-ruminant breeding, nutrition, and health routines." },
  { title: "Horticulture", detail: "Vegetables, fruit, irrigation, and market gardening." },
  { title: "Pig farming", detail: "Housing, breeding, feeding, and farm biosecurity." },
  { title: "Fish & beekeeping", detail: "Aquaculture basics, pond care, and responsible apiary management." },
  { title: "Farm business", detail: "Record keeping, budgeting, marketing, and enterprise planning." },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0f2a19] text-green-50">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0f2a19]/90 backdrop-blur">
        <div className="relative mx-auto flex max-w-6xl items-center px-4 py-3">
          <div className="flex items-center gap-3">
            <Image src="/logo-start-do-grow.jpg" alt="Becoming a Farmer logo" width={44} height={44} className="h-11 w-11 rounded-full" />
            <span className="text-lg font-bold max-[420px]:hidden">Becoming a Farmer</span>
          </div>
          <nav className="absolute left-3/4 top-1/2 flex w-auto -translate-x-1/2 -translate-y-1/2 gap-x-5 text-sm">
            <a href="#home" className="hover:text-[#a9c56a]">Home</a>
            <a href="#learn" className="hover:text-[#a9c56a]">Learn</a>
            <a href="#tools" className="hover:text-[#a9c56a]">Tools</a>
            <a href="#contact" className="hover:text-[#a9c56a]">Contact</a>
          </nav>
        </div>
      </header>

      <section id="home" className="relative overflow-hidden">
        <video
          className="absolute inset-0 h-full w-full object-cover motion-reduce:hidden"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/hero-poster.jpg"
        >
          <source src="/hero.mp4" type="video/mp4" />
        </video>
        <Image
          src="/hero-poster.jpg"
          alt=""
          fill
          sizes="100vw"
          className="hidden object-cover motion-reduce:block"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0f2a19] via-[#0f2a19]/85 to-[#0f2a19]/35" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0f2a19] to-transparent" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#b2c978]">Practical farming for Kenya</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight md:text-5xl">
              Learn farming. Use practical tools. <span className="text-[#b2c978]">Grow your farm.</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg text-green-100">
              Practical learning and farm management resources to help you plan, manage, and grow your farm.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#tools" className="homepage-cta-primary rounded-lg px-6 py-3 font-bold">
                Browse farm tools
              </a>
              <a href="#learn" className="homepage-cta-secondary rounded-lg px-6 py-3 font-semibold">
                Learn more
              </a>
            </div>
          </div>
          <div className="flex justify-center md:justify-end">
            <Image
              src="/logo-start-do-grow.jpg"
              alt="Becoming a Farmer"
              width={600}
              height={600}
              priority
              className="h-56 w-56 rounded-full shadow-2xl ring-4 ring-[#b2c978]/25 md:h-80 md:w-80"
            />
          </div>
        </div>
      </section>

      <section id="learn" className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold text-[#b2c978]">Learn</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/5 p-5 md:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">Dairy Academy</h3>
              <span className="rounded-full bg-[#dfc26f]/15 px-3 py-1 text-xs font-medium text-[#e2cb8c]">12 modules</span>
            </div>
            <p className="mt-2 text-green-100">
              Step-by-step lessons with practical assignments, review questions, and a final farm-planning project.
            </p>
            <Link href="/academy" className="homepage-cta-primary mt-4 inline-flex rounded-lg px-4 py-2.5 text-sm font-bold">
              Explore Dairy Academy
            </Link>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-5 md:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">More farming topics</h3>
              <span className="rounded-full bg-[#dfc26f]/15 px-3 py-1 text-xs font-medium text-[#e2cb8c]">Learning paths planned</span>
            </div>
            <p className="mt-2 text-sm text-green-100">Explore the next practical guides planned for the learning library.</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingLearningTopics.map((topic) => (
                <li key={topic.title} className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <h4 className="text-sm font-semibold text-[#e2cb8c]">{topic.title}</h4>
                  <p className="mt-1 text-xs leading-5 text-green-100">{topic.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="tools" className="mx-auto max-w-6xl px-4 pb-12">
        <h2 className="text-2xl font-bold text-[#b2c978]">Tools</h2>
        <div className="tools-launchers mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#b2c978]/25 bg-white/[0.04] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-semibold">AgriPro: dairy farm management</h3>
                <p className="mt-1 text-green-100">
                  Keep your farm records safe in the cloud and use them on any phone or computer.
                </p>
              </div>
              <Link href="/agripro" className="homepage-cta-primary rounded-lg px-5 py-3 font-bold">
                Open AgriPro
              </Link>
            </div>
            <ul className="mt-5 grid gap-2 text-green-50 sm:grid-cols-2">
              {agriProFeatures.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <span className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full bg-[#b2c978]" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-[#b2c978]/25 bg-white/[0.04] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-semibold">AgriBuild: farm planning and investment</h3>
                <p className="mt-1 text-green-100">
                  Plan your land, budget, startup costs, and farm finances before you invest.
                </p>
              </div>
              <Link href="/agribuild" className="homepage-cta-primary rounded-lg px-5 py-3 font-bold">
                Open AgriBuild
              </Link>
            </div>
            <p className="mt-5 text-green-50">
              Compare farm sizes, estimate land and housing needs, project profitability, and plan for expansion.
            </p>
          </div>
        </div>
      </section>

      <section id="contact" className="mx-auto max-w-6xl px-4 pb-14">
        <h2 className="text-2xl font-bold text-[#b2c978]">Contact and follow us</h2>
        <div className="mt-3 flex flex-wrap gap-3 text-sm">
          {FACEBOOK_URL && <a href={FACEBOOK_URL} className="rounded-lg border border-white/20 px-4 py-2 hover:bg-white/10">Facebook</a>}
          {TIKTOK_URL && <a href={TIKTOK_URL} className="rounded-lg border border-white/20 px-4 py-2 hover:bg-white/10">TikTok</a>}
          {CONTACT_EMAIL && <a href={`mailto:${CONTACT_EMAIL}`} className="rounded-lg border border-white/20 px-4 py-2 hover:bg-white/10">{CONTACT_EMAIL}</a>}
          {!FACEBOOK_URL && !TIKTOK_URL && !CONTACT_EMAIL && <p className="text-green-200">Follow Becoming a Farmer on Facebook and TikTok.</p>}
        </div>
      </section>

      <footer className="border-t border-white/10 py-6 text-center text-sm text-green-200">
        Becoming a Farmer · Practical farming for Kenya
      </footer>
    </main>
  );
}
