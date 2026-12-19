import { Suspense } from "react";
import AcademyLearnerModule from "../learner-module";

export default function AcademyModulePage({
  params,
}: PageProps<"/academy/[slug]">) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f3f2e9] p-6 text-center text-sm text-slate-600">Loading lesson…</main>}>
      {params.then(({ slug }) => <AcademyLearnerModule slug={slug} />)}
    </Suspense>
  );
}
