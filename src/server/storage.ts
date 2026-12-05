import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const root = () => path.resolve(process.env.MEDIA_DIR || "storage/uploads");
const bucket = () => process.env.S3_BUCKET;
const objectKey = (key:string) => "airus/" + key;
const local = (key:string) => {
  if (!/^[a-f0-9-]{36}\.(webp|pdf)$/.test(key)) throw new Error("Invalid storage key");
  return path.join(root(),key);
};
let client: S3Client | undefined;
function s3() {
  return client ??= new S3Client({
    region:process.env.S3_REGION || "us-east-1",
    endpoint:process.env.S3_ENDPOINT || undefined,
    forcePathStyle:process.env.S3_FORCE_PATH_STYLE === "1",
  });
}
export async function uploadFile(key:string,data:Buffer,mime:string) {
  const name = local(key);
  const target = bucket();
  if (target) { await s3().send(new PutObjectCommand({Bucket:target,Key:objectKey(key),Body:data,ContentType:mime})); return; }
  await mkdir(root(),{recursive:true,mode:0o750});
  await writeFile(name,data,{flag:"wx",mode:0o640});
}
export async function readStoredFile(key:string) {
  const name = local(key);
  const target = bucket();
  if (target) return (await s3().send(new GetObjectCommand({Bucket:target,Key:objectKey(key)}))).Body?.transformToByteArray();
  return readFile(name);
}
export async function removeStoredFile(key:string) {
  const name = local(key);
  const target = bucket();
  if (target) { await s3().send(new DeleteObjectCommand({Bucket:target,Key:objectKey(key)})); return; }
  try { await unlink(name); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
