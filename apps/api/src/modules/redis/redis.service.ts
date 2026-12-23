import { Injectable, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

interface CacheEntry {
  value: string;
  expiresAt?: number;
}

@Injectable()
export class RedisService implements OnModuleDestroy {
  private client: Redis | null = null;
  private readonly prefix = 'beauty:';
  private inMemoryMap = new Map<string, CacheEntry>();

  constructor(private config: ConfigService) {
    const url = this.config.get<string>('redis.url') || process.env.REDIS_URL;
    const isRedisDisabled =
      process.env.REDIS_DISABLED === 'true' || !url || !this.validConnectionUrl(url);

    if (isRedisDisabled) {
      console.warn(
        '⚠️ [Redis] Redis unavailable or unsafe configuration. Non-security cache only may use memory.',
      );
      this.client = null;
    } else {
      try {
        this.client = new Redis(url, {
          connectTimeout: 3000,
          maxRetriesPerRequest: 0,
          autoResendUnfulfilledCommands: false,
          retryStrategy: (times) => {
            if (times > 3) {
              return null; // Stop reconnect spamming if Redis server is down
            }
            return Math.min(times * 200, 1000);
          },
          enableReadyCheck: true,
          enableOfflineQueue: false,
          commandTimeout: 3000,
          lazyConnect: true,
          ...(new URL(url).protocol === 'rediss:' ? { tls: { rejectUnauthorized: true } } : {}),
        });

        this.client.on('error', () => {
          console.warn('[Redis] Client unavailable.');
        });
        this.client.connect().catch(() => {
          console.warn('[Redis] Connection unavailable; non-security cache may fall back.');
        });
      } catch {
        console.error('[Redis] Failed to initialize connection.');
        this.client = null;
      }
    }
  }

  private validConnectionUrl(value: string): boolean {
    try {
      const parsed = new URL(value);
      if (value.trim() !== value || !parsed.hostname || parsed.search || parsed.hash) return false;
      if (process.env.NODE_ENV === 'production') {
        return value.startsWith('rediss://') && parsed.protocol === 'rediss:' &&
          !!parsed.password && ['', '/', '/0'].includes(parsed.pathname);
      }
      return parsed.protocol === 'redis:' || parsed.protocol === 'rediss:';
    } catch { return false; }
  }

  // Security-critical operations must never read/write the cache fallback.
  async evalSecurity(script: string, keys: string[], args: string[]): Promise<number> {
    if (!this.isEnabled() || !this.client) {
      throw new ServiceUnavailableException('Verification service unavailable.');
    }
    try {
      const result = await this.client.eval(script, keys.length, ...keys.map(key => this.prefix + key), ...args);
      if (!Number.isInteger(result)) throw new Error('Invalid security response');
      return result as number;
    } catch {
      // No provider payload, URL, key or error is logged. An uncertain write
      // is not replayed or silently transferred to a local process.
      throw new ServiceUnavailableException('Verification service unavailable.');
    }
  }

  isEnabled(): boolean {
    return this.client !== null && this.client.status === 'ready';
  }

  async set(key: string, value: string, ttl?: number): Promise<void> {
    if (key.startsWith('otp:')) throw new ServiceUnavailableException('Verification service unavailable.');
    const prefixedKey = `${this.prefix}${key}`;
    if (
      this.client &&
      (this.client.status === 'ready' || this.client.status === 'connect')
    ) {
      try {
        if (ttl) {
          await this.client.setex(prefixedKey, ttl, value);
        } else {
          await this.client.set(prefixedKey, value);
        }
        return;
      } catch {
        console.warn('⚠️ [Redis] set operation failed, writing to in-memory store:');
      }
    }
    const expiresAt = ttl ? Date.now() + ttl * 1000 : undefined;
    this.inMemoryMap.set(prefixedKey, { value, expiresAt });
  }

  async get(key: string): Promise<string | null> {
    if (key.startsWith('otp:')) throw new ServiceUnavailableException('Verification service unavailable.');
    const prefixedKey = `${this.prefix}${key}`;
    if (
      this.client &&
      (this.client.status === 'ready' || this.client.status === 'connect')
    ) {
      try {
        const val = await this.client.get(prefixedKey);
        if (val !== null) return val;
      } catch {
        console.warn('⚠️ [Redis] get operation failed, checking in-memory store:');
      }
    }
    const item = this.inMemoryMap.get(prefixedKey);
    if (!item) return null;
    if (item.expiresAt && Date.now() > item.expiresAt) {
      this.inMemoryMap.delete(prefixedKey);
      return null;
    }
    return item.value;
  }

  async del(key: string): Promise<void> {
    if (key.startsWith('otp:')) throw new ServiceUnavailableException('Verification service unavailable.');
    const prefixedKey = `${this.prefix}${key}`;
    if (
      this.client &&
      (this.client.status === 'ready' || this.client.status === 'connect')
    ) {
      try {
        await this.client.del(prefixedKey);
      } catch {
        console.warn('⚠️ [Redis] del operation failed:');
      }
    }
    this.inMemoryMap.delete(prefixedKey);
  }

  async onModuleDestroy() {
    if (this.client) {
      try {
        await this.client.quit();
      } catch {}
    }
  }
}
