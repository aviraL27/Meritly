export type Sheet={sheet:string;data:unknown[][]};
export function mapRows(sheet:Sheet,columns:{team:number;theme:number;members:number;panel:number;project?:number},fallback:string){
 const rows=sheet.data.slice(1).filter(r=>r.some(v=>v!==null&&v!==undefined&&String(v).trim()));
 if(rows.length>1500)throw Error("Import up to 1,500 participant rows at once");
 const teams=new Map<string,{name:string;theme:string;panel:string;members:string;project:string}>();
 for(const r of rows){const val=(i:number)=>String(r[i]??"").trim();const name=val(columns.team);
 if(!name)throw Error("A row is missing its team name. Select the team column or correct the file.");
 const theme=columns.theme<0?sheet.sheet:val(columns.theme);const panel=val(columns.panel)||fallback;
 const key=name.toLowerCase();const existing=teams.get(key);
 if(existing){if(existing.theme!==theme||existing.panel!==panel)throw Error("Conflicting theme or panel for "+name);
 existing.members=[...new Set([...existing.members.split(", "),val(columns.members)].filter(Boolean))].join(", ")}
 else teams.set(key,{name,theme,panel,members:val(columns.members),project:val(columns.project??-1)});
 }return [...teams.values()];
}
