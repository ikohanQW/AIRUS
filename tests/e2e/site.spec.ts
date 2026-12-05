import { expect, test, type Page } from "@playwright/test";
import { activateTestConsent, runPrefix, testDatabase, testEmployee } from "../database";
import { removeStoredFile } from "@/server/storage";
import { saveLead } from "@/server/leads";
import { digest } from "@/server/security";
import type { LeadCategory } from "@/generated/prisma/enums";

const db = testDatabase();
const navigation = {waitUntil:"domcontentloaded"} as const;
const simplePaths = ["/","/about","/services","/services/events","/services/tents","/services/research","/services/grain","/projects","/news","/partners","/documents","/contacts","/privacy","/personal-data"];
let consent: Awaited<ReturnType<typeof activateTestConsent>>;
let admin: Awaited<ReturnType<typeof testEmployee>>;
let manager: Awaited<ReturnType<typeof testEmployee>>;

test.beforeAll(async()=>{
  await db.rateLimit.deleteMany({where:{key:{in:["lead:"+digest("local"),"login-address:"+digest("local")]}}});
  admin=await testEmployee("super");
  manager=await testEmployee("manager");
  consent=await activateTestConsent();
});
test.afterAll(async()=>{
  const where = {title:{startsWith:runPrefix}};
  await db.lead.deleteMany({where:{name:{startsWith:runPrefix}}});
  await db.page.deleteMany({where});
  await db.news.deleteMany({where});
  await db.project.deleteMany({where});
  await db.tent.deleteMany({where});
  await db.grainProduct.deleteMany({where});
  await db.document.deleteMany({where});
  const files = await db.media.findMany({where});
  for (const file of files) {
    await db.media.delete({where:{id:file.id}});
    await removeStoredFile(file.storageKey);
  }
  await db.user.deleteMany({where:{id:{in:[admin?.id,manager?.id].filter(Boolean)}}});
  if (consent) await consent.restore();
  await db.$disconnect();
});
process.env.MEDIA_DIR="storage/test-uploads";

async function login(page:Page, employee: typeof admin) {
  await page.goto("/admin/login",navigation);
  await page.getByLabel("Электронная почта").fill(employee.email);
  await page.getByLabel("Пароль",{exact:true}).fill(employee.password);
  await page.getByRole("button",{name:"Войти"}).click();
  await expect(page.getByRole("heading",{name:"Обзор"})).toBeVisible();
}

async function saveForm(page:Page) {
  const path = new URL(page.url()).pathname;
  await Promise.all([
    page.waitForResponse((response)=>response.request().method()==="POST" && new URL(response.url()).pathname===path),
    page.getByRole("button",{name:"Сохранить",exact:true}).click(),
  ]);
  await expect(page.getByRole("status")).toContainText("Изменения сохранены");
}

async function createEntity(page:Page, group:string, title:string, fields:Record<string,string>) {
  await page.goto("/admin/manage/"+group+"/new",navigation);
  await page.getByLabel("Название",{exact:true}).fill(title);
  for (const [key,value] of Object.entries(fields)) {
    const locator = page.locator('[name="'+key+'"]');
    const tag = await locator.evaluate((element)=>element.tagName.toLowerCase());
    if (tag==="select") await locator.selectOption(value);
    else await locator.fill(value);
  }
  await saveForm(page);
}

function blankPdf() {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>",
    "<< /Length 0 >>\nstream\n\nendstream",
  ];
  let content = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f \n"];
  objects.forEach((value,index)=>{
    offsets.push(String(content.length).padStart(10,"0") + " 00000 n \n");
    content += (index+1) + " 0 obj\n" + value + "\nendobj\n";
  });
  const xref = content.length;
  return Buffer.from(content + "xref\n0 5\n" + offsets.join("") + "trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
}

