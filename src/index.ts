// Node.js entry point - no immediate polyfills to avoid build issues
// Polyfills are lazy-loaded when functions are actually called

export * from './decryptServer';
export * from './proxyExecuteServer';

// Export initialization function for manual setup if needed
export { ensureServerEnvironment } from './utils/ensureServerEnvironment';

  // Export everything from @keypo/typescript-sdk except decryptServer and proxyExecuteServer
  export {
    encrypt,
    encryptForProxy,
    deleteData,
    list,
    getDataInfo,
    postProcess,
    preProcess,
    genAuthSig,
    genSession,
    shareData,
    search,
    createEvmConditions,
    createEvmBalanceConditions,
    init,
    generateAccount,
    type DataMetadata,
    type DecryptConfig,
    type DecryptAPIResponse,
    type ProxyExecuteConfig,
    type DeleteConfig,
    type EncryptAPIResponse,
    type EncryptConfig,
    type EncryptForProxyConfig,
    type EncryptionResult,
    type KeypoRefs,
    type ShareConfig,
    type TypedArray,
    type BrowserFile,
    type BrowserBlob,
  } from '@keypo/typescript-sdk';