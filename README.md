# @keypo/typescript-sdk-server

Server-side SDK for [Keypo](https://keypo.io) - providing Node.js-compatible implementations for decryption and proxy execution operations.

This package wraps `@keypo/typescript-sdk` with server-specific Lit Protocol authentication for secure backend operations.

## Installation

```bash
npm install @keypo/typescript-sdk-server
```

### Peer Dependencies

This package requires `ethers` v5 as a peer dependency:

```bash
npm install ethers@^5.8.0
```

## Usage

### Decrypt Server

Decrypt data on the server using an ethers Wallet:

```typescript
import { decryptServer } from '@keypo/typescript-sdk-server';
import { Wallet } from 'ethers';

const wallet = new Wallet(privateKey);
const decryptedData = await decryptServer(wallet, cid, apiUrl);
```

### Proxy Execute Server

Execute permissioned requests through the Keypo proxy:

```typescript
import { proxyExecuteServer } from '@keypo/typescript-sdk-server';
import { Wallet } from 'ethers';

const wallet = new Wallet(privateKey);
const result = await proxyExecuteServer(wallet, cid, apiUrl);
```

## Documentation

For comprehensive documentation on Keypo concepts, functions, and integration guides, see the [Keypo TypeScript SDK Wiki](https://github.com/keypo-us/keypo-typescript-sdk/wiki).

## Requirements

- Node.js >= 16.0.0
- ethers v5.x (peer dependency)

## License

ISC
