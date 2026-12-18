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

// Colours taken from the logo: dark green #0f2a19, lime #bcf920, yellow #f6c933.
const agriProFeatures = [
  "Herd register and life stages",
  "Milk records and profit",
  "Feed stock, feeding and rations",
  "Farm income and expenses",
  "Breeding and calving dates",
  "Animal health records",
  "Printable reports",
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0f2a19] text-green-50">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0f2a19]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Image src="/logo.jpg" alt="Becoming a Farmer logo" width={44} height={44} className="h-11 w-11 rounded-full" />
            <span className="text-lg font-bold">Becoming a Farmer</span>
          </div>
          <nav className="hidden gap-5 text-sm md:flex">
            <a href="#learn" className="hover:text-[#bcf920]">Learn</a>
            <a href="#tools" className="hover:text-[#bcf920]">Tools</a>
            <a href="#contact" className="hover:text-[#bcf920]">Contact</a>
          </nav>
          <Link href="/agripro" className="rounded-lg bg-[#f6c933] px-4 py-2 text-sm font-semibold text-[#0f2a19] hover:bg-[#ffd94d]">
            Open AgriPro
          </Link>
        </div>
      </header>

      <section className="relative overflow-hidden">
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
        <div className="absolute inset-0 bg-gradient-to-r from-[#0f2a19] via-[#0f2a19]/80 to-[#0f2a19]/25" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0f2a19] to-transparent" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-[#bcf920]">Practical farming for Kenya</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight md:text-5xl">
              Learn farming. Use practical tools. <span className="text-[#bcf920]">Grow your farm.</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg text-green-100">
              Simple lessons and free farm tools for farmers, starting with dairy.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/agripro" className="rounded-lg bg-[#f6c933] px-6 py-3 font-bold text-[#0f2a19] hover:bg-[#ffd94d]">
                Open AgriPro
              </Link>
              <a href="#learn" className="rounded-lg border border-[#bcf920]/60 px-6 py-3 font-semibold text-[#bcf920] hover:bg-white/10">
                See what is coming
              </a>
            </div>
          </div>
          <div className="flex justify-center md:justify-end">
            <Image
              src="/logo.jpg"
              alt="Becoming a Farmer"
              width={600}
              height={600}
              priority
              className="h-56 w-56 rounded-full shadow-2xl ring-4 ring-[#bcf920]/30 md:h-80 md:w-80"
            />
          </div>
        </div>
      </section>

      <section id="learn" className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="text-2xl font-bold text-[#bcf920]">Learn</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">Dairy Academy</h3>
              <span className="rounded-full bg-[#f6c933]/20 px-3 py-1 text-xs font-medium text-[#f6c933]">Coming soon</span>
            </div>
            <p className="mt-2 text-green-100">
              Step-by-step dairy farming lessons in 4 levels and 12 modules, with assignments and tests.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">More farming topics</h3>
              <span className="rounded-full bg-[#f6c933]/20 px-3 py-1 text-xs font-medium text-[#f6c933]">Coming soon</span>
            </div>
            <p className="mt-2 text-green-100">Practical guides for other farm enterprises will be added over time.</p>
          </div>
        </div>
      </section>

      <section id="tools" className="mx-auto max-w-6xl px-4 pb-12">
        <h2 className="text-2xl font-bold text-[#bcf920]">Tools</h2>
        <div className="mt-4 rounded-xl border border-[#bcf920]/30 bg-white/5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-semibold">AgriPro: dairy farm management</h3>
              <p className="mt-1 text-green-100">
                Keep your farm records safe in the cloud and use them on any phone or computer.
              </p>
            </div>
            <Link href="/agripro" className="rounded-lg bg-[#f6c933] px-5 py-3 font-bold text-[#0f2a19] hover:bg-[#ffd94d]">
              Open AgriPro
            </Link>
          </div>
          <ul className="mt-5 grid gap-2 text-green-50 sm:grid-cols-2">
            {agriProFeatures.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <span className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full bg-[#bcf920]" />
                {f}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="contact" className="mx-auto max-w-6xl px-4 pb-14">
        <h2 className="text-2xl font-bold text-[#bcf920]">Contact and follow us</h2>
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
