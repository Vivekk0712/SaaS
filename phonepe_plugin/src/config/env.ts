import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PHONEPE_MERCHANT_ID: z.string().min(1, 'PhonePe Merchant ID is required'),
  PHONEPE_SALT_KEY: z.string().min(1, 'PhonePe Salt Key is required'),
  PHONEPE_SALT_INDEX: z.string().default('1'),
  PHONEPE_BASE_URL: z.string().url().default('https://api-preprod.phonepe.com/apis/hermes'),
  PHONEPE_MODE: z.enum(['TEST', 'PRODUCTION']).default('TEST'),
  PORT: z.string().default('5000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  BACKEND_CALLBACK_URL: z.string().url(),
  FRONTEND_REDIRECT_URL: z.string().url(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  
  if (!result.success) {
    console.error('❌ Environment validation failed:');
    console.error(result.error.format());
    throw new Error('Invalid environment configuration');
  }
  
  return result.data;
}

export const env = loadEnv();
