import test from 'node:test';
import assert from 'node:assert/strict';
import configuration from '../apps/api/src/config/configuration.ts';

test('database configuration requires a local password but preserves configured URL path',()=>{
 const keys=['DATABASE_URL','DB_PASSWORD'];
 const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{
   delete process.env.DATABASE_URL;delete process.env.DB_PASSWORD;
   assert.throws(()=>configuration(),/DB_PASSWORD/);
   process.env.DB_PASSWORD='synthetic-local-fixture';
   assert.equal(configuration().database.password,'synthetic-local-fixture');
   process.env.DATABASE_URL='postgresql://localhost:5432/fixture';
   delete process.env.DB_PASSWORD;
   assert.equal(configuration().database.url,process.env.DATABASE_URL);
   assert.equal(configuration().database.password,undefined);
 }finally{for(const key of keys){if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key]}}
});
