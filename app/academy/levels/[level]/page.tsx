import { Suspense } from "react";
import { notFound } from "next/navigation";
import AcademyHomePage from "../../page";
import { getAcademyLevelFromSlug } from "../../../../lib/academy/types";

function AcademyLevelPageContent({ slug }: { slug: string }) {
  const level = getAcademyLevelFromSlug(slug);
  if (!level) notFound();
  return <AcademyHomePage initialLevel={level} />;
}

export default function AcademyLevelPage({
  params,
}: PageProps<"/academy/levels/[level]">) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#f4f6f2] p-6 text-center text-sm text-slate-600">Loading courses…</main>}>
      {params.then(({ level }) => <AcademyLevelPageContent slug={level} />)}
    </Suspense>
  );
}
