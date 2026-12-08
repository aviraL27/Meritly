import EmbeddedPostgres from "embedded-postgres";
import postgres from "postgres";import {mkdtemp,readFile} from "node:fs/promises";import {tmpdir} from "node:os";import path from "node:path";import {randomBytes} from "node:crypto";import {spawn} from "node:child_process";
const password=randomBytes(24).toString("hex");const port=54839;
const db=new EmbeddedPostgres({databaseDir:await mkdtemp(path.join(tmpdir(),"meritly-test-")),user:"tester",password,port,persistent:false,initdbFlags:["--encoding=UTF8"],authMethod:"scram-sha-256",postgresFlags:["-h","127.0.0.1"],onLog:()=>{}});
await db.initialise();await db.start();const DATABASE_URL="postgres://tester:"+password+"@127.0.0.1:"+port+"/postgres";
const sql=postgres(DATABASE_URL);await sql.unsafe(await readFile("db/schema.sql","utf8"));await sql.end();
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","3137"],{stdio:"inherit",env:{...process.env,DATABASE_URL,SITE_URL:"http://127.0.0.1:3137",ORGANIZER_PASSWORD:"fixture-organizer-local",SESSION_SECRET:randomBytes(48).toString("hex"),GROQ_API_KEY:"",BACKEND_ORIGIN:""}});
async function stop(){app.kill();await db.stop();process.exit(0)}process.once("SIGTERM",stop);process.once("SIGINT",stop);app.on("exit",async code=>{await db.stop();process.exit(code??1)});