test("public routes, SEO, correct 404, desktop and mobile navigation",async({page,request})=>{
  for (const path of simplePaths) {
    const response = await request.get(path);
    expect(response.status(),path).toBe(200);
  }
  expect((await request.get("/a-page-that-does-not-exist")).status()).toBe(404);
  expect((await request.get("/projects/no-project")).status()).toBe(404);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/services/tents");
  expect(sitemap).not.toContain("/admin");
  const response = await page.goto("/",navigation);
  expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  const canonical = await page.locator("head link[rel=canonical]").getAttribute("href");
  expect(new URL(canonical!).href).toBe("http://localhost:3100/");
  await page.locator(".desktop-nav summary").click();
  await page.locator(".desktop-nav").getByRole("link",{name:"Социологические исследования"}).click();
  await expect(page.getByRole("heading",{level:1})).toContainText("Социологические исследования");
  await page.goto("/",navigation);
  for (const width of [320,375,390,768,1024,1440,1920]) {
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await expect(page.locator(".hero-photo img")).toBeVisible();
  }
  await page.setViewportSize({width:390,height:900});
  await page.locator(".mobile-nav > summary").click();
  const mobile = page.getByRole("navigation",{name:"Мобильное меню"});
  await expect(mobile).toBeVisible();
  await mobile.getByText("Направления",{exact:true}).click();
  await mobile.getByRole("link",{name:"Трейдинг зерна"}).click();
  await expect(page.getByRole("heading",{level:1})).toContainText("Торговля зерновыми");
  await expect(mobile).not.toBeVisible();
});

test("all lead categories reach PostgreSQL and invalid or missing consent is rejected",async({page,request})=>{
  const tent = await db.tent.create({data:{title:runPrefix+" Палатка",slug:runPrefix+"-request",status:"PUBLISHED"}});
  const options:[string,LeadCategory][] = [
    ["/?utm_source=qa","GENERAL"],["/services/events","EVENTS"],["/services/tents","TENTS"],["/services/research","RESEARCH"],
    ["/services/grain","GRAIN_BUY"],["/services/grain","GRAIN_SELL"],["/partners","PARTNERSHIP"],
  ];
  for (const [path,category] of options) {
    await page.goto(path,navigation);
    const form = page.locator("#contact form");
    await form.getByLabel("Имя").fill(runPrefix + " " + category);
    if (category==="GENERAL") {
      await form.getByRole("checkbox").check();
      await form.getByRole("button",{name:"Отправить заявку"}).click();
      await expect(form.getByRole("alert")).toContainText("Укажите телефон или электронную почту");
    }
    await form.getByLabel("Электронная почта",{exact:true}).fill("site-qa@example.test");
    if (category==="GRAIN_BUY" || category==="GRAIN_SELL") await form.getByLabel("Тип обращения").selectOption(category);
    if (category==="TENTS") {
      await form.getByRole("radio",{name:tent.title,exact:true}).check();
    }
    await form.getByRole("checkbox").check();
    await form.getByRole("button",{name:/Отправить|Обсудить/}).click();
    await expect(page.locator("#contact").getByRole("status")).toContainText("принята");
    const saved = await db.lead.findFirstOrThrow({where:{name:runPrefix+" "+category,category}});
    expect(saved.consentVersion).toBe(consent.version);
    expect(saved.utm).toMatchObject({utm_source:"qa"});
    if (category==="TENTS") expect(saved.details).toMatchObject({tent:tent.title});
  }
  expect((await request.post("/api/leads",{headers:{origin:"http://localhost:3100"},data:{consent:false}})).status()).toBe(400);
  expect((await request.post("/api/leads",{headers:{origin:"https://example.test"},data:{consent:true}})).status()).toBe(403);
});

