import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';

// SQLite para desarrollo; libSQL remoto para publicar sin disco persistente.
export async function openDatabase(path){
  const remote=process.env.TURSO_DATABASE_URL;
  if(remote){
    if(!process.env.TURSO_AUTH_TOKEN)throw Error('Falta TURSO_AUTH_TOKEN.');
    const {createClient}=await import('@libsql/client');
    const client=createClient({url:remote,authToken:process.env.TURSO_AUTH_TOKEN});
    let tx=null;
    return {
      async exec(sql){await client.executeMultiple(sql);},
      async query(sql,args){const r=await (tx||client).execute({sql,args});return {rows:r.rows,changes:r.rowsAffected};},
      async transact(fn){tx=await client.transaction('write');try{const result=await fn();await tx.commit();return result;}catch(e){await tx.rollback();throw e;}finally{tx.close();tx=null;}}
    };
  }
  if(process.env.NODE_ENV==='production')throw Error('Configura TURSO_DATABASE_URL para conservar los datos en producción.');
  mkdirSync(dirname(resolve(path)),{recursive:true});
  const db=new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
  return {
    async exec(sql){db.exec(sql);},
    async query(sql,args){const stmt=db.prepare(sql);if(/^\s*(SELECT|PRAGMA)\b/i.test(sql))return {rows:stmt.all(...args)};return {changes:stmt.run(...args).changes};},
    async transact(fn){db.exec('BEGIN IMMEDIATE');try{const result=await fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
  };
}
