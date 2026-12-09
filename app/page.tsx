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
      <GlassCube cycle={PALETTES} cycleEvery={5000} waveDuration={2800} />
    </main>
  );
}
