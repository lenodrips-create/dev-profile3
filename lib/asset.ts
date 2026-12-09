// Files in public/ referenced from plain <img> tags need the base path the
// site is served under (e.g. /dev-profile3 on GitHub Pages).
export const asset = (path: string) =>
  `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;