test("administrator saves draft and published content, uploads, edits CRM and exports",async({page})=>{
  test.setTimeout(120_000);
  await login(page,admin);
  await page.goto("/admin/manage/pages/new",navigation);
  await page.getByLabel("Название",{exact:true}).fill(runPrefix + " Страница");
  await page.getByLabel("URL страницы").fill("/"+runPrefix);
  await page.getByRole("button",{name:"Добавить блок"}).click();
  await page.getByLabel("Текст",{exact:true}).fill("Блок редактора");
  await saveForm(page);
  expect((await page.request.get("/"+runPrefix)).status()).toBe(404);
  await page.getByRole("link",{name:"Предпросмотр"}).click();
  await expect(page.getByText("Блок редактора")).toBeVisible();
  await page.getByRole("link",{name:"К редактированию"}).click();
  await page.locator("select[name=status]").selectOption("PUBLISHED");
  await saveForm(page);
  await page.goto("/"+runPrefix,navigation);
  await expect(page.getByText("Блок редактора")).toBeVisible();

  await page.goto("/admin/media",navigation);
  await page.getByLabel("Файл",{exact:false}).first().setInputFiles("public/images/tents.webp");
  await page.getByLabel("Название",{exact:true}).fill(runPrefix + " Фото");
  await page.getByLabel("Альтернативный текст").fill("Тестовая фотография");
  await page.getByLabel("Разрешить публичный доступ к файлу").check();
  await page.getByRole("button",{name:"Загрузить",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("Изменения сохранены");
  const media = await db.media.findFirstOrThrow({where:{title:{startsWith:runPrefix}}});
  expect((await page.request.get("/media/"+media.id)).status()).toBe(200);

  await createEntity(page,"news",runPrefix + " Новость",{slug:runPrefix,publishedAt:"2099-01-01",status:"PUBLISHED",coverId:media.id,description:"Содержимое новости"});
  expect((await page.request.get("/news/"+runPrefix)).status()).toBe(404);
  await page.getByLabel("Дата публикации (UTC)").fill("2026-01-01");
  await saveForm(page);
  await page.goto("/news?q="+runPrefix,navigation);
  await page.getByRole("link",{name:runPrefix + " Новость"}).click();
  await expect(page.getByText("Содержимое новости")).toBeVisible();

  await createEntity(page,"projects",runPrefix + " Проект",{slug:runPrefix,direction:"EVENTS",status:"PUBLISHED",coverId:media.id});
  await page.goto("/projects?direction=EVENTS",navigation);
  await expect(page.getByRole("link",{name:runPrefix + " Проект"})).toBeVisible();
  expect((await page.request.get("/projects/"+runPrefix)).status()).toBe(200);
  await page.goto("/projects?direction=GRAIN",navigation);
  await expect(page.getByRole("link",{name:runPrefix + " Проект"})).toHaveCount(0);

  await createEntity(page,"tents",runPrefix + " Шатёр",{slug:runPrefix,area:"60",capacity:"40",price:"1250",status:"PUBLISHED",coverId:media.id});
  await page.goto("/services/tents",navigation);
  await expect(page.getByRole("radio",{name:runPrefix + " Шатёр",exact:true})).toBeVisible();
  await page.goto("/services/tents/"+runPrefix,navigation);
  await expect(page.getByText("Технические характеристики")).toBeVisible();
  await createEntity(page,"grain",runPrefix + " Зерно",{slug:runPrefix,offer:"SELL",status:"PUBLISHED",amount:"4.5"});
  await page.goto("/services/grain?offer=SELL",navigation);
  await expect(page.getByRole("heading",{name:runPrefix+" Зерно"})).toBeVisible();
  await page.getByRole("link",{name:"Обсудить предложение"}).click();
  await expect(page.getByLabel("Позиция каталога")).toHaveValue(runPrefix);

  const submissionId = crypto.randomUUID();
  await saveLead({
    submissionId,category:"GENERAL",variant:"general",source:"/contacts",name:runPrefix + " CRM",
    organization:"",phone:"",email:"crm@example.test",message:"Проверка CRM",consent:true,consentVersion:consent.version,honeypot:"",details:{},utm:{},
  });
  const lead = await db.lead.findUniqueOrThrow({where:{id:submissionId}});
  await page.goto("/admin/leads/"+lead.id,navigation);
  await page.getByLabel("Статус").selectOption("PROCESSING");
  await page.getByLabel("Ответственный").selectOption(manager.id);
  await page.getByLabel("Внутренний комментарий").fill("Комментарий для проверки");
  await saveForm(page);
  await expect(page.getByText("Комментарий для проверки")).toBeVisible();
  const saved = await db.lead.findUniqueOrThrow({where:{id:lead.id},include:{history:true}});
  expect(saved.assignedId).toBe(manager.id);
  expect(saved.history.some((entry)=>entry.previous==="NEW" && entry.next==="PROCESSING")).toBe(true);
  const csv = await page.request.get("/admin/export?format=csv&q="+runPrefix);
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain(runPrefix);
  const xlsx = await page.request.get("/admin/export?format=xlsx&q="+runPrefix);
  expect(xlsx.status()).toBe(200);
  expect((await xlsx.body()).subarray(0,2).toString()).toBe("PK");
});

test("settings, published PDF documents and draft duplication",async({page,request})=>{
  await login(page,admin);
  await page.goto("/admin/settings",navigation);
  await page.getByLabel("Слоган",{exact:true}).fill(runPrefix);
  await page.getByRole("button",{name:"Сохранить настройки"}).click();
  await expect(page.getByRole("status")).toContainText("Изменения сохранены");
  await page.goto("/",navigation);
  await expect(page.locator("footer")).toContainText(runPrefix);

  await page.goto("/admin/media",navigation);
  const upload = page.locator("form").filter({has:page.locator("input[type=file]")});
  await upload.locator("input[type=file]").setInputFiles({name:"document.pdf",mimeType:"application/pdf",buffer:blankPdf()});
  await upload.getByLabel("Название",{exact:true}).fill(runPrefix + " PDF");
  await upload.getByRole("button",{name:"Загрузить",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("Изменения сохранены");
  const file = await db.media.findFirstOrThrow({where:{title:runPrefix + " PDF"}});
  expect((await request.get("/media/"+file.id)).status()).toBe(404);
  expect((await page.request.get("/media/"+file.id)).status()).toBe(200);
  const card = page.locator(".media-card").filter({hasText:runPrefix+" PDF"});
  await card.getByText("Редактировать",{exact:true}).click();
  await card.getByLabel("Публичный файл").check();
  await card.getByRole("button",{name:"Сохранить",exact:true}).click();
  await expect.poll(async()=> (await db.media.findUnique({where:{id:file.id}}))?.public).toBe(true);
  await createEntity(page,"documents",runPrefix + " Реквизиты",{status:"PUBLISHED",fileId:file.id});
  await page.goto("/documents",navigation);
  await expect(page.getByRole("heading",{name:runPrefix+" Реквизиты"})).toBeVisible();
  const download = await request.get("/media/"+file.id+"?download=1");
  expect(download.headers()["content-type"]).toBe("application/pdf");
  expect(download.headers()["content-disposition"]).toMatch(/^attachment/);

  await createEntity(page,"tents",runPrefix + " Источник",{slug:runPrefix+"-source",status:"PUBLISHED"});
  await page.getByRole("button",{name:"Создать копию как черновик"}).click();
  await expect(page.getByRole("heading",{name:runPrefix+" Источник (копия)"})).toBeVisible();
  const draft = await db.tent.findFirstOrThrow({where:{title:runPrefix + " Источник (копия)"}});
  expect(draft.status).toBe("DRAFT");
  expect((await request.get("/services/tents/"+draft.slug)).status()).toBe(404);
  await page.getByText("Удаление записи",{exact:true}).click();
  await page.getByLabel("Подтверждаю удаление").check();
  await page.getByRole("button",{name:"Удалить запись"}).click();
  await expect(page.getByRole("status")).toContainText("Запись удалена");
  expect(await db.tent.findUnique({where:{id:draft.id}})).toBeNull();
});

test("manager can see CRM while content, settings and exports remain protected",async({page,request})=>{
  const anonymous = await request.get("/admin",{maxRedirects:0});
  expect(anonymous.headers().location).toBe("/admin/login");
  await login(page,manager);
  expect((await page.request.get("/admin/leads")).status()).toBe(200);
  expect((await page.request.get("/admin/export?format=csv")).status()).toBe(403);
  expect((await page.request.get("/admin/settings")).status()).toBe(404);
  expect((await page.request.get("/admin/manage/news")).status()).toBe(404);
  await page.setViewportSize({width:390,height:900});
  await expect(page.getByRole("heading",{name:"Обзор"})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("button",{name:"Выйти"}).click();
  await expect(page).toHaveURL(/\/admin\/login/);
});
