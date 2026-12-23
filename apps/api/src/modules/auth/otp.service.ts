import {
  Injectable, Optional, BadRequestException, ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RedisService } from '../redis/redis.service';
import { EmailService } from '../email/email.service';
import * as crypto from 'crypto';

// Explicit return values: 1 issued/verified, 0 invalid/expired, -1 locked,
// -2 resend cooldown. Lua executes atomically on the Redis server. All keys
// share one subject hash tag and no key contains an email address.
export const ISSUE_OTP_SCRIPT = `
if redis.call('EXISTS', KEYS[3]) == 1 then return -1 end
local prior = tonumber(redis.call('GET', KEYS[2]) or '0')
if not prior or prior < 0 or prior ~= math.floor(prior) or prior >= 5 then return -1 end
if redis.call('EXISTS', KEYS[4]) == 1 then return -2 end
redis.call('SET', KEYS[1], ARGV[1], 'EX', 300)
redis.call('SET', KEYS[4], '1', 'EX', 60)
return 1
`;

export const VERIFY_OTP_SCRIPT = `
if redis.call('EXISTS', KEYS[3]) == 1 then return -1 end
local prior = tonumber(redis.call('GET', KEYS[2]) or '0')
-- A quota or partial failure may have saved the attempt threshold but not
-- the separate lock. Never accept a correct code through that gap.
if not prior or prior < 0 or prior ~= math.floor(prior) or prior >= 5 then return -1 end
local expected = redis.call('GET', KEYS[1])
if not expected then return 0 end
if expected == ARGV[1] then
  redis.call('DEL', KEYS[1], KEYS[2])
  return 1
end
local attempts = prior + 1
redis.call('SET', KEYS[2], tostring(attempts), 'EX', 900)
if attempts >= 5 then
  redis.call('SET', KEYS[3], '1', 'EX', 900)
  redis.call('DEL', KEYS[1], KEYS[2])
  return -1
end
return 0
`;

@Injectable()
export class OtpService {
  constructor(
    private emailService: EmailService,
    @Optional() private redisService?: RedisService,
  ) {}

  // Fail closed across all environments, including connection loss between
  // preflight and script execution. Development auth requires local Redis.
  assertAvailable(): void {
    if (!this.redisService?.isEnabled() || typeof process.env.JWT_SECRET !== 'string' || process.env.JWT_SECRET.length < 32) {
      throw new ServiceUnavailableException('Verification service unavailable.');
    }
  }

  private subject(email: string): string {
    const value = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!value || value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new BadRequestException('Invalid email.');
    return value;
  }

  // Derive separate purpose keys from the configured high-entropy JWT root
  // secret. Neither a raw email nor a plain low-entropy OTP hash is stored.
  // JWT secret rotation also invalidates outstanding codes by design.
  private hmacKey(purpose: string): Buffer {
    return crypto.createHmac('sha256', process.env.JWT_SECRET!).update('beauty:otp:v2:' + purpose).digest();
  }
  private keys(email: string): string[] {
    const subject = crypto.createHmac('sha256', this.hmacKey('subject')).update(email).digest('hex');
    const base = 'otp:v2:{' + subject + '}';
    return [base + ':code',base + ':attempts',base + ':lock',base + ':cooldown'];
  }
  private digest(email: string, otp: string): string {
    return crypto.createHmac('sha256',this.hmacKey('code')).update(email).update('\0').update(otp).digest('hex');
  }

  async generateAndStoreOtp(email: string): Promise<string> {
    this.assertAvailable();
    const normalized = this.subject(email);
    const otp = String(crypto.randomInt(100000, 1000000));
    const result = await this.redisService!.evalSecurity(ISSUE_OTP_SCRIPT,this.keys(normalized),[this.digest(normalized,otp)]);
    if (result === -1) throw new ForbiddenException('Too many attempts. Please try again later.');
    if (result === -2) throw new BadRequestException('Please wait before requesting another OTP.');
    if (result !== 1) throw new ServiceUnavailableException('Verification service unavailable.');
    return otp;
  }

  async verifyOtp(email: string, otp: string): Promise<boolean> {
    this.assertAvailable();
    const normalized = this.subject(email);
    if (typeof otp !== 'string' || !/^\d{6}$/.test(otp)) return false;
    const result = await this.redisService!.evalSecurity(VERIFY_OTP_SCRIPT,this.keys(normalized),[this.digest(normalized,otp)]);
    if (result === -1) throw new ForbiddenException('Too many attempts. Please try again later.');
    if (result === 0 || result === 1) return result === 1;
    throw new ServiceUnavailableException('Verification service unavailable.');
  }

  async resendOtp(email: string): Promise<string> {
    const normalized = this.subject(email);
    const otp = await this.generateAndStoreOtp(normalized);
    // A failed/uncertain Redis command never gets as far as this send.
    // Email delivery remains best-effort; a resend needs a fresh cooldown.
    setImmediate(() => {
      this.emailService.sendOtpEmail(normalized, otp).catch(() => {});
    });
    return otp;
  }
}
