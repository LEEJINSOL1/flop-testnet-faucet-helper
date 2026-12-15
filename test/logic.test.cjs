'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { GENESIS, CLAIM_PATH, checkIdentity, claimMessage, nextNonce, refillWaitSeconds, retrySeconds, automaticRetrySeconds, classify } = require('../src/logic.cjs');

test('requires the expected faucet, RPC and route before signing', () => {
  const chain = { network: 'testnet', genesisHash: GENESIS, asyncClaims: true };
  const limits = { network: 'testnet', faucet: { status: 'open', agent: { claimPath: CLAIM_PATH } } };
  assert.doesNotThrow(() => checkIdentity(chain, GENESIS, limits));
  assert.throws(() => checkIdentity(chain, '0x' + '00'.repeat(32), limits));
  assert.throws(() => checkIdentity(chain, GENESIS, { ...limits, faucet: { status: 'closed' } }));
});

test('signing bytes and monotonic decimal nonce', () => {
  assert.equal(claimMessage('recipient', '123').toString(), `flop-faucet-agent/v1|${GENESIS}|recipient|123`);
  assert.throws(() => claimMessage('recipient', '-1'));
  assert.ok(BigInt(nextNonce(String(Date.now() + 1000))) > BigInt(Date.now() + 1000));
});

test('classifies accepted, finalized and refused outcomes without blind retry', () => {
  const response = status => ({ status, headers: new Headers() });
  assert.equal(classify(response(202), { status: 'pending', receipt: '0x' + 'ab'.repeat(16) }).type, 'pending');
  assert.equal(classify(response(200), { status: 'finalized', txHash: '0x' + 'cd'.repeat(32) }).type, 'finalized');
  assert.equal(classify(response(503), { reason: 'faucet_busy', queue: 'busy' }).type, 'retry-same');
  assert.equal(classify(response(503), { reason: 'faucet_busy' }).type, 'busy-final');
  assert.equal(classify(response(502), { reason: 'transfer_failed' }).type, 'failed-final');
  assert.equal(classify(response(403), { reason: 'agent_spend_missing' }).type, 'refused-final');
  assert.equal(classify(response(429), { reason: 'agent_daily_cap' }).type, 'refused-final');
  assert.equal(classify(response(429), { reason: 'daily_cap' }).type, 'refused-final');
});

test('honors wait from response headers and body', () => {
  assert.equal(retrySeconds({ headers: new Headers({ 'Retry-After': '30' }) }, { retryAfterSeconds: 45 }), 45);
  assert.equal(automaticRetrySeconds({ headers: new Headers({ 'Retry-After': '25' }) }, { retryAfterSeconds: 25 }), 60);
  assert.equal(automaticRetrySeconds({ headers: new Headers({ 'Retry-After': '90' }) }, {}), 90);
});

test('a finalized old receipt can claim again on the same run after cooldown', () => {
  const now = 1800000000000;
  assert.equal(refillWaitSeconds({ acceptedAt: now - 86400001 }, 86400, now), 0);
  assert.equal(refillWaitSeconds({ acceptedAt: now - 3600000 }, 86400, now), 82800);
  assert.equal(refillWaitSeconds({ nonce: String(now - 86400001) }, 86400, now), 0);
});
