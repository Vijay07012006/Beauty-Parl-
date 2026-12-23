import { Controller, Post, Body, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { OtpService } from './otp.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';

@Controller('auth')
export class OtpController {
  constructor(
    private otpService: OtpService,
    @InjectRepository(User)
    private userRepo: Repository<User>,
  ) {}

  @Post('verify-otp')
  @Throttle({ default: { limit: 3, ttl: 900000 } }) // 3 attempts per 15 minutes
  async verifyOtp(@Body() body: { email: string; otp: string }) {
    const isValid = await this.otpService.verifyOtp(body.email, body.otp);
    if (!isValid) {
      throw new BadRequestException('Invalid or expired OTP');
    }
    const result = await this.userRepo.update({ email: body.email.trim().toLowerCase(), isVerified: false }, { isVerified: true });
    if (result.affected !== 1) throw new BadRequestException('Invalid or expired OTP');
    return { success: true, message: 'Account verified successfully' };
  }

  @Post('resend-otp')
  @Throttle({ default: { limit: 3, ttl: 60000 } }) // Max 3 resends per 60s
  async resendOtp(@Body() body: { email: string }) {
    if (typeof body?.email !== 'string' || !body.email.trim() || body.email.length > 254) {
      throw new BadRequestException('Email is required');
    }
    // Same unavailable response for every address. Do not issue OTPs to
    // unknown or already verified accounts; cooldown and lockout remain
    // generic to avoid revealing account existence.
    this.otpService.assertAvailable();
    const email = body.email.trim().toLowerCase();
    const user = await this.userRepo.findOne({ where: { email } });
    if (user && !user.isVerified && user.isActive !== false) {
      try {
        await this.otpService.resendOtp(email);
      } catch (err) {
        if (err instanceof ServiceUnavailableException) throw err;
      }
    }
    return {
      success: true,
      message: 'If this account exists, a new OTP has been sent',
    };
  }
}
