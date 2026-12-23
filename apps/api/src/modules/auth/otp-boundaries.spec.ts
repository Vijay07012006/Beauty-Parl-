import { ServiceUnavailableException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { OtpController } from './otp.controller';

// Prevent unrelated real providers/entities or database encryption configuration
// from loading. This executes the actual auth entry points with test doubles.
jest.mock('./user.entity',()=>({User:class{},UserRole:{USER:'user'},sanitizeUser:(x:unknown)=>x}));
jest.mock('./user-session.entity',()=>({UserSession:class{}}));
jest.mock('../email/email.service',()=>({EmailService:class{}}));
jest.mock('../referrals/referrals.service',()=>({ReferralsService:class{}}));
jest.mock('../audit-logs/audit-logs.service',()=>({AuditLogsService:class{}}));
jest.mock('../marketing/drip-campaign.service',()=>({DripCampaignService:class{}}));
jest.mock('otplib',()=>({generateSecret:jest.fn(),generateURI:jest.fn(),verifySync:jest.fn()}));
jest.mock('qrcode',()=>({}));
jest.mock('bcryptjs',()=>({hash:jest.fn().mockResolvedValue('synthetic-hash')}));

const unavailable=()=>new ServiceUnavailableException('Verification service unavailable.');
const dto={email:'synthetic@example.invalid',password:'Fixture-only-123',name:'Synthetic'};
describe('auth entry points fail before writes or sends when Redis is unavailable',()=>{
 it('registration checks readiness before repository access',async()=>{
  const repo={findOne:jest.fn(),create:jest.fn(),save:jest.fn()};
  const send={sendOtpEmail:jest.fn()},welcome={triggerWelcomeSeries:jest.fn()};
  const otp={assertAvailable:jest.fn(()=>{throw unavailable();}),generateAndStoreOtp:jest.fn()};
  const service=new AuthService(repo as any,{} as any,{} as any,send as any,otp as any,{} as any,{} as any,{} as any,welcome as any);
  await expect(service.register(dto)).rejects.toBeInstanceOf(ServiceUnavailableException);
  expect(repo.findOne).not.toHaveBeenCalled();expect(repo.create).not.toHaveBeenCalled();
  expect(repo.save).not.toHaveBeenCalled();expect(send.sendOtpEmail).not.toHaveBeenCalled();expect(welcome.triggerWelcomeSeries).not.toHaveBeenCalled();
 });
 it('registration does not create a user or send when atomic OTP issue is uncertain',async()=>{
  const repo={findOne:jest.fn().mockResolvedValue(null),create:jest.fn(),save:jest.fn()};
  const send={sendOtpEmail:jest.fn()},welcome={triggerWelcomeSeries:jest.fn()};
  const otp={assertAvailable:jest.fn(),generateAndStoreOtp:jest.fn().mockRejectedValue(unavailable())};
  const service=new AuthService(repo as any,{} as any,{} as any,send as any,otp as any,{} as any,{} as any,{} as any,welcome as any);
  await expect(service.register(dto)).rejects.toBeInstanceOf(ServiceUnavailableException);
  expect(otp.generateAndStoreOtp).toHaveBeenCalledTimes(1);expect(repo.create).not.toHaveBeenCalled();
  expect(repo.save).not.toHaveBeenCalled();expect(send.sendOtpEmail).not.toHaveBeenCalled();expect(welcome.triggerWelcomeSeries).not.toHaveBeenCalled();
 });
 it('resend rejects outage before lookup and does not send to missing or verified accounts',async()=>{
  const otp={assertAvailable:jest.fn(()=>{throw unavailable();}),resendOtp:jest.fn()};
  const repo={findOne:jest.fn(),update:jest.fn()};
  const controller=new OtpController(otp as any,repo as any);
  await expect(controller.resendOtp({email:dto.email})).rejects.toBeInstanceOf(ServiceUnavailableException);
  expect(repo.findOne).not.toHaveBeenCalled();
  otp.assertAvailable.mockImplementation(()=>{});
  repo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({isVerified:true}).mockResolvedValueOnce({isVerified:false,isActive:false});
  for(let i=0;i<3;i++)expect(await controller.resendOtp({email:dto.email})).toMatchObject({success:true});
  expect(otp.resendOtp).not.toHaveBeenCalled();
 });
});
