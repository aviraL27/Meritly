import {cache} from "react";import {publicEvent,publicIds} from "./public-event";
export const program=cache(async(id:string)=>{if(!process.env.BACKEND_ORIGIN)return publicEvent(id);
 const url=new URL("/api/program",process.env.BACKEND_ORIGIN);url.searchParams.set("id",id);const r=await fetch(url,{cache:"no-store"});if(r.status===404)return null;if(!r.ok)throw Error("Program unavailable");return await r.json() as Awaited<ReturnType<typeof publicEvent>>});
export async function programs(){if(!process.env.BACKEND_ORIGIN)return publicIds();const r=await fetch(new URL("/api/program",process.env.BACKEND_ORIGIN),{cache:"no-store"});if(!r.ok)throw Error("Programs unavailable");return await r.json() as string[]}
