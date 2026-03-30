import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Load .env file from package root
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const envPath = join(__dirname, '..', '.env');
loadEnv({ path: envPath });

interface Config {
  port: number;
  dataDir: string;
  authSecret: string;
  registrationPasswordHash: string;
  logLevel: string;
}

function validateConfig(): Config {
  const required = [
    'PORT',
    'DATA_DIR',
    'AUTH_SECRET',
    'REGISTRATION_PASSWORD_HASH',
  ];

  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}\n` +
        'Please create a .env file based on .env.example'
    );
  }

  const authSecret = process.env.AUTH_SECRET!;
  if (authSecret.length < 32) {
    throw new Error(
      'AUTH_SECRET must be at least 32 characters long. ' +
        'Generate one with: openssl rand -base64 32'
    );
  }

  return {
    port: parseInt(process.env.PORT!, 10),
    dataDir: process.env.DATA_DIR!,
    authSecret,
    registrationPasswordHash: process.env.REGISTRATION_PASSWORD_HASH!,
    logLevel: process.env.LOG_LEVEL || 'info',
  };
}

export const config = validateConfig();
