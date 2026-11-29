#!/usr/bin/env node
/**
 * Stripe Auto-Setup Script
 * 
 * Run after adding STRIPE_SECRET_KEY to .env.local:
 *   node scripts/stripe-setup.mjs
 * 
 * This will:
 *   1. Create all products and prices in your Stripe account
 *   2. Write the Price IDs directly back into .env.local
 */

import Stripe from 'stripe';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.join(__dirname, '../apps/web/.env.local');

// ── Load env ──────────────────────────────────────────────────────────────
const envContent = fs.readFileSync(ENV_PATH, 'utf-8');
const envLines = envContent.split('\n');

function getEnv(key) {
    const line = envLines.find(l => l.startsWith(`${key}=`));
    return line ? line.split('=').slice(1).join('=').trim() : null;
}

const SECRET_KEY = getEnv('STRIPE_SECRET_KEY');
if (!SECRET_KEY) {
    console.error('❌ STRIPE_SECRET_KEY not found in .env.local');
    console.error('   Add it first: STRIPE_SECRET_KEY=sk_live_...');
    process.exit(1);
}

const stripe = new Stripe(SECRET_KEY, { apiVersion: '2025-01-27.acacia' });

const PRODUCTS = [
    {
        envKey: 'STRIPE_PRICE_SOULMATE_MONTHLY',
        name: 'Zanmi+ Monthly',
        description: 'Unlimited messages · 10s HD Video · Real-time Voice Calls · Uncensored Intimacy · Haptic Toy Sync',
        amount: 999,      // $9.99
        currency: 'usd',
        interval: 'month',
        mode: 'recurring',
    },
    {
        envKey: 'STRIPE_PRICE_SOULMATE_ANNUAL',
        name: 'Zanmi+ Annual',
        description: 'Unlimited messages · 10s HD Video · Real-time Voice Calls · Uncensored Intimacy · Haptic Toy Sync · Billed Annually ($99/yr, ~$8.25/mo)',
        amount: 9900,     // $99.00
        currency: 'usd',
        interval: 'year',
        mode: 'recurring',
    },
];

// ── Create Products + Prices ───────────────────────────────────────────────
async function setup() {
    console.log('🔗 Connecting to Stripe...\n');

    const priceIds = {};

    for (const product of PRODUCTS) {
        const existingEnvValue = getEnv(product.envKey);
        const isRealPriceId = existingEnvValue && existingEnvValue.startsWith('price_') && existingEnvValue.length > 20;
        if (isRealPriceId) {
            console.log(`⏭  ${product.name} — already configured (${existingEnvValue})`);
            priceIds[product.envKey] = existingEnvValue;
            continue;
        }

        try {
            // Create the product
            const stripeProduct = await stripe.products.create({
                name: product.name,
                description: product.description,
            });

            // Create the price
            const priceParams = {
                product: stripeProduct.id,
                currency: product.currency,
                unit_amount: product.amount,
                ...(product.mode === 'recurring' ? {
                    recurring: { interval: product.interval },
                } : {}),
            };

            const price = await stripe.prices.create(priceParams);
            priceIds[product.envKey] = price.id;

            console.log(`✅ ${product.name}`);
            console.log(`   Product: ${stripeProduct.id}`);
            console.log(`   Price:   ${price.id}  ($${(product.amount / 100).toFixed(2)}${product.mode === 'recurring' ? '/mo' : ' one-time'})\n`);
        } catch (err) {
            console.error(`❌ Failed to create ${product.name}:`, err.message);
        }
    }

    // ── Write Price IDs back to .env.local ────────────────────────────────
    let updatedEnv = envContent;

    for (const [key, value] of Object.entries(priceIds)) {
        const regex = new RegExp(`^${key}=.*$`, 'm');
        if (regex.test(updatedEnv)) {
            updatedEnv = updatedEnv.replace(regex, `${key}=${value}`);
        } else {
            updatedEnv += `\n${key}=${value}`;
        }
    }

    fs.writeFileSync(ENV_PATH, updatedEnv);
    console.log('\n📝 Price IDs written to apps/web/.env.local');

    // ── Print webhook setup instructions ──────────────────────────────────
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📡 NEXT: Set up your Stripe Webhook');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('1. Go to https://dashboard.stripe.com/webhooks');
    console.log('2. Click "Add endpoint"');
    console.log('3. URL: https://yourdomain.com/api/stripe/webhook');
    console.log('4. Select events:');
    console.log('     checkout.session.completed');
    console.log('     invoice.payment_succeeded');
    console.log('     customer.subscription.deleted');
    console.log('     customer.subscription.updated');
    console.log('5. Copy the "Signing secret" (whsec_...)');
    console.log('6. Add to .env.local:');
    console.log('   STRIPE_WEBHOOK_SECRET=whsec_...\n');

    const siteUrl = getEnv('NEXT_PUBLIC_SITE_URL') || 'https://yourdomain.com';
    console.log(`   Webhook URL: ${siteUrl}/api/stripe/webhook`);
    console.log('\n✨ Stripe setup complete!\n');
}

setup().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
