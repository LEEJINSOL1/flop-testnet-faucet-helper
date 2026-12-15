'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const readline = require('node:readline/promises');
const { Keyring } = require('@polkadot/keyring');
const { cryptoWaitReady, decodeAddress } = require('@polkadot/util-crypto');
const { GENESIS, CLAIM_PATH, checkIdentity, claimMessage, nextNonce, refillWaitSeconds, retrySeconds, classify } = require('./logic.cjs');

const FAUCET = 'https://faucet.flop.network';
const RPC = 'https://testnet.flop.network';
const STATE_DIR = path.join(process.env.LOCALAPPDATA || os.homedir(), 'flop-testnet-faucet-helper');

function output(message) { process.stdout.write(message + '\n'); }
function cleanPath(value) { return value.trim().replace(/^['"]|['"]$/g, ''); }
function saveState(file, state) {
  fs.mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
  const temp = file + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(state), { mode: 0o600 });
  fs.renameSync(temp, file);
}

async function getJson(url, options = {}) {
  const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(20000) });
  let body;
  try { body = await response.json(); } catch { throw new Error(`Invalid JSON from ${new URL(url).host} (HTTP ${response.status}).`); }
  return { response, body };
}

async function preflight() {
  const [chain, limits, rpc] = await Promise.all([
    getJson(FAUCET + '/chain'), getJson(FAUCET + '/limits'),
    getJson(RPC, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'chain_getBlockHash', params: [0] }) })
  ]);
  if (![chain, limits, rpc].every(item => item.response.ok)) throw new Error('Faucet or Testnet RPC is unavailable. Try later.');
  checkIdentity(chain.body, rpc.body.result, limits.body);
  return limits.body;
}

async function hiddenPassword() {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) throw new Error('An interactive terminal is required.');
  output('Enter your encrypted wallet JSON password (input hidden):');
  return new Promise((resolve, reject) => {
    let value = '';
    const wasRaw = process.stdin.isRaw;
    function finish(error) {
      process.stdin.off('data', onData);
      process.stdin.setRawMode(Boolean(wasRaw));
      process.stdin.pause();
      process.stdout.write('\n');
      if (error) reject(error); else resolve(value);
    }
    function onData(data) {
      for (const char of String(data)) {
        if (char === '\r' || char === '\n') return finish();
        if (char === '\u0003') return finish(new Error('Cancelled.'));
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else if (char >= ' ') value += char;
      }
    }
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('data', onData);
  });
}

async function walletPath() {
  const args = process.argv.slice(2);
  const index = args.indexOf('--wallet');
  if (index !== -1 && args[index + 1]) return cleanPath(args[index + 1]);
  if (!process.stdin.isTTY) throw new Error('Use --wallet <path> in a terminal.');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try { return cleanPath(await rl.question('Path to your encrypted Polkadot wallet JSON (drag the file here): ')); }
  finally { rl.close(); }
}

