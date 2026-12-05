import { z } from "zod";
import { currentUser, has } from "@/server/auth";
import { database } from "@/server/db";
import { readStoredFile } from "@/server/storage";

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id} = await params;
  const notFound = () => new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  if (!z.uuid().safeParse(id).success) return notFound();
  const file = await database().media.findUnique({where:{id}});
  if (!file) return notFound();
  if (!file.public) {
    const user = await currentUser();
    if (!user || !has(user,"media")) return notFound();
  }
  const attachment = new URL(request.url).searchParams.has("download");
  const safeName = encodeURIComponent(file.title.replace(/[()']/g,""));
  try {
    const data = await readStoredFile(file.storageKey);
    if (!data) return notFound();
    return new Response(new Uint8Array(data),{headers:{
      "Content-Type":file.mime,
      "Content-Length":String(data.byteLength),
      "Content-Disposition":(attachment ? "attachment" : "inline") + "; filename*=UTF-8''" + safeName,
      "Cache-Control":file.public ? "public, max-age=0, must-revalidate" : "private, no-store",
      "X-Content-Type-Options":"nosniff",
      "X-Robots-Tag":"noindex",
      "Content-Security-Policy":"default-src 'none'; script-src 'none'; object-src 'none'; base-uri 'none'; sandbox",
    }});
  } catch { return notFound(); }
}
