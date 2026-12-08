import 'dotenv/config';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import prisma from './prisma.js';

const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
const authSecret = process.env.BETTER_AUTH_SECRET;
const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
const hasGoogleCredentials =
  Boolean(googleClientId && googleClientSecret) &&
  !googleClientId.includes('your_google_oauth_client') &&
  !googleClientSecret.includes('your_google_oauth_client');

if (!authSecret || authSecret.length < 32 || authSecret.includes('replace_with_')) {
  throw new Error('Set BETTER_AUTH_SECRET to a private random value of at least 32 characters.');
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),
  secret: authSecret,
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:4000',
  trustedOrigins: [clientUrl, 'http://127.0.0.1:3000'],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  ...(hasGoogleCredentials
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        },
      }
    : {}),
});

export const googleAuthConfigured = hasGoogleCredentials;
