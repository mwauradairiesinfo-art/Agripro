"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { academySupabase, academySupabaseConfigured } from "../../lib/academy/supabase";
import {
  ACADEMY_LEVELS,
  getAcademyLevelSlug,
  isAcademyModule,
  type AcademyLevel,
  type AcademyModule,
} from "../../lib/academy/types";
import { readAcademyProgress, type AcademyProgress } from "../../lib/academy/progress";

const emptyProgress: AcademyProgress = { completedLessonIndexes: [], lastLessonIndex: 0 };
const cardClass = "rounded-2xl border border-[#e1e8df] bg-white shadow-sm";

export default function AcademyHomePage({ initialLevel }: { initialLevel?: AcademyLevel } = {}) {
  const [modules, setModules] = useState<AcademyModule[]>([]);
  const [progressBySlug, setProgressBySlug] = useState<Record<string, AcademyProgress>>({});
  const selectedLevel = initialLevel ?? "All levels";
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [progressError, setProgressError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadModules() {
      if (!academySupabase) {
        setError("The Academy database is not configured yet.");
        setLoading(false);
        return;
      }

      const { data, error: queryError } = await academySupabase
        .from("academy_modules")
        .select("*")
        .eq("is_published", true)
        .order("module_number", { ascending: true });

      if (!active) return;
      if (queryError) {
        setError("We could not load the lessons right now. Please try again later.");
      } else {
        const publishedModules = (data ?? []).filter(isAcademyModule);
        setModules(publishedModules);
        try {
          setProgressBySlug(Object.fromEntries(
            publishedModules.map((module) => [module.slug, readAcademyProgress(module.slug, module.lessons.length)]),
          ));
        } catch {
          setProgressError("Your browser could not read saved lesson progress.");
        }
      }
      setLoading(false);
    }

    void loadModules();
    return () => { active = false; };
  }, []);

  const matchingModules = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return modules.filter((module) =>
      !normalizedSearch || `${module.title} ${module.summary} ${module.level}`.toLowerCase().includes(normalizedSearch),
    );
  }, [modules, search]);
  const filteredModules = selectedLevel === "All levels"
    ? matchingModules
    : matchingModules.filter((module) => module.level === selectedLevel);

  const totalLessons = modules.reduce((total, module) => total + module.lessons.length, 0);
  const completedLessons = modules.reduce(
    (total, module) => total + (progressBySlug[module.slug] ?? emptyProgress).completedLessonIndexes.length,
    0,
  );
  const overallProgress = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const nextModule = modules.find((module) =>
    (progressBySlug[module.slug] ?? emptyProgress).completedLessonIndexes.length < module.lessons.length,
  );

  return (
    <main className="min-h-screen bg-[#f4f6f2] text-[#24352b]">
      <header className="sticky top-0 z-20 border-b border-[#e1e8df] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/academy" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e7f0e5] text-lg" aria-hidden="true">✦</span>
            <span>
              <span className="block text-xs font-semibold uppercase tracking-wide text-[#718071]">Becoming a Farmer</span>
              <span className="block text-lg font-bold leading-tight text-[#173b28]">Dairy Academy</span>
            </span>
          </Link>
          <nav aria-label="Main navigation" className="flex items-center gap-2 text-sm">
            <Link href="/" className="hidden rounded-lg px-3 py-2 font-semibold text-[#526255] hover:bg-[#f1f5ef] sm:inline-flex">Home</Link>
            <Link href="/academy/admin" className="rounded-lg bg-[#315c3c] px-3 py-2 font-semibold text-white hover:bg-[#244b30]">Admin Studio</Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <section id="courses" className="scroll-mt-24" aria-labelledby="courses-title">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#718071]">Your learning path</p>
              <h2 id="courses-title" className="mt-1 text-2xl font-extrabold sm:text-3xl">Explore courses</h2>
              <p className="mt-1 text-sm text-slate-600">Choose a course and learn at your own pace.</p>
            </div>
            <label className="relative block w-full sm:max-w-xs">
              <span className="sr-only">Search courses</span>
              <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search courses" className="w-full rounded-xl border border-[#dce4da] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#52744f] focus:ring-2 focus:ring-[#52744f]/15" />
            </label>
          </div>

          <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="order-2 ml-auto w-full min-w-0 max-w-[360px] lg:order-none lg:col-start-2 lg:row-start-1">
              {loading && <p role="status" className={`${cardClass} p-5 text-sm text-slate-600`}>Loading published courses…</p>}
              {!loading && error && (
                <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-semibold">{error}</p>
                  {!academySupabaseConfigured && <p className="mt-1">Ask the site administrator to connect Supabase and run the Academy setup.</p>}
                </div>
              )}
              {progressError && <p role="status" className="mt-4 text-sm text-amber-800">{progressError}</p>}
              {!loading && !error && !modules.length && (
                <p className={`${cardClass} p-5 text-sm text-slate-600`}>There are no published courses yet. Please check back soon.</p>
              )}
              {!loading && !error && modules.length > 0 && !filteredModules.length && search && (
                <p className={`${cardClass} p-5 text-sm text-slate-600`}>No courses match that search. Try another title or level.</p>
              )}

              {!loading && !error && filteredModules.length > 0 && (
                <details id="course-list" className="group relative z-30">
                  <summary className={`${cardClass} flex cursor-pointer list-none items-center justify-between gap-4 p-4 marker:hidden hover:bg-[#fafbf9] [&::-webkit-details-marker]:hidden`}>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold uppercase tracking-wide text-[#718071]">Browse by level</span>
                      <span className="mt-1 block truncate font-bold text-[#24352b]">
                        {selectedLevel} <span className="font-normal text-slate-500">· {filteredModules.length} {filteredModules.length === 1 ? "course" : "courses"}</span>
                      </span>
                    </span>
                    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f1f5ef] text-[#315c3c] transition-transform group-open:rotate-180">⌄</span>
                  </summary>
                  <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-[65vh] overflow-y-auto rounded-2xl border border-[#dce4da] bg-white p-2 shadow-xl">
                    <Link href="/academy" className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-[#315c3c] hover:bg-[#f1f5ef]">
                      <span>All levels</span><span className="text-xs font-normal text-slate-500">Browse every course</span>
                    </Link>
                    <div className="mt-1 space-y-1">
                      {ACADEMY_LEVELS.map((level) => {
                        const levelModules = matchingModules.filter((module) => module.level === level);
                        return (
                          <details key={level} name="academy-level-menu" className="group/level rounded-xl border border-[#edf0eb]">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm font-semibold text-[#29382e] marker:hidden hover:bg-[#f8faf7] [&::-webkit-details-marker]:hidden">
                              <span>{level}</span>
                              <span className="flex items-center gap-2 text-xs font-medium text-slate-500">
                                {levelModules.length} {levelModules.length === 1 ? "course" : "courses"}
                                <span aria-hidden="true" className="text-[#315c3c] transition-transform group-open/level:rotate-180">⌄</span>
                              </span>
                            </summary>
                            <div className="border-t border-[#edf0eb] p-2">
                              <Link href={`/academy/levels/${getAcademyLevelSlug(level)}`} className="mb-1 block rounded-lg bg-[#f1f5ef] px-3 py-2 text-xs font-bold text-[#315c3c] hover:bg-[#e7f0e5]">
                                View all {level} courses
                              </Link>
                              {levelModules.map((module) => (
                                <Link key={module.id} href={`/academy/${module.slug}`} className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-[#f8faf7]">
                                  <span className="min-w-0 truncate">{module.title}</span>
                                  <span className="shrink-0 text-xs text-slate-500">{module.lessons.length} lessons</span>
                                </Link>
                              ))}
                              {!levelModules.length && <p className="px-3 py-2 text-xs text-slate-500">No matching courses in this level.</p>}
                            </div>
                          </details>
                        );
                      })}
                    </div>
                  </div>
                </details>
              )}
            </div>

            <aside className={`${cardClass} order-3 p-5 sm:p-6 lg:order-none lg:col-span-2 lg:row-start-2`} aria-label="Learning progress">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-bold">Your progress</h2>
                <span className="rounded-full bg-[#edf4eb] px-2.5 py-1 text-xs font-bold text-[#315c3c]">{overallProgress}%</span>
              </div>
              <p className="mt-1 text-sm text-slate-500">Keep building your dairy skills</p>
              <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-[#e8ede7]" role="progressbar" aria-label="Overall course progress" aria-valuenow={overallProgress} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-[#5c8a55] transition-all" style={{ width: `${overallProgress}%` }} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#f6f8f5] p-3">
                  <p className="text-xl font-extrabold">{completedLessons}<span className="text-sm font-semibold text-slate-400">/{totalLessons}</span></p>
                  <p className="mt-1 text-xs text-slate-500">Lessons complete</p>
                </div>
                <div className="rounded-xl bg-[#f6f8f5] p-3">
                  <p className="text-xl font-extrabold">{modules.length}</p>
                  <p className="mt-1 text-xs text-slate-500">Courses available</p>
                </div>
              </div>
              {nextModule && (
                <Link href={`/academy/${nextModule.slug}`} className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#e4e9e2] p-3 hover:bg-[#f7f9f6]">
                  <span className="min-w-0">
                    <span className="block text-[11px] font-bold uppercase tracking-wide text-[#718071]">Up next</span>
                    <span className="mt-1 block truncate text-sm font-semibold">{nextModule.title}</span>
                  </span>
                  <span aria-hidden="true" className="text-lg text-[#52744f]">→</span>
                </Link>
              )}
            </aside>

            <section className="relative order-1 overflow-hidden rounded-3xl bg-gradient-to-br from-[#214a34] via-[#315c3c] to-[#6d8b5a] p-6 text-white shadow-sm sm:p-8 lg:order-none lg:col-start-1 lg:row-start-1" aria-label="Academy welcome">
              <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border-[34px] border-white/10" aria-hidden="true" />
              <div className="relative max-w-2xl">
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#d9e8d0]">Learn · practise · grow</p>
                <h2 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl">Welcome to Dairy Academy</h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-green-50 sm:text-base">
                  Build practical dairy-farming skills through guided lessons, farm assignments, and videos selected by your Academy team.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <a href="#course-list" className="rounded-lg bg-[#f6c933] px-3 py-2 text-sm font-bold text-[#233b2b] shadow-sm hover:bg-[#ffdc64]">
                    Browse courses <span aria-hidden="true">↓</span>
                  </a>
                  {nextModule && (
                    <Link href={`/academy/${nextModule.slug}`} className="rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/20">
                      Continue learning
                    </Link>
                  )}
                </div>
              </div>
            </section>
          </div>
        </section>

      </div>
    </main>
  );
}
