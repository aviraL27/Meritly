export async function api<T>(action:string,data:unknown={}):Promise<T>{
 const r=await fetch("/api/"+action,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data),cache:"no-store"});
 const result=await r.json();if(!r.ok)throw new Error(result.error||"Request failed");return result;
}
export const message=(e:unknown)=>e instanceof Error?e.message:"Please retry";
