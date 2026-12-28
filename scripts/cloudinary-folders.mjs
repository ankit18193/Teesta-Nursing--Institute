// Built-ins only. No Cloudinary SDK global config or application imports in the grant process.
import { setTimeout as wait } from "node:timers/promises";

export const names = ["gallery", "testimonials", "news", "documents", "banners", "courses"];
export const manager = "cld::role::folder::manager";
export class SetupError extends Error {}

export function adminApi(cloud, key, secret, request = fetch) {
  if (!/^[A-Za-z0-9_-]+$/.test(cloud) || !key || !secret || /[:\s]/.test(key) || /\s/.test(secret)) {
    throw new SetupError("Missing or invalid Cloudinary configuration.");
  }
  const base = "https://api.cloudinary.com/v1_1/" + cloud + "/";
  const authorization = "Basic " + Buffer.from(key + ":" + secret).toString("base64");
  return async (path, body) => {
    const method = body ? "POST" : "GET";
    const response = await request(base + path, {
      method, redirect: "error", signal: AbortSignal.timeout(20000),
      headers: { Authorization: authorization, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    });
    // Provider errors may repeat credentials or the target principal. Never echo a response.
    if (!response.ok) {
      throw new SetupError(method + " " + path.split("/")[0] + " failed (HTTP " + response.status + ").");
    }
    if (body) return; // Verify by reading back the role, even on an empty response.
    return response.json();
  };
}

async function list(api, parent) {
  const result = new Map();
  const seen = new Set();
  let cursor;
  do {
    const query = new URLSearchParams({max_results:"100"});
    if (cursor) query.set("next_cursor", cursor);
    const page = await api("folders" + (parent ? "/teesta" : "") + "?" + query);
    if (!Array.isArray(page.folders)) throw new SetupError("Invalid folder listing.");
    for (const entry of page.folders) {
      const path = entry.path ?? (parent ? "teesta/" : "") + entry.name;
      if (result.has(path) && result.get(path) !== entry.external_id) {
        throw new SetupError("Ambiguous folder listing. No folder selected.");
      }
      result.set(path, entry.external_id);
    }
    cursor = page.next_cursor;
    if (cursor && seen.has(cursor)) throw new SetupError("Repeated folder cursor.");
    seen.add(cursor);
  } while (cursor);
  return result;
}

function folderId(map, path) {
  const id = map.get(path);
  if (typeof id !== "string" || !/^[\w-]+$/.test(id)) {
    throw new SetupError("Cannot resolve " + path + " and its external ID. Check folder visibility.");
  }
  return id;
}

export async function children(api) {
  const folders = await list(api, true);
  return names.map(name => folderId(folders, "teesta/" + name));
}

async function retry(check) {
  for (const delay of [0, 1000, 2000, 4000, 8000]) {
    if (delay) await wait(delay);
    try { return await check(); }
    catch (error) {
      if (delay === 8000 || !(error instanceof SetupError)) throw error;
    }
  }
}

export async function grant(api, target) {
  const root = folderId(await list(api, false), "teesta");
  const expected = await children(api);
  if (new Set([root,...expected]).size !== names.length+1) {
    throw new SetupError("Folder IDs must be distinct.");
  }
  const path = "folder_operations/invite/" + encodeURIComponent(root);
  async function assigned() {
    const {shared_with: principals} = await api(path);
    if (!Array.isArray(principals)) throw new SetupError("Cannot inspect the existing folder roles.");
    return principals.some(p =>
      p.type === "apiKey" && String(p.id) === target &&
      p.roles?.some(r => (r.id ?? r) === manager && !r.inherited));
  }
  const present = await assigned();
  if (!present) {
    await api(path, {principal:{type:"apiKey", id:target}, operation:"add", roles:[manager]});
    await retry(async () => {
      if (!await assigned()) throw new SetupError("Manager grant could not be confirmed. Rerun setup.");
    });
  }
  return {present, expected};
}

export async function verifyFolders(runtime, expected) {
  const check = async () => {
    const actual = await children(runtime);
    if (expected && actual.some((id,i) => expected[i] !== id)) {
      throw new SetupError("The runtime key did not resolve the same six folders.");
    }
  };
  return expected ? retry(check) : check();
}
