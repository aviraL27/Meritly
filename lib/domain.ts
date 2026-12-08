import { z } from "zod";
const label = z.string().trim().min(1).max(100);
const distinct = (s:string[]) => new Set(s.map(x=>x.toLowerCase())).size === s.length;
export const rubric = z.array(z.object({name:label,weight:z.number().int().positive().max(100)})).min(1).max(12)
.refine(rows=>distinct(rows.map(r=>r.name)) && rows.reduce((sum,r)=>sum+r.weight,0)===100,"Use distinct criteria with weights totaling 100%");
export const setup = z.object({
 registration:z.union([z.literal(''),z.url({protocol:/^https$/})]).default(''), name:label, schedule:z.string().max(250), themes:z.array(label).min(1).max(32),
 panels:z.array(label).min(1).max(16), criteria:rubric, overrides:z.record(z.string(),rubric).default({}),
 teams:z.array(z.object({name:label,theme:label,panel:label,project:z.union([z.literal(""),z.url({protocol:/^https$/})]).default(""),members:z.string().max(1000).default("")})).min(1).max(500),
 judges:z.array(z.object({name:label,panel:label})).min(1).max(100)
}).superRefine((c,ctx)=>{
 function check(ok:boolean,msg:string){if(!ok)ctx.addIssue({code:"custom",message:msg})}
 check(distinct(c.themes)&&distinct(c.panels)&&distinct(c.teams.map(t=>t.name))&&distinct(c.judges.map(j=>j.name)),"Theme, panel, team and judge names must be unique within their groups");
 check(c.teams.every(t=>c.themes.includes(t.theme)&&c.panels.includes(t.panel)),"Assign each team to a listed theme and panel");
 check(c.themes.every(s=>c.teams.some(t=>t.theme===s)),"Every theme needs a team");
 check(c.judges.every(j=>c.panels.includes(j.panel))&&c.panels.every(p=>c.judges.some(j=>j.panel===p)),"Assign at least one judge to every panel");
 check(Object.keys(c.overrides).every(k=>c.themes.includes(k)),"Unknown rubric theme");
});
export type Config=z.infer<typeof setup>;
export type Ballot={submittedBy?:string;judge:string;team:string;scores:number[];note:string};
export const defaultCriteria=[{name:"Technical execution",weight:40},{name:"Innovation",weight:30},{name:"Impact",weight:20},{name:"Presentation",weight:10}];
export function criteriaFor(c:Config,theme:string){return Object.hasOwn(c.overrides,theme)?c.overrides[theme]:c.criteria}
export function weighted(weights:{weight:number}[],scores:number[]){
 if(scores.length!==weights.length||scores.some(s=>!Number.isInteger(s)||s<0||s>10)) throw Error("Score every criterion from 0 to 10");
 return scores.reduce((sum,s,i)=>sum+s*weights[i].weight,0)/10;
}
export function standings(c:Config,ballots:Ballot[]){
 return c.teams.map(t=>{const b=ballots.filter(v=>v.team===t.name);const expected=c.judges.filter(j=>j.panel===t.panel).length;
 return {name:t.name,theme:t.theme,panel:t.panel,reviews:b.length,expected,score:b.length?b.reduce((a,v)=>a+Math.round(weighted(criteriaFor(c,t.theme),v.scores)*10),0)/(10*b.length):null};
 }).sort((a,b)=>(b.score??-1)-(a.score??-1));
}
export function csvCell(value:string){const safe=/^[\s]*[=+@-]|^[\t\r\n]/.test(value)?"'"+value:value;return '"'+safe.replaceAll('"','""')+'"'}
