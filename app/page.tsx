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
      {/* the camera stays still and can't be moved; the cube keeps turning by itself */}
      <GlassCube
        cycle={PALETTES}
        cycleEvery={5000}
        waveDuration={2800}
        distance={16}
        zoom={false}
        fly={false}
        interactive={false}
      />
      {/* Beside the cube. The cube's size follows the screen's height, so the
          text is placed and sized by height too; on tall narrow screens it
          sits above the cube instead. */}
      <p className="pointer-events-none absolute top-[14svh] left-1/2 z-10 -translate-x-1/2 text-center text-[clamp(1.1rem,5vw,1.6rem)] leading-none font-medium tracking-[-0.02em] whitespace-nowrap text-black [@media(min-aspect-ratio:1/1)]:top-[41svh] [@media(min-aspect-ratio:1/1)]:right-[calc(50%+29svh)] [@media(min-aspect-ratio:1/1)]:left-auto [@media(min-aspect-ratio:1/1)]:translate-x-0 [@media(min-aspect-ratio:1/1)]:-translate-y-1/2 [@media(min-aspect-ratio:1/1)]:text-right [@media(min-aspect-ratio:1/1)]:text-[2.9svh]">
        Software Dev · Lennon Helman
      </p>
    </main>
  );
}
