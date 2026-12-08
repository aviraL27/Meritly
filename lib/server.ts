import postgres from "postgres";
import {createHash,createHmac,timingSafeEqual,randomBytes} from "node:crypto";
export class Fault extends Error {constructor(public status:number,message:string){super(message)}}
let pool:ReturnType<typeof postgres>|undefined;
export function db(){if(!process.env.DATABASE_URL)throw new Fault(503,"Database is not configured");return pool??=postgres(process.env.DATABASE_URL,{max:4,prepare:false,idle_timeout:15,connect_timeout:6})}
export const digest=(s:string)=>createHash("sha256").update(s).digest("hex");
export const token=()=>randomBytes(32).toString("base64url");
export function equal(a:string,b:string){return timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)))}
function sign(s:string){const key=process.env.SESSION_SECRET;if(!key||key.length<32)throw new Fault(503,"Session configuration required");return createHmac("sha256",key).update(s).digest("hex")}
export function session(){const nonce=token()+"."+String(Date.now()+12*3600000);return nonce+"."+sign(nonce)}
export function authenticated(s=""){const [nonce,exp,sig,...extra]=s.split(".");return !extra.length&&!!sig&&Number(exp)>Date.now()&&equal(sign(nonce+"."+exp),sig)}
export async function limited(bucket:string,max:number,seconds:number){
 const [r]=await db()`insert into meritly.limits (bucket,count,until_at) values (${bucket},1,now()+${seconds}*interval '1 second')
 on conflict(bucket) do update set count=case when meritly.limits.until_at<now() then 1 else meritly.limits.count+1 end, until_at=case when meritly.limits.until_at<now() then excluded.until_at else meritly.limits.until_at end returning count`;
 if(r.count>max)throw new Fault(429,"Too many requests. Try again later.");
}
export async function body(req:Request){if(!req.headers.get("content-type")?.startsWith("application/json"))throw new Fault(415,"JSON required");
 if(req.headers.get("origin")!==new URL(process.env.SITE_URL||"http://localhost:3000").origin)throw new Fault(403,"Unrecognized request origin");
 const reader=req.body?.getReader();if(!reader)throw new Fault(400,"Empty request");const chunks:Uint8Array[]=[];let size=0;
 while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>800000){await reader.cancel();throw new Fault(413,"Request too large")}chunks.push(value)}
 try{return JSON.parse(Buffer.concat(chunks).toString())}catch{throw new Fault(400,"Invalid JSON")}
}
