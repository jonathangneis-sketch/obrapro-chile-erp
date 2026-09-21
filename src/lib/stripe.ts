import Stripe from 'stripe';

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn("⚠️ STRIPE_SECRET_KEY no está configurada.");
}

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_mock', {
  apiVersion: '2025-01-27.acacia' as any,
  appInfo: {
    name: 'ObraPro Chile SaaS',
    version: '1.0.0'
  }
});
