import type { ImgHTMLAttributes } from "react";

/**
 * RuntimeImage is reserved for media URLs chosen at runtime (uploads, Blob
 * previews, external user media and admin previews). Those sources cannot be
 * safely enumerated in Next Image remotePatterns, so they intentionally use a
 * native image element through one reviewed boundary.
 */
export function RuntimeImage({ decoding = "async", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img decoding={decoding} {...props} />;
}
