"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { academySupabase, academySupabaseConfigured } from "../../../lib/academy/supabase";
import { starterModules } from "../../../lib/academy/seed";
import {
  ACADEMY_LEVELS,
  isAcademyModule,
  type AcademyLesson,
  type AcademyModule,
  type AcademyModuleInput,
} from "../../../lib/academy/types";
import { getAcademyVideoSource, isValidAcademyVideoUrl } from "../../../lib/academy/video";

type ModuleDraft = AcademyModuleInput & { id?: string };

const blankDraft = (module_number: number): ModuleDraft => ({
  module_number,
  level: ACADEMY_LEVELS[0],
  title: "",
  slug: "",
  summary: "",
  learning_outcomes: [],
  lessons: [{ title: "", content: "" }],
  assignment: "",
  review_questions: [],
  is_published: false,
});

const linesToList = (value: string) =>
  value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

const slugify = (value: string) =>
  value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function draftDiffersFromModule(draft: ModuleDraft, module: AcademyModule) {
  return draft.module_number !== module.module_number ||
    draft.level !== module.level ||
    draft.title !== module.title ||
    draft.slug !== module.slug ||
    draft.summary !== module.summary ||
    JSON.stringify(draft.learning_outcomes) !== JSON.stringify(module.learning_outcomes) ||
    JSON.stringify(draft.lessons) !== JSON.stringify(module.lessons) ||
    draft.assignment !== module.assignment ||
    JSON.stringify(draft.review_questions) !== JSON.stringify(module.review_questions) ||
    draft.is_published !== module.is_published;
}

