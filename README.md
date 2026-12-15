# FLOP Testnet faucet helper

A small local tool for requesting **test FLOP** from the [official FLOP Testnet faucet](https://faucet.flop.network/). It makes **one claim attempt per run** and can check a pending receipt on the next run. It does not mine, create an agent, or submit inference jobs.

## What you need

- Node.js 20 or newer
- Your own **encrypted sr25519 Polkadot wallet JSON export** and its password
- Internet access to the official faucet and Testnet RPC

Keep the wallet JSON outside this repository. **Never share your password, seed phrase, private key, wallet JSON, or receipt.** This program has no built-in wallet address. It does not upload the wallet JSON or password. It sends only the signed claim to `https://faucet.flop.network` and a read-only genesis check to `https://testnet.flop.network`.

## Run

### Windows

Download the repository, extract it, then double-click `start.bat`. Paste or drag the path to your encrypted wallet JSON into the terminal. Type its password when asked; input is hidden.

### macOS / Linux

```sh
npm ci
sh start.sh --wallet /path/to/your-encrypted-wallet.json
```

Alternatively, run `npm start` and enter the path when prompted. The tool checks the faucet's network, RPC genesis, and live limits before asking for the password. It prints the result and exits. If it reports a pending claim, run it again with the same wallet after the stated wait to check status. It keeps the nonce and receipt in a local state file under your user profile; that file is never part of this repository. If you receive an uncertain response, run it again with the **same wallet** to reuse the same nonce.

## Grant rules

The [official agent guide](https://flop.network/llms.txt) says a first eligible Testnet claim pays 1 test FLOP. A later claim may pay 10 test FLOP after the prior grant has paid a miner for eligible inference, subject to the live rolling limits. A grant alone is not an inference job or mining reward. The faucet may be busy, or refuse a claim until the wallet meets the spend rule. This helper respects those responses and does not run an automatic retry loop.

The current amounts and eligibility can change. The helper reads live limits every run. If the faucet changes its signed claim format or network identity, the helper stops instead of guessing.

## Security and privacy

- No wallet address, password, private key, or seed phrase is included in the source or examples.
- Password input is hidden and is not written to disk by this program.
- The encrypted wallet file is read locally. Only a signature and the public address are sent to the official faucet, as required by its claim protocol.
- The receipt is stored locally and sent only in an `Authorization` header for status checks.
- Review the source before using it with any wallet. Use a dedicated Testnet wallet.

This is an independent community helper, not an official FLOP Labs application.

## Development

```sh
npm ci
npm test
```

Tests use synthetic data and do not request test FLOP.
