"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { academySupabase } from "../../lib/academy/supabase";
import { isAcademyModule, type AcademyModule } from "../../lib/academy/types";
import { getAcademyProgressPercent, readAcademyProgress, writeAcademyProgress, type AcademyProgress } from "../../lib/academy/progress";
import { getAcademyVideoSource } from "../../lib/academy/video";
import AcademyNarratedLesson from "./narrated-lesson";

type AcademyTab = "Overview" | "Materials" | "Announcements" | "Review" | "Report";
const tabs: AcademyTab[] = ["Overview", "Materials", "Announcements", "Review", "Report"];

export default function AcademyLearnerModule({ slug }: { slug: string }) {
  const [module, setModule] = useState<AcademyModule | null>(null);
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);
  const [completedLessonIndexes, setCompletedLessonIndexes] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<AcademyTab>("Overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [progressError, setProgressError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadModule() {
      if (!academySupabase) {
        setError("The Academy database is not configured yet.");
        setLoading(false);
        return;
      }

      const { data, error: queryError } = await academySupabase
        .from("academy_modules")
        .select("*")
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();

      if (!active) return;
      if (queryError) {
        setError("We could not load this module right now. Please try again later.");
      } else if (data && isAcademyModule(data)) {
        setModule(data);
        try {
          const progress = readAcademyProgress(data.slug, data.lessons.length);
          setActiveLessonIndex(progress.lastLessonIndex);
          setCompletedLessonIndexes(progress.completedLessonIndexes);
        } catch {
          setProgressError("Your browser could not read saved lesson progress.");
        }
      }
      setLoading(false);
    }

    void loadModule();
    return () => { active = false; };
  }, [slug]);

  const progress = useMemo<AcademyProgress>(() => ({
    completedLessonIndexes,
    lastLessonIndex: activeLessonIndex,
  }), [activeLessonIndex, completedLessonIndexes]);
  const progressPercent = getAcademyProgressPercent(progress, module?.lessons.length ?? 0);
  const activeLesson = module?.lessons[activeLessonIndex];
  const videoSource = getAcademyVideoSource(activeLesson?.video_url);
  const isLessonComplete = completedLessonIndexes.includes(activeLessonIndex);

  function chooseLesson(index: number) {
    if (!module) return;
    const nextProgress = { ...progress, lastLessonIndex: index };
    try {
      writeAcademyProgress(module.slug, nextProgress);
      setProgressError("");
      setActiveLessonIndex(index);
    } catch {
      setProgressError("Your browser could not save lesson progress. Check storage permissions and try again.");
    }
  }

  function toggleLessonComplete() {
    if (!module || !activeLesson) return;
    const nextCompleted = isLessonComplete
      ? completedLessonIndexes.filter((index) => index !== activeLessonIndex)
      : [...completedLessonIndexes, activeLessonIndex].sort((a, b) => a - b);
    const nextProgress = { completedLessonIndexes: nextCompleted, lastLessonIndex: activeLessonIndex };
    try {
      writeAcademyProgress(module.slug, nextProgress);
      setCompletedLessonIndexes(nextCompleted);
      setProgressError("");
    } catch {
      setProgressError("Your browser could not save lesson progress. Check storage permissions and try again.");
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f6f2] text-[#24352b]">
      <header className="sticky top-0 z-20 border-b border-[#e1e8df] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/academy" className="flex items-center gap-2 text-sm font-bold text-[#315c3c] hover:text-[#173b28]">
            <span aria-hidden="true">←</span> <span>Dairy Academy</span>
          </Link>
          <Link href="/" className="rounded-lg px-3 py-2 text-sm font-semibold text-[#526255] hover:bg-[#f1f5ef]">Home</Link>
        </div>
      </header>

      <div className="mx-auto w-full max-w-none px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        {loading && <p role="status" className="rounded-xl border border-[#e1e8df] bg-white p-5 text-sm text-slate-600">Loading course…</p>}
        {!loading && error && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">{error}</p>}
        {!loading && !error && !module && (
          <section className="rounded-2xl border border-[#e1e8df] bg-white p-6 shadow-sm">
            <h1 className="text-2xl font-bold">Course not found</h1>
            <p className="mt-2 text-slate-600">This course may be unpublished or its address may have changed.</p>
            <Link href="/academy" className="mt-4 inline-block rounded-lg bg-[#315c3c] px-4 py-2 text-sm font-semibold text-white">Browse published courses</Link>
          </section>
        )}
        {!loading && !error && module && (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#718071]">{module.level} <span aria-hidden="true">·</span> Module {module.module_number}</p>
                <h1 className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">{module.title}</h1>
              </div>
              <Link href="/academy" className="rounded-lg border border-[#dce4da] bg-white px-3 py-2 text-sm font-semibold text-[#315c3c] hover:bg-[#f7f9f6]">All courses</Link>
            </div>

            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
              <div className="min-w-0">
                <section className="overflow-hidden rounded-2xl border border-[#e1e8df] bg-white shadow-sm">
                  {videoSource && (
                    <div className="relative aspect-video overflow-hidden bg-[#17261d]">
                      {videoSource.kind === "embed" && (
                        <iframe
                          key={videoSource.src}
                          src={videoSource.src}
                          title={activeLesson?.title ?? module.title}
                          className="absolute inset-0 h-full w-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                          allowFullScreen
                          referrerPolicy="strict-origin-when-cross-origin"
                        />
                      )}
                      {videoSource.kind === "file" && (
                        <video key={videoSource.src} className="absolute inset-0 h-full w-full" src={videoSource.src} controls preload="metadata">
                          Your browser does not support video playback.
                        </video>
                      )}
                    </div>
                  )}
                  {!videoSource && activeLesson && (
                    <AcademyNarratedLesson
                      key={`${module.slug}-${activeLessonIndex}`}
                      moduleNumber={module.module_number}
                      moduleTitle={module.title}
                      lessonTitle={activeLesson.title}
                      content={activeLesson.content}
                    />
                  )}
                  {!videoSource && !activeLesson && (
                    <div className="relative aspect-video overflow-hidden bg-[#17261d]">
                      <div className="absolute inset-0 flex items-center justify-center bg-cover bg-center" style={{ backgroundImage: 'linear-gradient(90deg, rgba(23,59,40,.90), rgba(23,59,40,.38)), url("/hero-poster.jpg")' }}>
                        <div className="max-w-sm px-6 text-center text-white">
                          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-white/40 bg-white/15 text-2xl" aria-hidden="true">▶</span>
                          <p className="mt-4 text-lg font-bold">Course lessons</p>
                          <p className="mt-2 text-sm leading-6 text-white/85">
                            Select a lesson from the course outline to get started.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="p-4 sm:p-5">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#718071]">
                      Lesson {module.lessons.length ? activeLessonIndex + 1 : 0} of {module.lessons.length}
                    </p>
                    <h2 className="mt-1 text-xl font-bold">{activeLesson?.title ?? "No lessons have been added"}</h2>
                    {activeLesson && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0eb] pt-4">
                        <p className="text-sm text-slate-600">Play the explanation or watch the video, then mark this lesson complete.</p>
                        <button
                          type="button"
                          onClick={toggleLessonComplete}
                          className={`rounded-lg px-4 py-2 text-sm font-bold ${isLessonComplete ? "border border-[#b8cdb5] bg-[#edf4eb] text-[#315c3c] hover:bg-[#e1eddc]" : "bg-[#315c3c] text-white hover:bg-[#244b30]"}`}
                        >
                          {isLessonComplete ? "✓ Completed" : "Mark lesson complete"}
                        </button>
                      </div>
                    )}
                  </div>
                </section>

                <section className="mt-5 overflow-hidden rounded-2xl border border-[#e1e8df] bg-white shadow-sm">
                  <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-[#e8ede7] px-3 pt-2" role="tablist" aria-label="Course information">
                    {tabs.map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        id={`academy-tab-${tab.toLowerCase()}`}
                        aria-selected={activeTab === tab}
                        aria-controls="academy-tab-panel"
                        onClick={() => setActiveTab(tab)}
                        className={`shrink-0 border-b-2 px-3 py-3 text-sm font-semibold ${activeTab === tab ? "border-[#52744f] text-[#315c3c]" : "border-transparent text-slate-500 hover:text-[#315c3c]"}`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  <div id="academy-tab-panel" role="tabpanel" aria-labelledby={`academy-tab-${activeTab.toLowerCase()}`} className="p-5 sm:p-6">
                    {activeTab === "Overview" && (
                      <div>
                        <h3 className="text-lg font-bold">About this course</h3>
                        <p className="mt-2 text-sm leading-7 text-slate-600">{module.summary}</p>
                        <h4 className="mt-6 font-bold">By the end, you will be able to</h4>
                        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                          {module.learning_outcomes.map((outcome, index) => (
                            <li key={`${index}-${outcome}`} className="flex gap-2 rounded-xl bg-[#f5f7f3] p-3 text-sm leading-6">
                              <span aria-hidden="true" className="font-bold text-[#52744f]">✓</span><span>{outcome}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {activeTab === "Materials" && (
                      <div>
                        <h3 className="text-lg font-bold">Lesson notes & transcript</h3>
                        <p className="mt-1 text-sm leading-6 text-slate-600">Use these notes as a quick review or when you need an accessible text alternative to the video.</p>
                        {activeLesson ? (
                          <details className="mt-4 rounded-xl border border-[#e1e8df] bg-[#f8faf7] p-4">
                            <summary className="cursor-pointer font-semibold text-[#315c3c]">Read notes for “{activeLesson.title}”</summary>
                            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-700">{activeLesson.content}</p>
                          </details>
                        ) : <p className="mt-4 text-sm text-slate-500">No lesson materials are available yet.</p>}
                      </div>
                    )}
                    {activeTab === "Announcements" && (
                      <div>
                        <h3 className="text-lg font-bold">Course announcements</h3>
                        <p className="mt-2 rounded-xl bg-[#f5f7f3] p-4 text-sm leading-6 text-slate-600">There are no new announcements for this course.</p>
                      </div>
                    )}
                    {activeTab === "Review" && (
                      <div>
                        <h3 className="text-lg font-bold">Put your learning into practice</h3>
                        <h4 className="mt-4 font-semibold">Practical assignment</h4>
                        <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">{module.assignment || "No assignment has been added yet."}</p>
                        <h4 className="mt-5 font-semibold">Review questions</h4>
                        {module.review_questions.length ? (
                          <ol className="mt-2 list-decimal space-y-3 pl-5 text-sm leading-6 text-slate-600">
                            {module.review_questions.map((question, index) => <li key={`${index}-${question}`}>{question}</li>)}
                          </ol>
                        ) : <p className="mt-2 text-sm text-slate-500">No review questions have been added yet.</p>}
                      </div>
                    )}
                    {activeTab === "Report" && (
                      <div>
                        <h3 className="text-lg font-bold">Your course report</h3>
                        <p className="mt-2 text-sm leading-6 text-slate-600">Your progress is saved in this browser on this device.</p>
                        <div className="mt-4 grid gap-3 sm:grid-cols-3">
                          <div className="rounded-xl bg-[#f5f7f3] p-4"><p className="text-2xl font-extrabold">{progressPercent}%</p><p className="mt-1 text-xs text-slate-500">Course complete</p></div>
                          <div className="rounded-xl bg-[#f5f7f3] p-4"><p className="text-2xl font-extrabold">{completedLessonIndexes.length}</p><p className="mt-1 text-xs text-slate-500">Lessons complete</p></div>
                          <div className="rounded-xl bg-[#f5f7f3] p-4"><p className="text-2xl font-extrabold">{module.lessons.length}</p><p className="mt-1 text-xs text-slate-500">Total lessons</p></div>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>

              <aside className="overflow-hidden rounded-2xl border border-[#e1e8df] bg-white shadow-sm" aria-label="Course outline">
                <div className="border-b border-[#e8ede7] p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-bold">Course outline</h2>
                    <span className="text-xs font-semibold text-slate-500">{progressPercent}% complete</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#e8ede7]" role="progressbar" aria-label="Course progress" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full rounded-full bg-[#5c8a55] transition-all" style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>
                <ol className="max-h-[28rem] divide-y divide-[#edf0eb] overflow-y-auto">
                  {module.lessons.map((lesson, index) => {
                    const complete = completedLessonIndexes.includes(index);
                    return (
                      <li key={`${index}-${lesson.title}`}>
                        <button
                          type="button"
                          onClick={() => chooseLesson(index)}
                          aria-current={activeLessonIndex === index ? "step" : undefined}
                          className={`flex w-full items-start gap-3 p-4 text-left transition ${activeLessonIndex === index ? "bg-[#f0f5ee]" : "hover:bg-[#f8faf7]"}`}
                        >
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${complete ? "bg-[#52744f] text-white" : activeLessonIndex === index ? "bg-[#315c3c] text-white" : "bg-[#edf1eb] text-[#667366]"}`}>
                            {complete ? "✓" : index + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs font-semibold text-slate-500">Lesson {index + 1}</span>
                            <span className="mt-1 block text-sm font-semibold leading-5 text-[#29382e]">{lesson.title}</span>
                            <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                              <span aria-hidden="true">{getAcademyVideoSource(lesson.video_url) ? "▶" : "▤"}</span>
                              {getAcademyVideoSource(lesson.video_url) ? "Video lesson" : "Narrated explainer"}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {!module.lessons.length && <li className="p-4 text-sm text-slate-500">No lessons have been added.</li>}
                </ol>
                {progressError && <p role="status" className="border-t border-amber-100 bg-amber-50 p-3 text-xs text-amber-900">{progressError}</p>}
                <div className="border-t border-[#e8ede7] bg-[#f8faf7] p-4">
                  <p className="text-xs leading-5 text-slate-500">Lessons without an uploaded video include a spoken explainer. Notes are available in the Materials tab.</p>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
