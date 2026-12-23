import { RedisService } from './redis.service';
import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import {randomBytes} from 'node:crypto';

const oldEnv={...process.env};
const mockRedis={status:'ready',connect:jest.fn().mockResolvedValue(undefined),on:jest.fn(),eval:jest.fn(),quit:jest.fn().mockResolvedValue(undefined)};
jest.mock('ioredis',()=>({__esModule:true,default:jest.fn(()=>mockRedis)}));
import Redis from 'ioredis';
describe('strict Redis security operations',()=>{
 beforeEach(()=>{jest.clearAllMocks();process.env.NODE_ENV='production';delete process.env.REDIS_DISABLED;delete process.env.REDIS_URL;mockRedis.status='ready';});
 afterAll(()=>{for(const key of ['NODE_ENV','REDIS_DISABLED','REDIS_URL']){if(oldEnv[key]===undefined)delete process.env[key];else process.env[key]=oldEnv[key];}});
 const build=(url:string|undefined)=>new RedisService({get:()=>url} as unknown as ConfigService);
 it('rejects plaintext/missing production and unsafe query parameters before connecting',async()=>{
  for(const url of [undefined,'redis://127.0.0.1:6379','rediss://example.invalid:6379','rediss://example.invalid:6379?rejectUnauthorized=false']){
   const r=build(url);expect(r.isEnabled()).toBe(false);
   await expect(r.evalSecurity('script',['key'],['value'])).rejects.toBeInstanceOf(ServiceUnavailableException);
  }
  expect(Redis).not.toHaveBeenCalled();
 });
 it('uses strict TLS and never resends uncertain commands or writes security fallback',async()=>{
  const url=new URL('rediss://example.invalid:6379');url.username='default';url.password=randomBytes(32).toString('hex');
  const r=build(url.href);
  expect(Redis).toHaveBeenCalledWith(url.href,expect.objectContaining({
   tls:{rejectUnauthorized:true},enableOfflineQueue:false,autoResendUnfulfilledCommands:false,maxRetriesPerRequest:0
  }));
  mockRedis.eval.mockResolvedValueOnce(1);
  expect(await r.evalSecurity('script',['otp:v2:{test}:code'],['digest'])).toBe(1);
  expect(mockRedis.eval).toHaveBeenCalledWith('script',1,'beauty:otp:v2:{test}:code','digest');
  mockRedis.eval.mockRejectedValueOnce(new Error('SYNTHETIC_PRIVATE_ERROR'));
  const error=await r.evalSecurity('script',['key'],['value']).catch(e=>e);
  expect(error).toBeInstanceOf(ServiceUnavailableException);expect(error.message).not.toContain('SYNTHETIC_PRIVATE_ERROR');
  await expect(r.get('otp:v2:code')).rejects.toBeInstanceOf(ServiceUnavailableException);
  await expect(r.set('otp:v2:code','fixture')).rejects.toBeInstanceOf(ServiceUnavailableException);
  await expect(r.del('otp:v2:code')).rejects.toBeInstanceOf(ServiceUnavailableException);
  mockRedis.status='end';
  await expect(r.evalSecurity('script',['key'],['value'])).rejects.toBeInstanceOf(ServiceUnavailableException);
 });
});
