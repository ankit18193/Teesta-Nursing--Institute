import { parseEnv } from "node:util";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { adminApi, grant, SetupError, verifyFolders } from "./cloudinary-folders.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const setupEnvName = ".env.cloudinary-setup";
const setupEnvPath = resolve(root, setupEnvName);
const rootFields = ["CLOUDINARY_ROOT_API_KEY", "CLOUDINARY_ROOT_API_SECRET"];

function hasControl(value) {
  return [...value].some((ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127;
  });
}

function assertExcludedFromGit() {
  const options = { cwd: root, stdio: "ignore", windowsHide: true };
  const tracked = spawnSync("git", ["ls-files", "--error-unmatch", setupEnvName], options);
  if (tracked.status === 0) {
    throw new SetupError(setupEnvName + " is tracked by Git. Remove it from Git before running setup.");
  }
  const ignored = spawnSync("git", ["check-ignore", "-q", setupEnvName], options);
  if (ignored.status === 1) {
    throw new SetupError(setupEnvName + " is not excluded by Git. Add it to .gitignore before running setup.");
  }
}

function readRootCredentials(target, runtimeSecret) {
  if (rootFields.some((name) => process.env[name])) {
    throw new SetupError("Remove privileged Cloudinary variables from the terminal environment and place them only in " + setupEnvName + ".");
  }
  if (!existsSync(setupEnvPath)) {
    throw new SetupError("Create " + setupEnvName + " (gitignored) with CLOUDINARY_ROOT_API_KEY and CLOUDINARY_ROOT_API_SECRET.");
  }
  const stat = lstatSync(setupEnvPath);
  if (!stat.isFile() || stat.isSymbolicLink()) {
    throw new SetupError(setupEnvName + " must be a regular file.");
  }
  const parsed = parseEnv(readFileSync(setupEnvPath, "utf8").replace(/^\uFEFF/, ""));
  const allowed = new Set(rootFields);
  for (const name of Object.keys(parsed)) {
    if (!allowed.has(name)) {
      throw new SetupError("Only CLOUDINARY_ROOT_API_KEY and CLOUDINARY_ROOT_API_SECRET belong in " + setupEnvName + ".");
    }
  }
  const key = parsed.CLOUDINARY_ROOT_API_KEY?.trim() ?? "";
  const secret = parsed.CLOUDINARY_ROOT_API_SECRET?.trim() ?? "";
  if (!key || !secret) {
    throw new SetupError("Set both CLOUDINARY_ROOT_API_KEY and CLOUDINARY_ROOT_API_SECRET in " + setupEnvName + ".");
  }
  if (/[:\s]/.test(key) || /\s/.test(secret) || hasControl(key) || hasControl(secret)) {
    throw new SetupError("Privileged Cloudinary credentials in " + setupEnvName + " contain invalid characters.");
  }
  if (key === target || secret === runtimeSecret) {
    throw new SetupError("Use a separate privileged key and secret in " + setupEnvName + ".");
  }
  return { key, secret };
}

async function assign(cloud, target, runtimeSecret) {
  assertExcludedFromGit();
  const { key, secret } = readRootCredentials(target, runtimeSecret);
  const privileged = adminApi(cloud, key, secret);
  try {
    if ((await privileged("ping")).status !== "ok") {
      throw new SetupError("Privileged key ping failed.");
    }
  } catch (error) {
    if (error instanceof SetupError && error.message.includes("(HTTP 401)")) {
      throw new SetupError("Privileged key authentication failed (HTTP 401). Check CLOUDINARY_ROOT_API_KEY and CLOUDINARY_ROOT_API_SECRET in " + setupEnvName + " and ensure the key belongs to this product environment and is active.");
    }
    throw error;
  }
  console.log("Privileged setup key authenticated.");
  try {
    return await grant(privileged, target);
  } catch (error) {
    if (error instanceof SetupError && error.message.includes("(HTTP 401)")) {
      throw new SetupError(error.message + " The privileged key authenticated on ping but was rejected for folder operations. Ensure it has Admin/Master access for folder sharing.");
    }
    throw error;
  }
}

async function main() {
  const [mode,...extra] = process.argv.slice(2);
  if (extra.length || ![undefined,"--check","--verify"].includes(mode)) {
    throw new SetupError("Use no arguments, --check or --verify. Never pass credentials on the command line.");
  }
  if (process.env.NODE_DEBUG || process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0" || process.execArgv.length) {
    throw new SetupError("Use a plain Node terminal with TLS verification and no debugging flags.");
  }
  const env = parseEnv(readFileSync(new URL("../.env",import.meta.url),"utf8").replace(/^\uFEFF/, ""));
  const {CLOUDINARY_CLOUD_NAME:cloud,CLOUDINARY_API_KEY:key,CLOUDINARY_API_SECRET:secret} = env;
  if (!cloud || !key || !secret) throw new SetupError("Complete the three runtime Cloudinary settings in .env.");
  const fields = ["CLOUDINARY_CLOUD_NAME","CLOUDINARY_API_KEY","CLOUDINARY_API_SECRET"];
  if (fields.some(k => process.env[k] && process.env[k] !== env[k])) {
    throw new SetupError("Conflicting runtime settings in the terminal and .env. Resolve them before running setup.");
  }
  const runtime = adminApi(cloud,key,secret);
  if ((await runtime("ping")).status !== "ok") throw new SetupError("Runtime ping failed.");
  console.log("Teesta runtime key authenticated.");
  const modeInfo = await runtime("config?settings=true");
  if (modeInfo.settings?.folder_mode !== "dynamic") throw new SetupError("This application requires dynamic folders.");
  let expected;
  if (!mode) {
    console.log("Granting Manager only on teesta and its descendants to the API key in .env.");
    const result = await assign(cloud,key,secret);
    expected = result.expected;
    console.log(result.present ? "Manager role already assigned." : "Manager role assigned and read back.");
  }
  await verifyFolders(runtime, expected);
  console.log("Runtime key can list all six teesta subfolders.");
  if (mode === "--check") return;

  // Explicit allowlist. The privileged pair never enters the environment or child process.
  const childEnv = {};
  for (const name of ["PATH","SystemRoot","TEMP","TMP","HOME","USERPROFILE","LOCALAPPDATA","APPDATA","ComSpec"]) {
    if (process.env[name]) childEnv[name] = process.env[name];
  }
  for (const field of [...fields,"DATABASE_URL"]) childEnv[field] = env[field];
  const result = spawnSync(process.execPath,["tests/integration.mjs","--source-media"], {
    cwd:root, env:childEnv, stdio:["ignore","inherit","ignore"], windowsHide:true
  });
  if (result.status !== 0) throw new SetupError("Live verification incomplete. Check local PostgreSQL and permissions, then rerun with --verify.");
  console.log(mode
    ? "Setup verified without privileged credentials."
    : "Setup verified. Delete the temporary " + setupEnvName + " file now.");
}
main().catch(error=>{
  console.error(error instanceof SetupError ? error.message : "Setup stopped. Check .env, connectivity and product environment permissions.");
  process.exitCode=1;
});
