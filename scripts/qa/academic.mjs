// From the project root, run with Playwright Core available via NODE_PATH.
// Use a dedicated local Vite process. Remote network requests are intercepted.
import { createRequire } from "node:module";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = "http://127.0.0.1:5187";
const project = readFileSync(".env","utf8").match(/VITE_SUPABASE_PROJECT_ID=["']?([\w-]+)/)[1];
const dir = process.env.FLORA_QA_DIR;
if (dir) mkdirSync(dir, {recursive:true});
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH });
try {
  const ctx = await browser.newContext({ serviceWorkers:"block", reducedMotion:"reduce",viewport:{width:1440,height:960} });
  const user = { id:"00000000-0000-4000-8000-000000000001", email:"qa@example.invalid", user_metadata:{}, app_metadata:{} };
  let failRead=false, writes=0;
  await ctx.routeWebSocket(/supabase/,()=>{});
  await ctx.route("**/*",route => {
    const req=route.request(), url=new URL(req.url());
    if (url.origin===base) return route.continue();
    if (!url.hostname.endsWith("supabase.co")) return route.abort();
    const progress=url.pathname.endsWith("/medicine_progress");
    if (progress && req.method()==="POST") writes++;
    return route.fulfill({
      status:failRead && progress && req.method()==="GET"?403:200,
      json:url.pathname.endsWith("/profiles")?[{id:user.id,is_admin:false}]:[],
      headers:{"access-control-allow-origin":"*","access-control-allow-headers":"*"},
    });
  });
  await ctx.addInitScript(({user,project})=>{
    localStorage.setItem("sb-"+project+"-auth-token",JSON.stringify({user, access_token:"qa",refresh_token:"qa",expires_at:Date.now()/1000+7200,token_type:"bearer"}));
  },{user,project});
  const page=await ctx.newPage();
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  const button = name => page.getByRole("button",{name,exact:true});
  const heading = page.getByRole("heading",{name:"Central acadêmica"});
  const shot=async name=>{
    await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    await page.waitForTimeout(360);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),name);
    if(dir) await page.screenshot({path:dir+"/"+name+".jpg",quality:89,fullPage:true});
  };
  await page.goto(base+"/medicina");
  await heading.waitFor();
  await shot("central");
  await page.getByLabel("Semestre atual").selectOption("12");
  await button("Nova disciplina").click();
  await page.locator('input[name="name"]').fill("Anatomia");
  await button("Salvar").click();
  await button("Nova atividade").click();
  await page.locator('input[name="title"]').fill("Revisão de neuroanatomia");
  await page.locator('input[name="module"]').fill("Sistema nervoso");
  await button("Salvar").click();
  await button("Concluir Revisão de neuroanatomia").click();
  await page.reload();
  await button("Reabrir Revisão de neuroanatomia").waitFor();
  assert.equal(await page.getByLabel("Semestre atual").inputValue(),"12");
  await page.getByLabel("Semestre atual").selectOption("1");
  assert.equal(await button("Reabrir Revisão de neuroanatomia").count(),0);
  await page.getByLabel("Semestre atual").selectOption("12");
  await button("Reabrir Revisão de neuroanatomia").click();
  await button("Nova atividade").click();
  await page.locator('select[name="type"]').selectOption("Prova");
  await page.locator('input[name="title"]').fill("Avaliação prática");
  await page.locator('input[name="time"]').fill("15:00");
  await button("Salvar").click();
  await page.locator(".ac-exam").waitFor();
  await shot("agenda-teste");
  await button("Cópia da agenda").click();
  const [download]=await Promise.all([page.waitForEvent("download"),page.getByText("Baixar grade e agenda em JSON").click()]);
  const file=await download.path();
  assert.equal(JSON.parse(readFileSync(file,"utf8")).entries.length,2);
  await page.locator('input[type="file"]').setInputFiles(file);
  await button("Confirmar substituição").click();
  await page.getByRole("dialog").waitFor({state:"hidden"});
  for(const width of [820,390,320]){
    await page.setViewportSize({width,height:900});
    await shot("agenda-"+width);
  }
  await page.setViewportSize({width:1320,height:900});
  await page.evaluate(()=>document.documentElement.className="dark");
  await shot("escuro");
  await button("Tutoria com a Flora").click();
  await page.locator('select[name="mode"]').selectOption("Método socrático");
  await page.locator('input[name="topic"]').fill("Ossos");
  await button("Preparar pedido").click();
  await page.waitForFunction(()=>[...document.querySelectorAll("textarea,input")].some(e=>e.value.includes("Método socrático")));
  await page.goto(base+"/medicina");
  await page.getByRole("checkbox",{name:/Abrir a central/}).check();
  await page.goto(base+"/");
  await heading.waitFor();
  await page.goto(base+"/painel-migracao");
  await heading.waitFor();
  assert.equal(await page.getByText("Inventário de migração").count(),0);
  failRead=true;
  await page.goto(base+"/medicina");
  await page.getByText("Sincronização pendente",{exact:true}).waitFor();
  const baseline=writes;
  await page.waitForTimeout(1100);
  assert.equal(writes,baseline);
  assert.deepEqual(errors,[]);
  console.log("OK – agenda, 12 semestres, persistência, conclusão, prova, backup, responsividade, tutoria, preferência, autorização e falha de leitura");
} finally { await browser.close(); }
