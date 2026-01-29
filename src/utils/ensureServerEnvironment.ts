// Server environment setup - lazy-loaded to avoid build-time issues
let isInitialized = false;

export async function ensureServerEnvironment() {
  if (isInitialized) return;
  
  // Only run in actual Node.js runtime, not during build analysis
  if (typeof globalThis !== 'undefined' && typeof process !== 'undefined' && process.versions?.node) {
    // Polyfill crypto
    if (!globalThis.crypto) {
      try {
        const cryptoModule = await import('node:crypto');
        (globalThis as any).crypto = cryptoModule.webcrypto as any;
      } catch (error) {
        console.warn('Web Crypto API not available, crypto operations may not work in this environment');
      }
    }
    // Polyfill fetch
    if (!globalThis.fetch) {
      try {
        const fetchModule = await import('node-fetch');
        (globalThis as any).fetch = fetchModule.default as any;
      } catch (error) {
        console.warn('Fetch not available, HTTP requests may not work in this environment');
      }
    }
    // Polyfill browser globals only if they don't exist
    if (!(globalThis as any).window) (globalThis as any).window = globalThis as any;
    if (!(globalThis as any).document) (globalThis as any).document = {} as any;
    if (!(globalThis as any).navigator) (globalThis as any).navigator = {} as any;
    if (!(globalThis as any).location) (globalThis as any).location = {} as any;
  }
  
  isInitialized = true;
}