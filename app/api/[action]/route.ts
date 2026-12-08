import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {setup,rubric,weighted,standings,criteriaFor,type Config,type Ballot} from "@/lib/domain";
import {db,authenticated,body,digest,equal,Fault,limited,session,token} from "@/lib/server";
export const runtime="nodejs";
const uuid=z.uuid();
const reply=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const cookie={httpOnly:true,sameSite:"strict" as const,secure:process.env.SITE_URL?.startsWith("https://"),path:"/"};
export async function POST(req:NextRequest,ctx:{params:Promise<{action:string}>}){
 try{
 const {action}=await ctx.params;const raw=z.record(z.string(),z.unknown()).parse(await body(req));
 const admin=authenticated(req.cookies.get("meritly_admin")?.value);
 if(action==="login"){await limited("login",40,600);const pw=process.env.ORGANIZER_PASSWORD;
 if(!pw||pw.length<16)throw new Fault(503,"Organizer login needs configuration");
 if(!equal(z.string().max(256).parse(raw.password),pw))throw new Fault(401,"Incorrect organizer password");
 const res=reply({ok:true});res.cookies.set("meritly_admin",session(),{...cookie,maxAge:43200});return res}
 if(action==="logout"){const res=reply({ok:true});res.cookies.delete("meritly_admin");return res}
 if(!["redeem","queue","score"].includes(action)&&!admin)throw new Fault(401,"Organizer sign-in required");
 const sql=db();
 if(action==="events")return reply(await sql`select id,config->>'name' as name from meritly.events order by created_at desc`);
 if(action==="draft"){
 const prompt=z.string().trim().min(5).max(1600).parse(raw.prompt);
 if(!process.env.GROQ_API_KEY)throw new Fault(503,"Use manual setup while AI is unavailable");
 await limited("groq",10,86400);
 const response=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",signal:AbortSignal.timeout(12000),headers:{Authorization:"Bearer "+process.env.GROQ_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({model:"openai/gpt-oss-20b",max_completion_tokens:1200,response_format:{type:"json_object"},messages:[{role:"system",content:'Return JSON with name, themes (list of distinct names) and criteria (list of {name,weight} with positive integer weights totaling 100). Draft a hackathon configuration. No other text.'},{role:"user",content:prompt}]})});
 if(!response.ok)throw new Fault(503,"AI is unavailable. Use manual setup.");
 try{const json=await response.json();return reply(z.object({name:z.string().trim().min(1).max(100),themes:z.array(z.string().trim().min(1).max(100)).min(1).max(32),criteria:rubric}).parse(JSON.parse(json.choices[0].message.content)))}catch{throw new Fault(422,"Draft needs manual setup.")}
 }
 if(action==="create"){
 const config=setup.parse(raw);const id=randomUUID();
 await sql.begin(async tx=>{await tx`insert into meritly.events(id,config) values(${id},${tx.json(config)})`;
 for(const j of config.judges)await tx`insert into meritly.judges(id,event,name,panel) values(${randomUUID()},${id},${j.name},${j.panel})`});return reply({id},201)}
 const id=uuid.parse(raw.id);
 if(action==="invite"||action==="revoke"){
 const secret=token();const judges=await sql`update meritly.judges set token_hash=${action==="invite"?digest(secret):null},expires_at=now()+interval '30 days' where event=${id} and id=${uuid.parse(raw.judge)} returning id`;
 if(!judges.length)throw new Fault(404,"Judge unavailable");return reply(action==="invite"?{secret}:{ok:true})}
 if(action==="redeem"){const s=z.string().length(43).parse(raw.secret);const [j]=await sql`select id from meritly.judges where event=${id} and token_hash=${digest(s)} and expires_at>now()`;
 if(!j)throw new Fault(403,"Invitation unavailable");const res=reply({ok:true});res.cookies.set("meritly_j_"+id,s,{...cookie,maxAge:86400});return res}
 return await sql.begin(async tx=>{
 const [event]=await tx`select config,winners from meritly.events where id=${id} for update`;
 if(!event)throw new Fault(404,"Event unavailable");const c=event.config as Config;
 if(action==="move"||action==="replace"){
 if(event.winners)throw new Fault(409,"Judging has closed");
 if(action==="move"){
 const team=c.teams.find(t=>t.name===raw.team);const panel=z.string().parse(raw.panel);
 if(!team||!c.panels.includes(panel))throw new Fault(400,"Unknown team or panel");
 const [review]=await tx`select 1 from meritly.ballots b join meritly.judges j on b.judge=j.id where j.event=${id} and b.team=${team.name} limit 1`;
 if(review)throw new Fault(409,"This team already has a submitted review");team.panel=panel;
 }else{
 const judgeId=uuid.parse(raw.judge);const [j]=await tx`select name from meritly.judges where event=${id} and id=${judgeId} for update`;
 if(!j)throw new Fault(404,"Judge unavailable");
 const name=z.string().trim().min(1).max(100).parse(raw.name);const seat=c.judges.find(v=>v.name===j.name)!;seat.name=name;
 await tx`update meritly.judges set name=${name}, token_hash=null where id=${judgeId}`;
 }
 const checked=setup.parse(c);await tx`update meritly.events set config=${tx.json(checked)} where id=${id}`;return reply({ok:true});
 }
 if(action==="queue"||action==="score"){
 const s=req.cookies.get("meritly_j_"+id)?.value||"";
 const [j]=await tx`select id,name,panel from meritly.judges where event=${id} and token_hash=${digest(s)} and expires_at>now() for update`;
 if(!j)throw new Fault(403,"Open your current judge invitation");
 const teams=c.teams.filter(t=>t.panel===j.panel).map(t=>({name:t.name,theme:t.theme,project:t.project,criteria:criteriaFor(c,t.theme)}));
 if(action==="queue")return reply({name:c.name,judge:j,teams,closed:!!event.winners,submitted:(await tx`select team from meritly.ballots where judge=${j.id}`).map(b=>b.team)});
 if(event.winners)throw new Fault(409,"Results are final");const team=teams.find(t=>t.name===raw.team);if(!team)throw new Fault(403,"Team outside assigned panel");
 const scores=z.array(z.number().int().min(0).max(10)).length(team.criteria.length).parse(raw.scores);weighted(team.criteria,scores);
 const note=z.string().max(1200).parse(raw.note);
 const saved=await tx`insert into meritly.ballots(judge,team,scores,note,submitted_by) values(${j.id},${team.name},${tx.json(scores)},${note},${j.name}) on conflict(judge,team) do nothing returning judge`;
 if(!saved.length){const [prior]=await tx`select scores,note from meritly.ballots where judge=${j.id} and team=${team.name}`;if(prior.note!==note||JSON.stringify(prior.scores)!==JSON.stringify(scores))throw new Fault(409,'A different review is already submitted. Reload the queue.')}
 return reply({ok:true})}
 const ballots=await tx<Ballot[]>`select b.judge,b.team,b.scores,b.note,b.submitted_by as "submittedBy" from meritly.ballots b join meritly.judges j on j.id=b.judge where j.event=${id}`;
 const rows=standings(c,ballots);
 if(action==="dashboard")return reply({config:c,rows,ballots,judges:await tx`select id,name,panel from meritly.judges where event=${id} order by name`,winners:event.winners});
 if(action==="publish"){
 if(event.winners)throw new Fault(409,"Results already published");if(rows.some(r=>r.reviews!==r.expected))throw new Fault(409,"Complete all assigned reviews first");
 const choices=z.record(z.string(),z.string().max(100)).parse(raw.choices);const note=z.string().max(1200).parse(raw.note);
 const winners=c.themes.map(theme=>{const group=rows.filter(r=>r.theme===theme);const tied=group.filter(r=>r.score===group[0].score);
 const winner=tied.length===1?tied[0]:tied.find(r=>r.name===choices[theme]);if(!winner||(tied.length>1&&!note.trim()))throw new Fault(409,"Select each tied winner and record the panel decision");return {theme,name:winner.name,score:winner.score}});
 await tx`update meritly.events set winners=${tx.json({winners,note})} where id=${id}`;return reply({ok:true})}
 throw new Fault(404,"Unknown action");
 });
 }catch(e){if(e instanceof Fault)return reply({error:e.message},e.status);if(e instanceof z.ZodError)return reply({error:e.issues[0]?.message||"Invalid request"},400);return reply({error:"Service unavailable. Please retry."},503)}
}
