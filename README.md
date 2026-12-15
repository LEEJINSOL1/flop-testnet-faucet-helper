# FLOP Testnet faucet helper

[English](#english) · [한국어](#한국어)

## English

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

**Already received FLOP?** Run the tool again with the **same wallet after the faucet cooldown** (currently 24 hours from the prior accepted claim). A finalized prior receipt is checked first; if its cooldown has passed, this version makes one new claim attempt in the same run. If the previous claim was already finalized on an earlier run, it makes one new attempt directly. A later grant is **not guaranteed** merely because a day has passed: the prior grant must also have paid an independent miner for eligible, settled inference. The faucet decides eligibility and may return `agent_spend_missing` or `agent_daily_cap`. Download this repository again or `git pull` if you have an older copy of the program.

## Grant rules

The [official agent guide](https://flop.network/llms.txt) says a first eligible Testnet claim pays 1 test FLOP. A later claim may pay 10 test FLOP after the prior grant has paid a miner for eligible inference, subject to the live rolling limits and cooldown. A grant alone is not an inference job or mining reward. The faucet may be busy, or refuse a claim until the wallet meets the spend rule. This helper respects those responses and does not run an automatic retry loop.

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

## 한국어

이 도구는 [공식 FLOP 테스트넷 Faucet](https://faucet.flop.network/)에 **테스트 FLOP**을 요청하는 로컬 프로그램입니다. 실행할 때마다 청구를 한 번만 시도합니다. 접수 후 처리가 끝나지 않았다면 다음 실행에서 상태를 확인할 수 있습니다. 채굴, 에이전트 생성, 추론 요청 기능은 없습니다.

### 준비물

- Node.js 20 이상: [공식 다운로드 페이지](https://nodejs.org/)
- **본인 소유의 암호화된 sr25519 Polkadot 지갑 JSON 내보내기 파일**과 그 파일의 비밀번호
- 인터넷 연결

지갑 주소만으로는 청구할 수 없습니다. 해당 지갑의 서명이 필요합니다. 지갑 JSON 파일을 이 저장소 폴더 안에 넣거나 GitHub에 올리지 마세요. 니모닉·개인키·비밀번호도 누구에게도 보내지 마세요.

### Windows에서 실행

1. GitHub 저장소 상단의 **Code → Download ZIP**을 눌러 내려받고 압축을 풉니다.
2. 압축을 푼 폴더에서 `start.bat`을 더블클릭합니다. 첫 실행에서는 필요한 패키지가 설치됩니다.
3. 터미널에 **본인의 암호화된 지갑 JSON 파일 경로**를 입력합니다. 파일을 터미널 창으로 끌어다 놓아 경로를 입력해도 됩니다.
4. 지갑 JSON 비밀번호를 입력하고 Enter를 누릅니다. 비밀번호는 화면에 표시되지 않습니다.
5. 결과를 읽고 창을 닫습니다. `pending` 또는 접수 대기 안내가 나오면 표시된 대기 시간 후 **같은 지갑 파일로 다시 실행**해 상태를 확인합니다.

### macOS / Linux에서 실행

저장소를 내려받아 압축을 푼 뒤 터미널에서 해당 폴더로 이동하여 실행합니다.

```sh
npm ci
sh start.sh --wallet /path/to/your-encrypted-wallet.json
```

`npm start`로 실행한 뒤 지갑 파일 경로를 입력할 수도 있습니다.

### 결과와 재시도

**이미 테스트 FLOP을 받은 지갑도 다음 날 다시 실행할 수 있습니다.** 같은 지갑 파일로, 이전 접수 후 Faucet의 대기 시간(현재 24시간)이 지난 뒤 실행하세요. 이전 접수가 `pending`으로 저장돼 있으면 먼저 확정 상태를 조회하고, 대기 시간이 지났다면 **같은 실행에서 새 청구를 한 번 시도**합니다. 이미 확정된 이력이면 바로 새 청구를 한 번 시도합니다. 예전에 내려받은 프로그램은 GitHub에서 새 ZIP을 받거나 `git pull`로 업데이트하세요.

**24시간 경과만으로 10 FLOP 재지급이 보장되지는 않습니다.** 이전 지급분을 독립된 마이너의 적격 추론에 사용하고 결제가 확정되어야 합니다. `agent_spend_missing`은 이 사용 조건이 부족하다는 뜻이고, `agent_daily_cap`은 지갑별 24시간 한도에 걸렸다는 뜻입니다. 둘 다 프로그램을 계속 반복 실행해서 해결되는 조건은 아닙니다.

- **Finalized**: 지급 트랜잭션이 최종 확정됐습니다. 출력된 트랜잭션 해시로 확인할 수 있습니다.
- **Included**: 블록에 포함됐지만 최종 확정 전입니다. 나중에 같은 지갑으로 다시 실행해 확인하세요.
- **Pending**: 청구가 접수돼 처리 중입니다. 안내된 시간 후 같은 지갑으로 다시 실행하세요.
- **Refused / No grant paid**: Faucet이 청구를 거절했습니다. 출력된 사유를 먼저 확인하세요. 이전 지급분의 적격 추론 사용이 없으면 재지급이 거절될 수 있습니다.
- **응답 시간 초과 등 결과 불명**: 새 지갑이나 새 요청을 만들지 말고 **같은 지갑으로 다시 실행**하세요. 프로그램이 저장된 nonce를 재사용합니다.

첫 적격 청구와 재지급의 금액·제한은 달라질 수 있습니다. 프로그램은 실행할 때마다 Faucet의 현재 한도를 읽습니다. 자세한 규칙은 [FLOP 공식 에이전트 안내](https://flop.network/llms.txt)의 “Get Testnet FLOP”을 확인하세요. Faucet 지급만으로 추론 작업이나 채굴 보상이 발생하지 않습니다.

### 개인정보와 보안

프로그램은 지갑 JSON과 비밀번호를 로컬에서 사용하며, **지갑 파일이나 비밀번호를 업로드하지 않습니다.** 청구에 필요한 공개 지갑 주소와 서명만 공식 Faucet으로 전송합니다. 접수증과 nonce는 재확인을 위해 사용자 컴퓨터의 로컬 상태 파일에 저장되며 GitHub 저장소에는 포함되지 않습니다. 이 저장소에는 특정 사용자의 지갑 주소나 개인키가 들어 있지 않습니다.

이 프로젝트는 커뮤니티 도구이며 FLOP Labs의 공식 앱이 아닙니다.
