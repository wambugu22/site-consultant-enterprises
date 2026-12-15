/** Returns the project photograph path in public/assets/projects, or a custom uploaded path. */
export function photoSrc(name) {
  if (name.startsWith('/') || name.startsWith('http')) return name;
  return `/assets/projects/${name}-1280.webp`;
}

export function photoWebp(name) {
  if (name.startsWith('/') || name.startsWith('http')) return name;
  return `/assets/projects/${name}-1280.webp`;
}

export function photoSrcSet(name) {
  if (name.startsWith('/') || name.startsWith('http')) return undefined;
  return `/assets/projects/${name}-640.webp 640w, /assets/projects/${name}-1280.webp 1280w`;
}
