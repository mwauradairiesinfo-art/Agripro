export type AcademyProgress = {
  completedLessonIndexes: number[];
  lastLessonIndex: number;
};

const progressKey = (slug: string) => `dairy-academy-progress-v1:${slug}`;

export function readAcademyProgress(slug: string, lessonCount: number): AcademyProgress {
  const emptyProgress: AcademyProgress = { completedLessonIndexes: [], lastLessonIndex: 0 };
  const stored = localStorage.getItem(progressKey(slug));
  if (!stored) return emptyProgress;

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    return emptyProgress;
  }
  if (typeof value !== "object" || value === null) return emptyProgress;

  const candidate = value as Record<string, unknown>;
  const completedLessonIndexes = Array.isArray(candidate.completedLessonIndexes)
    ? [...new Set(candidate.completedLessonIndexes.filter(
      (index): index is number => typeof index === "number" && Number.isInteger(index) && index >= 0 && index < lessonCount,
    ))]
    : [];
  const lastLessonIndex = typeof candidate.lastLessonIndex === "number" &&
    Number.isInteger(candidate.lastLessonIndex) &&
    candidate.lastLessonIndex >= 0 &&
    candidate.lastLessonIndex < lessonCount
    ? candidate.lastLessonIndex
    : 0;

  return { completedLessonIndexes, lastLessonIndex };
}

export function writeAcademyProgress(slug: string, progress: AcademyProgress): void {
  localStorage.setItem(progressKey(slug), JSON.stringify(progress));
}

export function getAcademyProgressPercent(progress: AcademyProgress, lessonCount: number): number {
  if (lessonCount === 0) return 0;
  return Math.round((progress.completedLessonIndexes.length / lessonCount) * 100);
}
