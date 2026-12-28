import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  hide_sensitive: true,
  secure: true
});

export type MediaCollection = "gallery" | "testimonials";

function assetFolder(collection: MediaCollection) {
  if (collection !== "gallery" && collection !== "testimonials") {
    throw new Error("Unsupported media collection");
  }
  return "teesta/" + collection;
}

// Tests use the real permission boundaries with a unique basename, never a sibling root.
function testPrefix() {
  const run = process.env.MEDIA_TEST_RUN;
  if (!run) return "";
  if (!/^[a-f0-9]{24}$/.test(run)) throw new Error("Invalid media test namespace");
  return "verify_" + run + "_";
}

export function validImage(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 4194400) return false;
  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const bytes = Buffer.from(match[2],"base64");
  if (bytes.length < 16 || bytes.length > 3 * 1024 * 1024) return false;
  if (match[1] === "jpeg") return bytes.subarray(0,3).toString("hex")==="ffd8ff";
  if (match[1] === "png") return bytes.subarray(0,8).toString("hex")==="89504e470d0a1a0a";
  return bytes.toString("ascii",0,4)==="RIFF" && bytes.toString("ascii",8,12)==="WEBP";
}

export async function uploadImage(image: string, collection: MediaCollection) {
  const folder = assetFolder(collection);
  const publicId = folder + "/" + testPrefix() + randomUUID();
  const result = await cloudinary.uploader.upload(image, {
    resource_type: "image",
    asset_folder: folder,
    public_id: publicId,
    overwrite: false,
    allowed_formats: ["jpg", "jpeg", "png", "webp"],
    transformation: [{ width: 2400, height: 2400, crop: "limit" }]
  });
  if (result.existing || result.public_id !== publicId ||
      (result.asset_folder && result.asset_folder !== folder) ||
      !result.secure_url?.startsWith("https://")) {
    throw new Error("Unexpected media upload result");
  }
  return { image: result.secure_url, imageId: result.public_id };
}

export function managedImage(publicId: string, collection: MediaCollection) {
  const folder = assetFolder(collection);
  const prefix = testPrefix();
  // Original gallery and testimonial rows used teesta/<id>. No migration is necessary.
  if (!prefix && /^teesta\/[\w-]+$/.test(publicId)) return true;
  const start = folder + "/" + prefix;
  return publicId.startsWith(start) && /^[\w-]+$/.test(publicId.slice(start.length));
}

export async function deleteImage(publicId: string, collection: MediaCollection) {
  if (!managedImage(publicId, collection)) throw new Error("Unmanaged image");
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image", invalidate: true
  });
  if (!["ok", "not found"].includes(result.result)) throw new Error("Image cleanup failed");
}
