import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dairy Academy | Becoming a Farmer",
  description: "Practical, step-by-step dairy farming lessons for Kenyan farmers.",
};

export default function AcademyLayout({ children }: LayoutProps<"/academy">) {
  return children;
}
