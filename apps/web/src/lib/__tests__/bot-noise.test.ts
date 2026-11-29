/** Run: npx tsx --test src/lib/__tests__/bot-noise.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    headerValue, isBogusServerActionId, isBogusServerActionRequest, isBotNoiseRequestError, isNextAuthBotNoise,
} from '../bot-noise';
import { isNoise } from '../error-alerts/core';

const h = (o: Record<string, string>) => ({ get: (n: string) => o[n.toLowerCase()] ?? null });

// Real ids copied from the live zanmi.app login page bundle (Next 16 format, 42 hex).
const REAL_IDS = ['001a35659de29953487c27139afb2d0c1569381303', '40c90ebf35678e4ac98986fd9fe4cf32fb0d8f2967', '40620532822c2b6b179f43ac0a441103adec261188'];

test('real Server Action ids are never treated as bogus', () => {
    for (const id of REAL_IDS) assert.equal(isBogusServerActionId(id), false, id);
    assert.equal(isBogusServerActionId('a'.repeat(40)), false); // older 40-char builds
    assert.equal(isBogusServerActionId(REAL_IDS[0].toUpperCase()), false);
});

test('scanner action ids are bogus', () => {
    for (const id of ['cachefn', 'x', '1', '', '../../etc/passwd', '$ACTION_ID', 'abc123', 'g'.repeat(42)]) {
        assert.equal(isBogusServerActionId(id), true, id);
    }
});

test('no next-action header: never bogus (normal POSTs, Stripe webhooks, login, signup)', () => {
    assert.equal(isBogusServerActionId(null), false);
    assert.equal(isBogusServerActionId(undefined), false);
    assert.equal(isBogusServerActionRequest('POST', h({ 'content-type': 'application/json' })), false);
    assert.equal(isBogusServerActionRequest('POST', h({ 'stripe-signature': 't=1,v1=abc' })), false);
    assert.equal(isBogusServerActionRequest('POST', h({ 'content-type': 'multipart/form-data; boundary=x' })), false);
});

test('only POST with a bad next-action header is rejected', () => {
    assert.equal(isBogusServerActionRequest('POST', h({ 'next-action': 'cachefn' })), true);
    assert.equal(isBogusServerActionRequest('post', h({ 'next-action': 'cachefn' })), true);
    assert.equal(isBogusServerActionRequest('GET', h({ 'next-action': 'cachefn' })), false);
    assert.equal(isBogusServerActionRequest('POST', h({ 'next-action': REAL_IDS[1] })), false);
});

test('request-error noise matches narrowly', () => {
    assert.equal(isBotNoiseRequestError('Error: Failed to find Server Action "cachefn". This request might be from an older or newer deployment.'), true);
    const inv = 'InvariantError: Invariant: Expected RSC response, got text/plain. This is a bug in Next.js.';
    assert.equal(isBotNoiseRequestError(inv, { hasActionHeader: true }), true);
    assert.equal(isBotNoiseRequestError(inv, { hasActionHeader: false }), false); // could be real without an action call
    assert.equal(isBotNoiseRequestError(inv), false);
    for (const real of ['TypeError: Cannot read properties of undefined', 'Error: Stripe webhook signature failed', 'NeonDbError: connection refused', 'Invariant: something else']) {
        assert.equal(isBotNoiseRequestError(real, { hasActionHeader: true }), false, real);
    }
    // error-alerts already never emails unknown actions; keep that in sync.
    assert.equal(isNoise('Failed to find Server Action "x"'), true);
});

test('NextAuth noise: only InvalidProvider / UnknownAction', () => {
    const e = (type: string) => Object.assign(new Error('x'), { type });
    assert.equal(isNextAuthBotNoise(e('InvalidProvider')), true);
    assert.equal(isNextAuthBotNoise(e('UnknownAction')), true);
    for (const t of ['CredentialsSignin', 'CallbackRouteError', 'OAuthCallbackError', 'JWTSessionError', 'AdapterError', 'MissingSecret', 'Configuration', 'AccessDenied']) {
        assert.equal(isNextAuthBotNoise(e(t)), false, t);
    }
    assert.equal(isNextAuthBotNoise(new Error('plain')), false);
    assert.equal(isNextAuthBotNoise(null), false);
    assert.equal(isNextAuthBotNoise('InvalidProvider'), false);
});

test('headerValue reads node-style header records', () => {
    assert.equal(headerValue({ 'next-action': 'cachefn' }, 'next-action'), 'cachefn');
    assert.equal(headerValue({ 'next-action': ['a', 'b'] }, 'next-action'), 'a');
    assert.equal(headerValue({}, 'next-action'), undefined);
    assert.equal(headerValue(undefined, 'next-action'), undefined);
});
