import EmbeddedPostgres from 'embedded-postgres';
const url = new URL(process.env.DATABASE_URL);
if(url.hostname !== '127.0.0.1') throw Error('Local database must use loopback');
const db = new EmbeddedPostgres({databaseDir:'.meritly/pg',user:url.username,password:url.password,port:Number(url.port),persistent:true,postgresFlags:['-h','127.0.0.1']});
await db.initialise(); await db.start(); console.log('Local PostgreSQL ready');
for(const signal of ['SIGTERM','SIGINT']) process.once(signal,async()=>{await db.stop();process.exit(0)});
