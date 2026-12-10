import "server-only";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_SECRET_KEY,
});

const FOLDER = "Bondiva";

export const FILE_TYPES: Record<string, { ext: string; kind: "image" | "video"; max: number }> = {
  "image/jpeg":    { ext: "jpg",  kind: "image", max: 10  * 1024 * 1024 },
  "image/png":     { ext: "png",  kind: "image", max: 10  * 1024 * 1024 },
  "image/webp":    { ext: "webp", kind: "image", max: 10  * 1024 * 1024 },
  "image/avif":    { ext: "avif", kind: "image", max: 10  * 1024 * 1024 },
  "image/gif":     { ext: "gif",  kind: "image", max: 10  * 1024 * 1024 },
  "video/mp4":     { ext: "mp4",  kind: "video", max: 300 * 1024 * 1024 },
  "video/webm":    { ext: "webm", kind: "video", max: 300 * 1024 * 1024 },
  "video/quicktime":{ ext: "mov", kind: "video", max: 300 * 1024 * 1024 },
};

export const MIME_BY_EXT: Record<string, string> = Object.fromEntries(
  Object.entries(FILE_TYPES).map(([mime, { ext }]) => [ext, mime]),
);

function magicOk(ext: string, sig: Buffer) {
  switch (ext) {
    case "jpg":  return sig[0] === 0xff && sig[1] === 0xd8;
    case "png":  return sig.subarray(0, 4).toString("hex") === "89504e47";
    case "gif":  return sig.subarray(0, 3).toString() === "GIF";
    case "webp": return sig.subarray(8, 12).toString() === "WEBP";
    case "avif":
    case "mp4":
    case "mov":  return sig.subarray(4, 8).toString() === "ftyp" || (ext === "mov" && ["moov", "wide", "mdat"].includes(sig.subarray(4, 8).toString()));
    case "webm": return sig.subarray(0, 4).toString("hex") === "1a45dfa3";
    default:     return false;
  }
}

export class UploadError extends Error {}

export async function saveStream(body: ReadableStream<Uint8Array>, mime: string) {
  const type = FILE_TYPES[mime];
  if (!type) throw new UploadError("Unsupported file type. Use JPG/PNG/WebP/AVIF/GIF images or MP4/WebM/MOV videos.");

  const chunks: Uint8Array[] = [];
  let size = 0;
  let head = Buffer.alloc(0);
  const reader = body.getReader();

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > type.max) throw new UploadError(`File is too large (max ${Math.round(type.max / 1024 / 1024)} MB).`);
    if (head.length < 16) head = Buffer.concat([head, Buffer.from(value)]).subarray(0, 16);
    chunks.push(value);
  }

  if (size === 0) throw new UploadError("Empty file.");
  if (!magicOk(type.ext, head)) throw new UploadError("That file doesn't match its type.");

  const buffer = Buffer.concat(chunks);

  const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      { resource_type: type.kind === "video" ? "video" : "image", folder: FOLDER },
      (err, res) => (err ? reject(err) : resolve(res!)),
    ).end(buffer);
  });

  return { url: result.secure_url, kind: type.kind, size };
}

/** Hosts we'll download profile pictures / banners from (API responses only point here). */
const REMOTE_IMAGE_HOSTS = /(^|\.)(googleusercontent\.com|ggpht\.com|ytimg\.com|cdninstagram\.com|fbcdn\.net)$/i;

/**
 * Copy a public profile image (YouTube / Instagram CDN) into our Cloudinary, so it
 * doesn't expire. Also returns Cloudinary's predominant colours (for the accent).
 */
export async function saveRemoteImage(src: string, folder = `${FOLDER}/talent`) {
  const u = new URL(src);
  if (u.protocol !== "https:" || !REMOTE_IMAGE_HOSTS.test(u.hostname)) throw new UploadError("Image host not allowed");
  const res = await fetch(u, { signal: AbortSignal.timeout(10000), redirect: "error" });
  const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!res.ok || !mime.startsWith("image/")) throw new UploadError(`Couldn't download image (${res.status})`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.byteLength > 10 * 1024 * 1024) throw new UploadError("Image too large");

  const result = await new Promise<{ secure_url: string; colors?: [string, number][] }>((resolve, reject) => {
    cloudinary.uploader.upload_stream({ resource_type: "image", folder, colors: true }, (err, r) => (err ? reject(err) : resolve(r as never))).end(buffer);
  });
  return { url: result.secure_url, colors: result.colors ?? [] };
}
