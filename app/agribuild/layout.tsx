import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AgriBuild | Becoming a Farmer",
  description: "Plan your dairy farm, investment, land, and finances with AgriBuild.",
};

export default function AgriBuildLayout({ children }: LayoutProps<"/agribuild">) {
  return children;
}
