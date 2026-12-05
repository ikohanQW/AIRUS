import { cp, mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { config } from "dotenv";

config({quiet:true});
process.env.HOSTNAME ||= "localhost";

const root = path.resolve(".next/standalone");
await mkdir(path.join(root, ".next"), { recursive: true });
await Promise.all([
  cp("public", path.join(root, "public"), { recursive: true }),
  cp(".next/static", path.join(root, ".next/static"), { recursive: true }),
]);
process.env.MEDIA_DIR = path.resolve(process.env.MEDIA_DIR || "storage/uploads");
await import(pathToFileURL(path.join(root, "server.js")).href);
