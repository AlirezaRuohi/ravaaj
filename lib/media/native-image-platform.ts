type Platform = { vercel: boolean; platform: string; arch: string; glibc?: string };

// Vercel Node.js x64 uses glibc. Keep musl builds intact on Alpine/local/ARM
// environments; they are not interchangeable with glibc's native libraries.
export function unusedImagePlatformFiles(runtime: Platform): string[] {
  if (!runtime.vercel || runtime.platform !== "linux" || runtime.arch !== "x64" || !runtime.glibc) return [];
  return [
    "node_modules/@img/sharp-linuxmusl-x64/**/*",
    "node_modules/@img/sharp-libvips-linuxmusl-x64/**/*",
  ];
}
