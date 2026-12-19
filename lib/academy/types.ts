export const ACADEMY_LEVELS = [
  "Foundations",
  "Planning & Setup",
  "Herd & Farm Management",
  "Business & Growth",
] as const;

export type AcademyLevel = (typeof ACADEMY_LEVELS)[number];

const academyLevelSlugs: Record<AcademyLevel, string> = {
  Foundations: "foundations",
  "Planning & Setup": "planning-setup",
  "Herd & Farm Management": "herd-farm-management",
  "Business & Growth": "business-growth",
};

export function getAcademyLevelSlug(level: AcademyLevel): string {
  return academyLevelSlugs[level];
}

export function getAcademyLevelFromSlug(slug: string): AcademyLevel | undefined {
  return ACADEMY_LEVELS.find((level) => academyLevelSlugs[level] === slug);
}

export type AcademyLesson = {
  title: string;
  content: string;
  video_url?: string;
};

export type AcademyModule = {
  id: string;
  module_number: number;
  level: AcademyLevel;
  title: string;
  slug: string;
  summary: string;
  learning_outcomes: string[];
  lessons: AcademyLesson[];
  assignment: string;
  review_questions: string[];
  is_published: boolean;
  updated_at?: string;
};

export type AcademyModuleInput = Omit<AcademyModule, "id" | "updated_at">;

export function isAcademyModule(value: unknown): value is AcademyModule {
  if (typeof value !== "object" || value === null) return false;

  const candidate = value as Record<string, unknown>;
  const isStringArray = (items: unknown): items is string[] =>
    Array.isArray(items) && items.every((item) => typeof item === "string");
  const isLessonArray = (lessons: unknown): lessons is AcademyLesson[] =>
    Array.isArray(lessons) &&
    lessons.every((lesson) =>
      typeof lesson === "object" &&
      lesson !== null &&
      "title" in lesson &&
      typeof lesson.title === "string" &&
      "content" in lesson &&
      typeof lesson.content === "string" &&
      (!("video_url" in lesson) || typeof lesson.video_url === "string")
    );

  return typeof candidate.id === "string" &&
    typeof candidate.module_number === "number" &&
    typeof candidate.level === "string" &&
    ACADEMY_LEVELS.includes(candidate.level as AcademyLevel) &&
    typeof candidate.title === "string" &&
    typeof candidate.slug === "string" &&
    typeof candidate.summary === "string" &&
    isStringArray(candidate.learning_outcomes) &&
    isLessonArray(candidate.lessons) &&
    typeof candidate.assignment === "string" &&
    isStringArray(candidate.review_questions) &&
    typeof candidate.is_published === "boolean";
}
