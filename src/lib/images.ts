/**
 * Product image URLs we can render with next/image: uploaded photos ("/media/<id>"), local files ("/images/…"), Vercel Blob, and any
 * extra hosts listed in NEXT_PUBLIC_IMAGE_HOSTS (comma-separated, e.g. "res.cloudinary.com").
 * next.config.ts allows the same hosts, so the image optimiser can't be used to fetch arbitrary URLs.
 */
export const BLOB_HOST_SUFFIX = ".public.blob.vercel-storage.com";

export const extraImageHosts = () =>
  (process.env.NEXT_PUBLIC_IMAGE_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

export function isAllowedImageUrl(url: string) {
  if (url.startsWith("/")) return !url.startsWith("//") && !url.includes("..");
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return host.endsWith(BLOB_HOST_SUFFIX) || extraImageHosts().includes(host);
  } catch {
    return false;
  }
}

export const IMAGE_URL_HINT =
  "Upload the photo, or use a path like /images/products/name.jpg, or an https link on an allowed host (NEXT_PUBLIC_IMAGE_HOSTS).";
