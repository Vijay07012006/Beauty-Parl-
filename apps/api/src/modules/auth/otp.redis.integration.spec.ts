import { randomUUID } from 'node:crypto';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import type { EmailService } from '../email/email.service';
// No real mail provider or database encryption setup is loaded by these tests.
jest.mock('../email/email.service',()=>({EmailService:class {}}));
import { OtpService } from './otp.service';

const raw=process.env.BEAUTY_TEST_REDIS_URL;
const suite=raw?describe:describe.skip;
suite('real disposable Redis OTP concurrency',()=>{
 let first:RedisService,second:RedisService,inspect:Redis,serviceA:OtpService,serviceB:OtpService;
 const oldSecret=process.env.JWT_SECRET,oldDisabled=process.env.REDIS_DISABLED,oldNodeEnv=process.env.NODE_ENV;
 const ready=async(service:RedisService)=>{
   for(let i=0;i<200;i++){if(service.isEnabled())return;await new Promise(r=>setTimeout(r,50));}
   throw Error('Isolated Redis did not become ready');
 };
 beforeAll(async()=>{
   const url=new URL(raw!);
   if(url.protocol!=='redis:'||url.hostname!=='127.0.0.1'||!url.port||url.pathname!=='/15'||url.username||url.password||url.search||url.hash){
     throw Error('Refusing non-loopback/non-test Redis');
   }
   process.env.NODE_ENV='test';delete process.env.REDIS_DISABLED;
   process.env.JWT_SECRET='synthetic-only-redis-test-root-credential';
   inspect=new Redis(raw!,{enableOfflineQueue:false,lazyConnect:true,maxRetriesPerRequest:0});
   await inspect.connect();if(await inspect.dbsize()!==0)throw Error('Dedicated test database must start empty');
   const config={get:()=>raw} as unknown as ConfigService;
   first=new RedisService(config);second=new RedisService(config);
   await Promise.all([ready(first),ready(second)]);
   const stub={sendOtpEmail:jest.fn().mockResolvedValue(undefined)} as unknown as EmailService;
   serviceA=new OtpService(stub,first);serviceB=new OtpService(stub,second);
 },20000);
 afterAll(async()=>{
   if(first)await first.onModuleDestroy();if(second)await second.onModuleDestroy();if(inspect)await inspect.quit();
   for(const [key,val] of Object.entries({JWT_SECRET:oldSecret,REDIS_DISABLED:oldDisabled,NODE_ENV:oldNodeEnv})){
     if(val===undefined)delete process.env[key];else process.env[key]=val;
   }
 });
 it('atomically enforces cooldown, lock, single-use and pseudonymous state across independent clients',async()=>{
   const email=randomUUID()+'@example.invalid';
   const issue=await Promise.allSettled(Array.from({length:12},(_,i)=>(i%2?serviceA:serviceB).generateAndStoreOtp(email)));
   const success=issue.filter((result):result is PromiseFulfilledResult<string>=>result.status==='fulfilled');
   expect(success).toHaveLength(1);
   const code=success[0].value;
   const keys=await inspect.keys('beauty:otp:v2:*');
   expect(keys.length).toBe(2);
   expect(keys.every(key=>!key.includes(email))).toBe(true);
   const key=keys.find(key=>key.endsWith(':code'))!;
   const digest=await inspect.get(key);
   expect(typeof digest==='string'&&/^[0-9a-f]{64}$/.test(digest)&&digest!==code).toBe(true);
   expect(await inspect.ttl(key)).toBeGreaterThan(0);
   const other=randomUUID()+'@example.invalid';
   await serviceA.generateAndStoreOtp(other);
   const failed=await Promise.allSettled(Array.from({length:10},(_,i)=>(i%2?serviceA:serviceB).verifyOtp(other,'000000')));
   expect(failed.filter(r=>r.status==='fulfilled'&&r.value===false)).toHaveLength(4);
   expect(failed.filter(r=>r.status==='rejected'&&r.reason instanceof ForbiddenException)).toHaveLength(6);
   await expect(serviceB.generateAndStoreOtp(other)).rejects.toBeInstanceOf(ForbiddenException);
   const checks=await Promise.all(Array.from({length:12},(_,i)=>(i%2?serviceA:serviceB).verifyOtp(email,code)));
   expect(checks.filter(Boolean)).toHaveLength(1);
   expect(await serviceA.verifyOtp(email,code)).toBe(false);
   expect(await inspect.exists(key)).toBe(0);
   // Simulate a failed second write (attempt cap persisted, lock key absent).
   // Even a correct code must not authenticate through that partial-failure gap.
   const partial=randomUUID()+'@example.invalid';
   const before=new Set(await inspect.keys('beauty:otp:v2:*:code'));
   const partialCode=await serviceA.generateAndStoreOtp(partial);
   const partialKey=(await inspect.keys('beauty:otp:v2:*:code')).find(k=>!before.has(k))!;
   await inspect.set(partialKey.replace(/:code$/,':attempts'),'5','EX',900);
   await expect(serviceB.verifyOtp(partial,partialCode)).rejects.toBeInstanceOf(ForbiddenException);
   await expect(serviceB.generateAndStoreOtp(partial)).rejects.toBeInstanceOf(ForbiddenException);

   await first.onModuleDestroy();
   await expect(serviceA.generateAndStoreOtp(randomUUID()+'@example.invalid')).rejects.toBeInstanceOf(ServiceUnavailableException);
 },20000);
});
