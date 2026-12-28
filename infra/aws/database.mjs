// First install only. Read values from a private file OUTSIDE the checkout via node --env-file.
import {spawnSync} from "node:child_process";
import {PrismaClient} from "@prisma/client";
import bcrypt from "bcrypt";
import {z} from "zod";
import {guard} from "./guards.mjs";

let db;
let step="validate settings";
try {
  const url=new URL(process.env.TEESTA_MIGRATION_URL);
  const email=z.string().email().parse(process.env.TEESTA_ADMIN_EMAIL);
  const password=process.env.TEESTA_ADMIN_PASSWORD;
  guard(!/@(?:[^@]+\.)?(?:example|invalid|localhost)$/i.test(email) &&
    password?.length>=16 && Buffer.byteLength(password)<=72,"Invalid admin");
  guard(url.protocol==="postgresql:" && url.hostname.endsWith(".pooler.supabase.com") &&
    url.port==="5432" && url.pathname==="/postgres" && url.searchParams.getAll("schema").join()==="teesta" &&
    url.searchParams.getAll("sslmode").join()==="require" && url.searchParams.getAll("sslaccept").join()==="strict" &&
    !url.searchParams.has("host") && !url.searchParams.has("pgbouncer"),"Invalid direct connection");
  guard(process.argv[2]==="--approved-empty-schema","Missing approval");
  step="check empty schema";
  db=new PrismaClient({datasourceUrl:url.href});
  const [row]=await db.$queryRawUnsafe("SELECT current_schema() AS name, EXISTS (SELECT 1 FROM pg_class WHERE relnamespace = 'teesta'::regnamespace) AS occupied");
  guard(row.name==="teesta"&&!row.occupied,"Expected empty teesta schema");
  step="apply reviewed migrations";
  const env={...process.env,DATABASE_URL:url.href};
  delete env.TEESTA_ADMIN_PASSWORD;
  const result=spawnSync(process.execPath,["node_modules/prisma/build/index.js","migrate","deploy"],{env,stdio:"pipe",windowsHide:true});
  guard(result.status===0,"Migration failed");
  step="create initial administrator";
  guard(await db.admin.count()===0,"Admin already exists");
  await db.admin.create({data:{email,password:await bcrypt.hash(password,12)}});
  console.log("Schema and administrator initialized.");
} catch {
  console.error("Stopped at",step,". Inspect schema state before retrying. No reset was performed.");
  process.exitCode=1;
} finally {
  if(db) await db.$disconnect();
}
