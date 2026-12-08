import {test,expect} from "@playwright/test";import {zipSync,strToU8} from "fflate";
const origin="http://127.0.0.1:3137";const login={password:"fixture-organizer-local"};
test("organizer imports a workbook, judge restores and submits, organizer publishes",async({page,browser})=>{
 await page.goto("/");await expect(page.getByRole("heading",{level:1})).toContainText("first pitch");await page.getByRole("link",{name:"Open organizer studio"}).click();
 await page.getByLabel("Organizer password").fill(login.password);await page.getByRole("button",{name:"Sign in"}).click();await page.getByRole("button",{name:"Create event",exact:true}).click();await page.getByLabel("Event name").fill("January Pitch Final");
 const entries:Record<string,string>={
 "[Content_Types].xml":'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
 "xl/workbook.xml":'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Climate" sheetId="1" r:id="rId1"/></sheets></workbook>',
 "xl/_rels/workbook.xml.rels":'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
 "xl/worksheets/sheet1.xml":'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Team</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Canopy</t></is></c></row></sheetData></worksheet>'};
 await page.locator('input[type="file"]').setInputFiles({name:"roster.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:Buffer.from(zipSync(Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,strToU8(v)]))))});
 await page.getByRole("button",{name:"Preview roster"}).click();await expect(page.getByLabel("name 1",{exact:true})).toHaveValue("Canopy");
 await page.getByLabel("Judge name").fill("Ria");await page.getByRole("button",{name:"Create event and open judging"}).click();await page.getByRole("button",{name:"Create link"}).click();const link=await page.getByLabel("Private judge link").inputValue();
 const ctx=await browser.newContext({viewport:{width:390,height:844}});const j=await ctx.newPage();await j.goto(link);await expect(j.getByRole("heading",{name:"Canopy"})).toBeVisible();
 for(const s of await j.getByRole("slider").all()){await s.focus();await s.press("End")}
 await j.getByLabel("Panel notes").fill("Strong field test");await j.reload();await expect(j.getByLabel("Panel notes")).toHaveValue("Strong field test");
 await ctx.setOffline(true);await j.getByRole("button",{name:"Submit scorecard"}).click();await expect(j.locator("main").getByRole("alert")).toBeVisible();await ctx.setOffline(false);
 await j.getByRole("button",{name:"Submit scorecard"}).click();await expect(j.getByText("All assigned pitches reviewed.")).toBeVisible();await ctx.close();
 await page.getByRole("button",{name:"Approve and publish winners"}).click();await expect(page.getByRole("heading",{name:"Published winners"})).toBeVisible();await page.getByRole("link",{name:"View public program"}).click();await expect(page.getByText("Winner · Canopy")).toBeVisible();
});
test("public metadata, responsive width and private access boundaries",async({page,request})=>{
 for(const width of [390,1280]){await page.setViewportSize({width,height:850});await page.goto("/");expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)}
 expect((await request.get("/robots.txt")).status()).toBe(200);expect(await (await request.get("/sitemap.xml")).text()).toContain("<urlset");await page.goto("/studio");await expect(page.locator('meta[name=robots]')).toHaveAttribute("content",/noindex/);
 expect((await request.post("/api/events",{headers:{Origin:origin},data:{}})).status()).toBe(401);
 expect((await request.post("/api/login",{headers:{Origin:"https://invalid.example"},data:login})).status()).toBe(403);
 expect((await request.post("/api/login",{headers:{Origin:origin},data:login})).status()).toBe(200);
 expect((await request.post("/api/draft",{headers:{Origin:origin},data:{prompt:"Draft a theme"}})).status()).toBe(503);
});
test("panel isolation, revocation, duplicate submissions, missing reviews and ties",async({request,playwright})=>{
 const post=(op:string,data:unknown)=>request.post("/api/"+op,{headers:{Origin:origin},data});await post("login",login);
 const config={name:"Two panels",schedule:"",panels:["A","B"],themes:["Open"],criteria:[{name:"Merit",weight:100}],teams:["A","B"].map(panel=>({panel,name:"Team "+panel,theme:"Open",members:"private participant"})),judges:["A","B"].map(panel=>({panel,name:"Judge "+panel}))};
 const {id}=await(await post("create",config)).json();const {judges}=await(await post("dashboard",{id})).json();
 const guest=await playwright.request.newContext({baseURL:origin,extraHTTPHeaders:{Origin:origin}});const act=(op:string,data:object={})=>guest.post("/api/"+op,{data:{id,...data}});
 for(const j of judges){const {secret}=await(await post("invite",{id,judge:j.id})).json();expect((await act("redeem",{secret})).status()).toBe(200);
 const q=await(await act("queue")).json();expect(q.teams.map((t:{name:string})=>t.name)).toEqual(["Team "+j.panel]);
 expect((await act("score",{team:"Team "+(j.panel==="A"?"B":"A"),scores:[9],note:""})).status()).toBe(403);
 const ballot={team:"Team "+j.panel,scores:[8],note:"Private review"};expect((await act("score",ballot)).status()).toBe(200);expect((await act("score",ballot)).status()).toBe(200);
 expect((await post("publish",{id,choices:{},note:""})).status()).toBe(409);
 expect((await post("move",{id,team:ballot.team,panel:j.panel==="A"?"B":"A"})).status()).toBe(409);
 if(j.panel==="A"){expect((await post("replace",{id,judge:j.id,name:"Relief judge"})).status()).toBe(200);
 const d=await(await post("dashboard",{id})).json();expect(d.ballots[0].submittedBy).toBe("Judge A")}
 else expect((await post("revoke",{id,judge:j.id})).status()).toBe(200);
 expect((await act("queue")).status()).toBe(403)}
 expect((await post("publish",{id,choices:{Open:"Team A"},note:"Panel deliberation"})).status()).toBe(200);
 const html=await(await request.get("/event/"+id)).text();expect(html).not.toContain("Private review");expect(html).not.toContain("private participant");await guest.dispose();
});