async function main() {
  await cryptoWaitReady();
  output('FLOP Testnet faucet helper | one attempt per run');
  output('Your wallet stays on this computer. Never enter a seed phrase.');
  const filename = await walletPath();
  const json = JSON.parse(fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''));
  if (!json.address || json.encoding?.content?.[1] !== 'sr25519' ||
      !json.encoding?.type?.includes('xsalsa20-poly1305'))
    throw new Error('Use an encrypted sr25519 wallet JSON export.');
  decodeAddress(json.address, false, 42);
  const stateFile = path.join(STATE_DIR, crypto.createHash('sha256').update(json.address).digest('hex') + '.json');
  let state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : {};
  const limits = await preflight();
  const agent = limits.faucet.agent;
  output(`Faucet open. Starter: ${agent.grantFlop} test FLOP; refill: ${agent.refillFlop} after eligible inference spend.`);
  output('A grant alone does not count as inference work or a mining reward.');

  if (state.receipt) {
    output('Checking the prior pending claim.');
    const { response, body } = await getJson(FAUCET + CLAIM_PATH + '/status',
      { headers: { Authorization: 'Bearer ' + state.receipt } });
    const result = classify(response, body);
    if (result.type === 'finalized') {
      const wait = refillWaitSeconds(state, agent.cooldownSeconds);
      state = { lastNonce: state.nonce, lastTx: body.txHash };
      saveState(stateFile, state);
      output('Finalized. Transaction: ' + body.txHash);
      if (wait > 0) {
        output(`Next claim is subject to the faucet cooldown. Try again in about ${wait} seconds.`);
        return;
      }
      output('Checking eligibility for one new claim now. The faucet may still require settled inference spend.');
    } else if (result.type === 'included') {
      output('Included but not finalized yet. Run again later. Transaction: ' + body.txHash);
      return;
    } else if (result.type === 'failed-final') {
      saveState(stateFile, { lastNonce: state.nonce });
      output('Transfer failed. No grant was paid. Run again later for a new nonce.');
      return;
    } else {
      output(`Still pending or unavailable (HTTP ${response.status}). Run again after ${retrySeconds(response, body)} seconds.`);
      return;
    }
  }

  const nonce = state.nonce || nextNonce(state.lastNonce);
  if (!state.nonce) saveState(stateFile, { ...state, nonce });
  const ring = new Keyring({ type: 'sr25519', ss58Format: 42 });
  const pair = ring.addFromJson(json);
  let password = await hiddenPassword();
  try { pair.decodePkcs8(password); }
  catch { throw new Error('Wallet password or JSON file is invalid.'); }
  finally { password = ''; }
  if (pair.address !== json.address) throw new Error('Wallet address mismatch. Stopped.');
  const signature = '0x' + Buffer.from(pair.sign(claimMessage(json.address, nonce))).toString('hex');
  output('Sending one signed claim to the official Testnet faucet...');
  const { response, body } = await getJson(FAUCET + CLAIM_PATH, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ address: json.address, nonce, signature, async: true })
  });
  const result = classify(response, body);
  const wait = retrySeconds(response, body);
  if (result.type === 'pending') {
    saveState(stateFile, { ...state, nonce, receipt: body.receipt, acceptedAt: Date.now() });
    output(`Claim accepted and pending. Run again after ${wait} seconds to check status.`);
  } else if (result.type === 'finalized' || result.type === 'included') {
    if (result.type === 'finalized') saveState(stateFile, { lastNonce: nonce, lastTx: body.txHash });
    else saveState(stateFile, { ...state, nonce });
    output(`${body.status}. Transaction: ${body.txHash}`);
    if (result.type === 'included') output('Check finality before spending. Run again with the same wallet.');
  } else if (result.type === 'failed-final' || result.type === 'busy-final') {
    saveState(stateFile, { lastNonce: nonce });
    output(`No grant paid (${body.reason || body.status}). Run again after ${wait} seconds for a new nonce.`);
  } else if (result.type === 'refused-final') {
    saveState(stateFile, { lastNonce: nonce });
    output(`Claim refused (HTTP ${response.status}, ${body.reason || body.error || 'unknown'}). No grant paid.`);
    if (body.reason === 'agent_spend_missing') output('Refills require eligible, settled inference spend of the previous grant.');
    else if (body.reason === 'agent_daily_cap') {
      const next = body.details?.nextEligibleAt;
      output(next ? `This wallet can try again after ${next}.` : 'This wallet is at its rolling 24-hour claim limit.');
    }
    else output('Resolve the refusal before making a new claim.');
  } else {
    output(`No confirmed grant (HTTP ${response.status}, ${body.reason || body.error || 'unknown'}).`);
    output(`Run again after ${wait} seconds with the same wallet to safely retry the same nonce.`);
  }
}

main().catch(error => {
  // A lost response has an unknown outcome; the saved nonce is intentionally reused.
  output('Stopped: ' + error.message);
  process.exitCode = 1;
});
