import {z} from "zod";import {db} from "./server";import type {Config} from "./domain";
export async function publicEvent(id:string){if(!z.uuid().safeParse(id).success)return null;
 const [e]=await db()`select config,winners from meritly.events where id=${id}`;if(!e)return null;
 const c=e.config as Config;return {name:c.name,schedule:c.schedule,registration:c.registration,themes:c.themes,teams:c.teams.map(({name,theme,panel})=>({name,theme,panel})),winners:(e.winners?.winners??[]) as {name:string;theme:string}[]}}
export async function publicIds(){return (await db()`select id from meritly.events order by created_at desc limit 10000`).map(e=>String(e.id))}