const primaryButton =
  "rounded-lg bg-[#315c3c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#244b30] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "rounded-lg border border-[#becbbb] bg-white px-4 py-2 text-sm font-semibold text-[#315c3c] hover:bg-[#f1f4ee] disabled:cursor-not-allowed disabled:opacity-50";
const inputClass =
  "mt-1 w-full rounded-lg border border-[#cbd3c7] bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#52744f] focus:ring-2 focus:ring-[#52744f]/15";
const labelClass = "block text-sm font-semibold text-slate-700";

function hasAcademyAdminRole(session: Session | null) {
  const role = session?.user.app_metadata?.academy_admin;
  return role === true || role === "true";
}

export default function AcademyAdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(academySupabaseConfigured);
  const [modules, setModules] = useState<AcademyModule[]>([]);
  const [draft, setDraft] = useState<ModuleDraft | null>(null);
  const [loadingModules, setLoadingModules] = useState(false);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isAdmin = hasAcademyAdminRole(session);

  const fetchModules = useCallback(async () => {
    if (!academySupabase) return { modules: [] as AcademyModule[], error: "Supabase is not configured." };
    const { data, error: queryError } = await academySupabase
      .from("academy_modules")
      .select("*")
      .order("module_number", { ascending: true });

    return {
      modules: (data ?? []).filter(isAcademyModule),
      error: queryError ? `${queryError.code}: ${queryError.message}` : null,
    };
  }, []);

  useEffect(() => {
    if (!academySupabase) return;

    let active = true;
    void academySupabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      setLoadingModules(hasAcademyAdminRole(data.session));
      setAuthLoading(false);
    });
    const { data: { subscription } } = academySupabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession);
        const nextIsAdmin = hasAcademyAdminRole(nextSession);
        setLoadingModules(nextIsAdmin);
        if (!nextIsAdmin) {
          setModules([]);
          setDraft(null);
        }
        setError("");
        setNotice("");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const adminUserId = isAdmin ? session?.user.id : null;
  useEffect(() => {
    if (!adminUserId) return;
    let active = true;
    void fetchModules().then(({ modules: loaded, error: queryError }) => {
      if (!active) return;
      if (queryError) {
        setError(`Could not read Academy modules (${queryError}). Run supabase/academy-schema.sql and confirm this account has the academy_admin claim.`);
        setModules([]);
      } else {
        setError("");
        setModules(loaded);
        setDraft((current) => current?.id ? loaded.find((module) => module.id === current.id) ?? current : current);
      }
      setLoadingModules(false);
    });
    return () => { active = false; };
  }, [adminUserId, fetchModules]);

  const publishedCount = useMemo(
    () => modules.filter((module) => module.is_published).length,
    [modules],
  );

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!academySupabase) return;
    setBusy(true);
    setError("");
    const { error: signInError } = await academySupabase.auth.signInWithPassword({ email, password });
    if (signInError) setError(signInError.message);
    setBusy(false);
  }

  async function signOut() {
    if (!academySupabase) return;
    setBusy(true);
    const { error: signOutError } = await academySupabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
    setBusy(false);
  }

  async function saveModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!academySupabase || !draft) return;
    const title = draft.title.trim();
    const slug = slugify(draft.slug);
    const lessons: AcademyLesson[] = draft.lessons
      .map((lesson) => {
        const title = lesson.title.trim();
        const content = lesson.content.trim();
        const video_url = lesson.video_url?.trim() ?? "";
        return video_url ? { title, content, video_url } : { title, content };
      })
      .filter((lesson) => lesson.title || lesson.content || lesson.video_url);
    if (!title || !slug) {
      setError("Add a module title and a valid URL slug before saving.");
      return;
    }
    if (modules.some((module) => module.id !== draft.id && module.module_number === draft.module_number)) {
      setError("That order number is already in use. Choose another number.");
      return;
    }
    if (lessons.some((lesson) => !lesson.title || !lesson.content)) {
      setError("Complete both the title and lesson content for each lesson, or remove the empty lesson.");
      return;
    }
    if (lessons.some((lesson) => lesson.video_url && !isValidAcademyVideoUrl(lesson.video_url))) {
      setError("Use a valid HTTPS YouTube, Vimeo, MP4, WebM, or Ogg video link for each lesson.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    const { id, ...draftFields } = draft;
    const payload: AcademyModuleInput = {
      ...draftFields,
      module_number: Math.max(1, Math.floor(Number(draft.module_number) || 1)),
      title,
      slug,
      summary: draft.summary.trim(),
      learning_outcomes: draft.learning_outcomes.map((item) => item.trim()).filter(Boolean),
      lessons,
      assignment: draft.assignment.trim(),
      review_questions: draft.review_questions.map((item) => item.trim()).filter(Boolean),
    };
    const result = id
      ? await academySupabase.from("academy_modules").update(payload).eq("id", id).select("*").single()
      : await academySupabase.from("academy_modules").insert(payload).select("*").single();

    if (result.error) {
      setError(result.error.code === "23505"
        ? "That URL slug is already in use. Choose a unique slug."
        : `Could not save this module. ${result.error.message}`);
    } else if (!isAcademyModule(result.data)) {
      setError("The database saved the module but returned an unexpected record. Reload the module list before continuing.");
    } else {
      setModules((current) => [...current.filter((module) => module.id !== result.data.id), result.data]
        .sort((a, b) => a.module_number - b.module_number));
      setDraft(result.data);
      setNotice(`Module ${result.data.module_number} saved.`);
    }
    setBusy(false);
  }

  async function loadStarterCurriculum() {
    if (!academySupabase) return;
    if (!window.confirm("Add the twelve starter modules as drafts? Existing modules with matching slugs will be updated.")) return;
    setBusy(true);
    setError("");
    setNotice("");
    const { modules: existing, error: readError } = await fetchModules();
    if (readError) {
      setError(`Could not check existing modules before loading the starter curriculum. ${readError}`);
      setBusy(false);
      return;
    }
    const starterCurriculum = starterModules.map((starterModule) => {
      const existingModule = existing.find((module) => module.slug === starterModule.slug);
      if (!existingModule) return starterModule;
      const videosByLessonTitle = new Map<string, string>();
      existingModule.lessons.forEach((lesson) => {
        if (lesson.video_url) videosByLessonTitle.set(lesson.title, lesson.video_url);
      });
      return {
        ...starterModule,
        lessons: starterModule.lessons.map((lesson) => {
          const video_url = videosByLessonTitle.get(lesson.title);
          return video_url ? { ...lesson, video_url } : lesson;
        }),
      };
    });
    const { error: seedError } = await academySupabase
      .from("academy_modules")
      .upsert(starterCurriculum, { onConflict: "slug" });
    if (seedError) setError(`Could not load the starter curriculum. ${seedError.message}`);
    else {
      const { modules: loaded, error: queryError } = await fetchModules();
      if (queryError) setError(`The modules were saved, but the list could not be refreshed. ${queryError}`);
      else {
        setModules(loaded);
        setNotice("Twelve starter modules were saved as drafts. Review them and publish when ready.");
      }
    }
    setBusy(false);
  }

  async function setPublished(module: AcademyModule, is_published: boolean) {
    if (!academySupabase) return;
    if (draft?.id === module.id && draftDiffersFromModule(draft, module)) {
      setError("Save or cancel your unsaved edits before changing this module's publishing status.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    const { data, error: updateError } = await academySupabase
      .from("academy_modules")
      .update({ is_published })
      .eq("id", module.id)
      .select("*")
      .single();

    if (updateError) setError(`Could not update publishing status. ${updateError.message}`);
    else if (!isAcademyModule(data)) setError("The database returned an unexpected module record.");
    else {
      setModules((current) => current.map((item) => item.id === data.id ? data : item));
      setDraft((current) => current?.id === data.id ? data : current);
      setNotice(is_published ? `${module.title} is now published.` : `${module.title} is now a draft.`);
    }
    setBusy(false);
  }

  async function removeModule(module: AcademyModule) {
    if (!academySupabase) return;
    const warning = module.is_published
      ? `Unpublish and permanently delete “${module.title}”? Learners will no longer be able to open it.`
      : `Permanently delete draft “${module.title}”?`;
    if (!window.confirm(warning)) return;

    setBusy(true);
    setError("");
    const { error: deleteError } = await academySupabase
      .from("academy_modules")
      .delete()
      .eq("id", module.id);

    if (deleteError) setError(`Could not delete the module. ${deleteError.message}`);
    else {
      setModules((current) => current.filter((item) => item.id !== module.id));
      if (draft?.id === module.id) setDraft(null);
      setNotice(`Deleted ${module.title}.`);
    }
    setBusy(false);
  }

  async function moveModule(module: AcademyModule, direction: -1 | 1) {
    if (!academySupabase) return;
    const editedModule = draft?.id ? modules.find((item) => item.id === draft.id) : undefined;
    if (draft && editedModule && draftDiffersFromModule(draft, editedModule)) {
      setError("Save or cancel your unsaved edits before changing module order.");
      return;
    }
    const ordered = [...modules].sort((a, b) => a.module_number - b.module_number);
    const index = ordered.findIndex((item) => item.id === module.id);
    const target = ordered[index + direction];
    if (!target) return;

    setBusy(true);
    setError("");
    const [first, second] = await Promise.all([
      academySupabase.from("academy_modules").update({ module_number: target.module_number }).eq("id", module.id),
      academySupabase.from("academy_modules").update({ module_number: module.module_number }).eq("id", target.id),
    ]);

    if (first.error || second.error) {
      setError(`Could not reorder modules. ${first.error?.message ?? second.error?.message ?? "Reloading current order."}`);
      const { modules: loaded, error: queryError } = await fetchModules();
      if (queryError) setError(`Could not refresh the module order. ${queryError}`);
      else setModules(loaded);
    } else {
      const reordered = ordered.map((item) => {
        if (item.id === module.id) return { ...item, module_number: target.module_number };
        if (item.id === target.id) return { ...item, module_number: module.module_number };
        return item;
      }).sort((a, b) => a.module_number - b.module_number);
      setModules(reordered);
      setNotice("Module order updated.");
    }
    setBusy(false);
  }

  function updateLesson(index: number, patch: Partial<AcademyLesson>) {
    setDraft((current) => current
      ? { ...current, lessons: current.lessons.map((lesson, i) => i === index ? { ...lesson, ...patch } : lesson) }
      : current);
  }

  const updateTextList = (key: "learning_outcomes" | "review_questions", value: string) => {
    setDraft((current) => current ? { ...current, [key]: linesToList(value) } : current);
  };

  return (
    <main className="min-h-screen bg-[#f3f2e9] text-[#24352b]">
      <header className="bg-[#173b28] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">
          <div>
            <Link href="/academy" className="text-sm text-green-100 hover:text-white">← Dairy Academy</Link>
            <h1 className="mt-1 text-xl font-bold sm:text-2xl">Admin Studio</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="rounded-lg border border-white/30 px-3 py-2 text-sm hover:bg-white/10">Home</Link>
            {session && <button type="button" className="rounded-lg bg-white/10 px-3 py-2 text-sm hover:bg-white/20 disabled:opacity-50" onClick={signOut} disabled={busy}>Sign out</button>}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:py-9">
        <section className="rounded-2xl bg-[#e1e9db] p-5 sm:p-7">
          <p className="text-sm font-bold uppercase tracking-wide text-[#4c654b]">Content management</p>
          <h2 className="mt-1 text-2xl font-extrabold">Create, organise, and publish lessons.</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[#536356]">
            Drafts are visible only to Academy admins. Publishing makes a module available on the learner Academy.
          </p>
        </section>

        {!academySupabaseConfigured && (
          <div role="alert" className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            Add the Supabase URL and anon key to the environment, then restart the app.
          </div>
        )}
        {error && <div role="alert" className="mt-4 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</div>}
        {notice && <div role="status" className="mt-4 rounded-xl border border-green-300 bg-green-50 p-4 text-sm text-green-900">{notice}</div>}

        {authLoading && <p role="status" className="mt-5 rounded-xl bg-white p-5 text-sm text-slate-600">Checking your account…</p>}
        {!authLoading && academySupabaseConfigured && !session && (
          <form onSubmit={signIn} className="mx-auto mt-6 max-w-lg rounded-2xl bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-xl font-bold">Admin sign in</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Use an existing Supabase Auth account that has the Academy admin claim. Public account registration is disabled here.</p>
            <label className={`${labelClass} mt-5`}>
              Email
              <input autoComplete="username" type="email" required className={inputClass} value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label className={`${labelClass} mt-4`}>
              Password
              <input autoComplete="current-password" type="password" required className={inputClass} value={password} onChange={(event) => setPassword(event.target.value)} />
            </label>
            <button type="submit" className={`${primaryButton} mt-5 w-full`} disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
            <p className="mt-4 rounded-lg bg-[#f4f5ef] p-3 text-xs leading-5 text-slate-600">
              First setup: run the SQL files in the <code>supabase</code> folder, then sign out and back in after an administrator grants your account the <code>academy_admin</code> claim.
            </p>
          </form>
        )}

        {!authLoading && session && !isAdmin && (
          <section className="mx-auto mt-6 max-w-2xl rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:p-7">
            <h2 className="text-xl font-bold text-amber-950">Admin access is not enabled for this account</h2>
            <p className="mt-2 text-sm leading-6 text-amber-900">
              Ask the Supabase project owner to run <code>supabase/academy-admin-setup.sql</code> for your account. Then sign out and back in to refresh your access token.
            </p>
            <button type="button" className={`${secondaryButton} mt-4`} onClick={signOut} disabled={busy}>Sign out</button>
          </section>
        )}

        {!authLoading && session && isAdmin && (
          <section className="mt-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow-sm">
              <div>
                <p className="text-sm font-semibold">{session.user.email}</p>
                <p className="mt-1 text-xs text-slate-500">{modules.length} modules · {publishedCount} published</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!modules.length && <button type="button" className={secondaryButton} onClick={loadStarterCurriculum} disabled={busy}>Load starter curriculum</button>}
                <button type="button" className={primaryButton} onClick={() => { setError(""); setNotice(""); setDraft(blankDraft(Math.max(0, ...modules.map((module) => module.module_number)) + 1)); }} disabled={busy}>
                  + New module
                </button>
              </div>
            </div>

            {loadingModules && <p role="status" className="rounded-xl bg-white p-5 text-sm text-slate-600">Loading modules…</p>}
            {!loadingModules && !error && !modules.length && (
              <p className="rounded-xl border border-dashed border-[#bdcbb7] bg-white p-6 text-center text-sm text-slate-600">
                The Academy has no modules yet. Load the starter curriculum or create a new module.
              </p>
            )}

            {!loadingModules && (
              <div className="grid items-start gap-5 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.6fr)]">
                <section className="rounded-2xl bg-white p-4 shadow-sm" aria-label="Academy modules">
                  <h2 className="px-1 text-lg font-bold">Modules</h2>
                  <ol className="mt-3 space-y-2">
                    {[...modules].sort((a, b) => a.module_number - b.module_number).map((module, index) => (
                      <li key={module.id} className={`rounded-xl border p-3 ${draft?.id === module.id ? "border-[#52744f] bg-[#f2f6ef]" : "border-[#e2e7dd]"}`}>
                        <div className="flex items-start gap-3">
                          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setError(""); setNotice(""); setDraft(module); }}>
                            <span className="text-xs font-bold uppercase tracking-wide text-[#698063]">Module {module.module_number} · {module.level}</span>
                            <span className="mt-1 block font-semibold">{module.title}</span>
                          </button>
                          <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${module.is_published ? "bg-green-100 text-green-900" : "bg-slate-100 text-slate-600"}`}>
                            {module.is_published ? "PUBLISHED" : "DRAFT"}
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button type="button" className="text-xs text-slate-600 hover:text-slate-950 disabled:opacity-40" onClick={() => void moveModule(module, -1)} disabled={busy || index === 0} aria-label={`Move ${module.title} up`}>↑ Move up</button>
                          <button type="button" className="text-xs text-slate-600 hover:text-slate-950 disabled:opacity-40" onClick={() => void moveModule(module, 1)} disabled={busy || index === modules.length - 1} aria-label={`Move ${module.title} down`}>↓ Move down</button>
                          <button type="button" className="ml-auto text-xs font-semibold text-red-700 hover:text-red-900 disabled:opacity-50" onClick={() => void removeModule(module)} disabled={busy}>Delete</button>
                        </div>
                        <button type="button" className={`mt-3 w-full rounded-lg px-3 py-2 text-xs font-semibold ${module.is_published ? "bg-amber-100 text-amber-900 hover:bg-amber-200" : "bg-green-700 text-white hover:bg-green-800"} disabled:opacity-50`} onClick={() => void setPublished(module, !module.is_published)} disabled={busy}>
                          {module.is_published ? "Unpublish module" : "Publish module"}
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="rounded-2xl bg-white p-4 shadow-sm sm:p-6">
                  {!draft && <p className="py-10 text-center text-sm text-slate-500">Choose a module to edit or create a new one.</p>}
                  {draft && (
                    <form onSubmit={saveModule} className="space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-bold">{draft.id ? "Edit module" : "New module"}</h2>
                          <p className="mt-1 text-xs text-slate-500">Changes are saved to the shared Academy database.</p>
                        </div>
                        <button type="button" className="text-sm text-slate-500 hover:text-slate-900" onClick={() => setDraft(null)}>Close editor</button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
                        <label className={labelClass}>
                          Order number
                          <input type="number" min="1" step="1" required className={inputClass} value={draft.module_number} onChange={(event) => setDraft({ ...draft, module_number: Number(event.target.value) })} />
                        </label>
                        <label className={labelClass}>
                          Learning level
                          <select className={inputClass} value={draft.level} onChange={(event) => setDraft({ ...draft, level: event.target.value as AcademyModuleInput["level"] })}>
                            {ACADEMY_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
                          </select>
                        </label>
                      </div>
                      <label className={labelClass}>
                        Module title
                        <input required className={inputClass} value={draft.title} onChange={(event) => setDraft((current) => current ? {
                          ...current,
                          title: event.target.value,
                          slug: !current.id || current.slug === slugify(current.title) ? slugify(event.target.value) : current.slug,
                        } : current)} />
                      </label>
                      <label className={labelClass}>
                        Learner page URL slug
                        <input required pattern="[a-z0-9]+(-[a-z0-9]+)*" className={inputClass} value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: slugify(event.target.value) })} />
                      </label>
                      <label className={labelClass}>
                        Summary
                        <textarea required rows={3} className={inputClass} value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} />
                      </label>
                      <label className={labelClass}>
                        Learning outcomes <span className="font-normal text-slate-500">(one per line)</span>
                        <textarea rows={4} className={inputClass} value={draft.learning_outcomes.join("\n")} onChange={(event) => updateTextList("learning_outcomes", event.target.value)} />
                      </label>

                      <fieldset className="space-y-3">
                        <legend className="text-sm font-bold text-slate-800">Lessons</legend>
                        {draft.lessons.map((lesson, index) => (
                          <div key={index} className="rounded-xl border border-[#e1e6dc] bg-[#fafbf8] p-3">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <p className="text-xs font-bold uppercase tracking-wide text-[#698063]">Lesson {index + 1}</p>
                              <button type="button" className="text-xs font-semibold text-red-700 hover:text-red-900" onClick={() => setDraft({
                                ...draft,
                                lessons: draft.lessons.filter((_, lessonIndex) => lessonIndex !== index),
                              })}>Remove lesson</button>
                            </div>
                            <label className={labelClass}>
                              Lesson title
                              <input className={inputClass} value={lesson.title} onChange={(event) => updateLesson(index, { title: event.target.value })} />
                            </label>
                            <label className={`${labelClass} mt-3`}>
                              Lesson content
                              <textarea rows={5} className={inputClass} value={lesson.content} onChange={(event) => updateLesson(index, { content: event.target.value })} />
                            </label>
                            <label className={`${labelClass} mt-3`}>
                              Lesson video link <span className="font-normal text-slate-500">(YouTube, Vimeo, or direct video file)</span>
                              <input type="url" className={inputClass} value={lesson.video_url ?? ""} placeholder="https://www.youtube.com/watch?v=…" onChange={(event) => updateLesson(index, { video_url: event.target.value })} />
                              {lesson.video_url?.trim() && !getAcademyVideoSource(lesson.video_url) && (
                                <span className="mt-1 block text-xs font-normal text-amber-800">Use an HTTPS YouTube, Vimeo, MP4, WebM, or Ogg link.</span>
                              )}
                            </label>
                          </div>
                        ))}
                        <button type="button" className={secondaryButton} onClick={() => setDraft({ ...draft, lessons: [...draft.lessons, { title: "", content: "", video_url: "" }] })}>+ Add lesson</button>
                      </fieldset>

                      <label className={labelClass}>
                        Practical assignment
                        <textarea rows={4} className={inputClass} value={draft.assignment} onChange={(event) => setDraft({ ...draft, assignment: event.target.value })} />
                      </label>
                      <label className={labelClass}>
                        Review questions <span className="font-normal text-slate-500">(one per line)</span>
                        <textarea rows={4} className={inputClass} value={draft.review_questions.join("\n")} onChange={(event) => updateTextList("review_questions", event.target.value)} />
                      </label>

                      <label className="flex items-center gap-2 rounded-lg bg-[#f3f5ef] p-3 text-sm font-semibold">
                        <input type="checkbox" checked={draft.is_published} onChange={(event) => setDraft({ ...draft, is_published: event.target.checked })} />
                        Publish when saved
                      </label>
                      <div className="flex flex-wrap gap-2 border-t border-[#e2e7dd] pt-4">
                        <button type="submit" className={primaryButton} disabled={busy}>{busy ? "Saving…" : "Save module"}</button>
                        <button type="button" className={secondaryButton} onClick={() => setDraft(null)} disabled={busy}>Cancel</button>
                      </div>
                    </form>
                  )}
                </section>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
