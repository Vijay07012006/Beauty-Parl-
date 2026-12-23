import { BadRequestException, ForbiddenException, ServiceUnavailableException } from '@nestjs/common';
import { OtpService, ISSUE_OTP_SCRIPT, VERIFY_OTP_SCRIPT } from './otp.service';
import { RedisService } from '../redis/redis.service';
import type { EmailService } from '../email/email.service';
// No real mail provider or database encryption setup is loaded by these tests.
jest.mock('../email/email.service',()=>({EmailService:class {}}));

const testEmail='synthetic@example.invalid';
const testSecret='synthetic-unit-secret-not-a-real-credential';
describe('strict OTP service',()=>{
 let old: string | undefined;
 let backend: {isEnabled:jest.Mock;evalSecurity:jest.Mock};
 let email: {sendOtpEmail:jest.Mock};
 let otp: OtpService;
 beforeEach(()=>{
  old=process.env.JWT_SECRET;process.env.JWT_SECRET=testSecret;
  backend={isEnabled:jest.fn(()=>true),evalSecurity:jest.fn()};
  email={sendOtpEmail:jest.fn().mockResolvedValue(undefined)};
  otp=new OtpService(email as unknown as EmailService,backend as unknown as RedisService);
 });
 afterEach(()=>{if(old===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=old;});
 it('denies missing Redis and weak key without any local fallback or email',async()=>{
  backend.isEnabled.mockReturnValue(false);
  await expect(otp.generateAndStoreOtp(testEmail)).rejects.toBeInstanceOf(ServiceUnavailableException);
  await expect(otp.verifyOtp(testEmail,'123456')).rejects.toBeInstanceOf(ServiceUnavailableException);
  await expect(otp.resendOtp(testEmail)).rejects.toBeInstanceOf(ServiceUnavailableException);
  process.env.JWT_SECRET='short';backend.isEnabled.mockReturnValue(true);
  await expect(otp.generateAndStoreOtp(testEmail)).rejects.toBeInstanceOf(ServiceUnavailableException);
  expect(backend.evalSecurity).not.toHaveBeenCalled();expect(email.sendOtpEmail).not.toHaveBeenCalled();
 });
 it('issues normalized, pseudonymous subject keys and a domain-separated code digest',async()=>{
  backend.evalSecurity.mockResolvedValue(1);
  const code=await otp.generateAndStoreOtp(' Synthetic@Example.Invalid ');
  expect(code).toMatch(/^\d{6}$/);
  const [script,keys,args]=backend.evalSecurity.mock.calls[0];
  expect(script).toBe(ISSUE_OTP_SCRIPT);expect(keys).toHaveLength(4);expect(new Set(keys.map((key:string)=>key.split('}')[0])).size).toBe(1);
  expect(keys.join('')).not.toContain('example.invalid');
  expect(args[0]).toMatch(/^[0-9a-f]{64}$/);expect(args[0]).not.toBe(code);
  expect(await otp.verifyOtp(testEmail,code)).toBe(true);
  expect(backend.evalSecurity.mock.calls[1]).toEqual([VERIFY_OTP_SCRIPT,keys,args]);
 });
 it('maps lockout, cooldown, invalid input and unavailable responses without fallback',async()=>{
  backend.evalSecurity.mockResolvedValueOnce(-2);
  await expect(otp.generateAndStoreOtp(testEmail)).rejects.toBeInstanceOf(BadRequestException);
  backend.evalSecurity.mockResolvedValueOnce(-1);
  await expect(otp.verifyOtp(testEmail,'123456')).rejects.toBeInstanceOf(ForbiddenException);
  expect(await otp.verifyOtp(testEmail,'bad')).toBe(false);
  backend.evalSecurity.mockResolvedValueOnce(0);
  expect(await otp.verifyOtp(testEmail,'123456')).toBe(false);
  backend.evalSecurity.mockRejectedValueOnce(new ServiceUnavailableException('Verification service unavailable.'));
  await expect(otp.resendOtp(testEmail)).rejects.toBeInstanceOf(ServiceUnavailableException);
  expect(email.sendOtpEmail).not.toHaveBeenCalled();
 });
});
