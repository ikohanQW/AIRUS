import type { MetadataRoute } from "next";
import { publicDirectionKeys, publicOrigin } from "@/lib/site";
import { database } from "@/server/db";
import { liveNews } from "@/server/public-data";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = database();
  const [pages, services, tents, projects, news] = await Promise.all([
    db.page.findMany({where:{status:"PUBLISHED"},select:{path:true,updatedAt:true}}),
    db.service.findMany({where:{status:"PUBLISHED",key:{in:[...publicDirectionKeys]}},select:{slug:true,updatedAt:true}}),
    db.tent.findMany({where:{status:"PUBLISHED"},select:{slug:true,updatedAt:true}}),
    db.project.findMany({where:{status:"PUBLISHED",direction:{in:[...publicDirectionKeys]}},select:{slug:true,updatedAt:true}}),
    db.news.findMany({where:liveNews(),select:{slug:true,updatedAt:true}}),
  ]);
  const liveServices = new Set(services.map(({slug}) => "/services/" + slug));
  const list = pages.filter(({path}) => !path.startsWith("/services/") || liveServices.has(path)).concat(
    (liveServices.has("/services/tents") ? tents : []).map(({slug,updatedAt}) => ({path:"/services/tents/" + slug,updatedAt})),
    projects.map(({slug,updatedAt}) => ({path:"/projects/" + slug,updatedAt})),
    news.map(({slug,updatedAt}) => ({path:"/news/" + slug,updatedAt})),
  );
  return list.map(({path,updatedAt}) => ({url:new URL(path,publicOrigin()).href,lastModified:updatedAt}));
}
