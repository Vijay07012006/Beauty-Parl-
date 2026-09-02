import { Injectable, OnModuleDestroy } from '@nestjs/common';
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
      process.env.REDIS_DISABLED === 'true' || !url;

    if (isRedisDisabled) {
      console.warn(
        '⚠️ [Redis] Redis is disabled or REDIS_URL omitted. Using in-memory fallback store.',
      );
      this.client = null;
    } else {
      try {
        this.client = new Redis(url, {
          connectTimeout: 3000,
          maxRetriesPerRequest: 1,
          retryStrategy: (times) => {
            if (times > 3) {
              return null; // Stop reconnect spamming if Redis server is down
            }
            return Math.min(times * 200, 1000);
          },
          enableReadyCheck: true,
          lazyConnect: true,
        });

        this.client.connect().catch((err) => {
          console.warn(
            '⚠️ [Redis] Connection failed, falling back to memory store:',
            err.message,
          );
        });

        this.client.on('error', (err) => {
          console.warn('⚠️ [Redis] Client error:', err.message);
        });
      } catch (err: any) {
        console.error(
          '⚠️ [Redis] Failed to initialize Redis client:',
          err.message,
        );
        this.client = null;
      }
    }
  }

  isEnabled(): boolean {
    return this.client !== null && this.client.status === 'ready';
  }

  async set(key: string, value: string, ttl?: number): Promise<void> {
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
      } catch (err: any) {
        console.warn(
          '⚠️ [Redis] set operation failed, writing to in-memory store:',
          err.message,
        );
      }
    }
    const expiresAt = ttl ? Date.now() + ttl * 1000 : undefined;
    this.inMemoryMap.set(prefixedKey, { value, expiresAt });
  }

  async get(key: string): Promise<string | null> {
    const prefixedKey = `${this.prefix}${key}`;
    if (
      this.client &&
      (this.client.status === 'ready' || this.client.status === 'connect')
    ) {
      try {
        const val = await this.client.get(prefixedKey);
        if (val !== null) return val;
      } catch (err: any) {
        console.warn(
          '⚠️ [Redis] get operation failed, checking in-memory store:',
          err.message,
        );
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
    const prefixedKey = `${this.prefix}${key}`;
    if (
      this.client &&
      (this.client.status === 'ready' || this.client.status === 'connect')
    ) {
      try {
        await this.client.del(prefixedKey);
      } catch (err: any) {
        console.warn('⚠️ [Redis] del operation failed:', err.message);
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
