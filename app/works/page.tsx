import type { Metadata } from "next";

import { WorksWheel, type WorksWheelItem } from "@/components/ui/works-wheel";

export const metadata: Metadata = {
  title: "Works — Shanzhy",
};

// Screenshots of the projects themselves, taken from their GitHub repositories.
const WORKS: WorksWheelItem[] = [
  {
    title: "Jarvis",
    image: "/works/jarvis.jpg",
    href: "https://github.com/lenodrips-create/jarvis-ai",
  },
  {
    title: "Nexus",
    image: "/works/nexus.jpg",
    href: "https://github.com/lenodrips-create/nexus",
  },
  {
    title: "Rooted",
    image: "/works/rooted.jpg",
    href: "https://github.com/lenodrips-create/Rooted",
  },
  {
    title: "Kepler",
    image: "/works/kepler.jpg",
    href: "https://github.com/lenodrips-create/kepler",
  },
];

export default function WorksPage() {
  return (
    <main className="bg-background text-foreground h-svh w-full">
      <WorksWheel items={WORKS} label="Works '26" action="View" autoplay />
    </main>
  );
}
