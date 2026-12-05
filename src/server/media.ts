import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import { database } from "./db";
import { Prisma } from "@/generated/prisma/client";

export const MAX_UPLOAD = 8 * 1024 * 1024;
export async function inspectFile(content:Buffer) {
  if (!content.length || content.length > MAX_UPLOAD) throw new Error("Size limit");
  const kind = await fileTypeFromBuffer(content);
  if (kind?.mime==="application/pdf") {
    if (content.subarray(0,5).toString()!=="%PDF-" || !content.subarray(-2048).toString().includes("%%EOF")) throw new Error("Invalid PDF");
    return {content,mime:kind.mime,width:null,height:null,extension:"pdf"};
  }
  if (!kind || !["image/jpeg","image/png","image/webp","image/avif"].includes(kind.mime)) throw new Error("Unsupported format");
  const {data,info} = await sharp(content,{limitInputPixels:30_000_000,failOn:"error"}).rotate().resize({
    width:2200,height:2200,fit:"inside",withoutEnlargement:true,
  }).webp({quality:84}).toBuffer({resolveWithObject:true});
  return {content:data,mime:"image/webp",width:info.width,height:info.height,extension:"webp"};
}
export async function mediaInUse(id:string,tx:Prisma.TransactionClient = database()) {
  const row = await tx.media.findUnique({where:{id},select:{_count:{select:{
    tentCovers:true,projectCovers:true,newsCovers:true,grainCovers:true,tentImages:true,projectImages:true,newsImages:true,partners:true,documents:true,
  }}}});
  if (!row) return false;
  if (Object.values(row._count).some(Boolean)) return true;
  const reference = "/media/" + id;
  const [linked] = await tx.$queryRaw<{ inUse:boolean }[]>`
    SELECT EXISTS(
      SELECT 1 FROM "PageBlock" WHERE POSITION(${reference} IN data::text) > 0
      UNION ALL SELECT 1 FROM "SiteSettings" WHERE POSITION(${reference} IN data::text) > 0
      UNION ALL SELECT 1 FROM "Service" WHERE image = ${reference}
      UNION ALL SELECT 1 FROM "SeoMetadata" WHERE image = ${reference}
    ) AS "inUse"
  `;
  return linked.inUse;
}
