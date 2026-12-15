'use strict';

const GENESIS = '0x918abd58fb16306b30ef3886514cfaebffecb4de43e82b6f8ec4795c43cfd800';
const CLAIM_PATH = '/v1/testnet/agent-claims';

function checkIdentity(chain, rpcHash, limits) {
  if (chain?.network !== 'testnet' || chain.genesisHash !== GENESIS || rpcHash !== GENESIS)
    throw new Error('Faucet and RPC do not match the expected FLOP Testnet. Stopped.');
  if (chain.asyncClaims !== true)
    throw new Error('The faucet no longer advertises async claims. Update this helper.');
  if (limits?.network !== 'testnet' || limits?.faucet?.status !== 'open' ||
      limits?.faucet?.agent?.claimPath !== CLAIM_PATH)
    throw new Error('The faucet is not open for the expected agent claim route.');
}

function claimMessage(address, nonce) {
  if (!/^[0-9]{1,19}$/.test(nonce)) throw new Error('Invalid claim nonce.');
  return Buffer.from(`flop-faucet-agent/v1|${GENESIS}|${address}|${nonce}`, 'utf8');
}

function nextNonce(previous) {
  const now = BigInt(Date.now());
  const last = previous ? BigInt(previous) : 0n;
  return String(now > last ? now : last + 1n);
}

function refillWaitSeconds(state, cooldownSeconds, now = Date.now()) {
  // Older versions stored the creation time as the decimal nonce.
  const acceptedAt = Number(state.acceptedAt || state.nonce);
  if (!Number.isSafeInteger(acceptedAt) || acceptedAt < 1600000000000 || acceptedAt > now)
    return 0; // Let the faucet decide when local timing is unknown.
  return Math.max(0, Math.ceil((acceptedAt + Math.max(0, cooldownSeconds) * 1000 - now) / 1000));
}

function retrySeconds(response, body) {
  const raw = response.headers.get('Retry-After');
  const numeric = Number(raw);
  const date = raw && !Number.isFinite(numeric) ? Math.ceil((Date.parse(raw) - Date.now()) / 1000) : 0;
  return Math.max(0, Number(body?.retryAfterSeconds) || 0, Number.isFinite(numeric) ? numeric : 0, date || 0);
}

function automaticRetrySeconds(response, body) {
  return Math.max(60, retrySeconds(response, body));
}

function classify(response, body) {
  if (response.status === 202 && body?.status === 'pending' && /^[A-Za-z0-9._~-]{16,512}$/.test(body.receipt || ''))
    return { type: 'pending' };
  if (response.status === 200 && body?.success !== false &&
      ['included', 'finalized'].includes(body?.status) && /^0x[0-9a-f]{64}$/i.test(body.txHash || ''))
    return { type: body.status };
  if (body?.reason === 'transfer_failed' || response.status === 502 && body?.status === 'transfer_failed')
    return { type: 'failed-final' };
  if (['agent_spend_missing', 'agent_daily_cap', 'daily_cap'].includes(body?.reason))
    return { type: 'refused-final' };
  if (body?.reason === 'faucet_busy' && body?.queue !== 'busy')
    return { type: 'busy-final' };
  if (body?.reason === 'faucet_busy' || response.status === 429)
    return { type: 'retry-same' };
  if (response.status >= 400 && response.status < 500 && response.status !== 408)
    return { type: 'refused-final' };
  return { type: 'stop' };
}

module.exports = { GENESIS, CLAIM_PATH, checkIdentity, claimMessage, nextNonce, refillWaitSeconds, retrySeconds, automaticRetrySeconds, classify };
