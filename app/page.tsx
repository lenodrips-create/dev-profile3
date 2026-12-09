import { GlassCube, type GlassCubePalette } from "@/components/ui/glass-cube";

// Every five seconds the next colour set flows across the cube as a wave.
const PALETTES: GlassCubePalette[] = [
  "fire",
  "sunset",
  "lavender",
  "violet",
  "blue",
  "ocean",
  "aurora",
  "ice",
];

export default function Home() {
  return (
    <main className="relative h-svh w-full">
      {/* the camera stays at one distance (no zoom); dragging still turns it */}
      <GlassCube
        cycle={PALETTES}
        cycleEvery={5000}
        waveDuration={2800}
        distance={16}
        zoom={false}
        caption="Software Dev · Lennon Helman"
      />
    </main>
  );
}
