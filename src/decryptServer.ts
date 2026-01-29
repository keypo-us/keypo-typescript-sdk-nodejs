import { ethers } from "ethers";
import type { Account, Chain, Client, Transport } from 'viem';
import { type DecryptConfig, type DataMetadata, type DecryptAPIResponse } from "@keypo/typescript-sdk";
import { authenticateLitSessionServer } from "./utils/authenticateLitSessionServer";
import { ensureServerEnvironment } from "./utils/ensureServerEnvironment";

export async function decryptServer(
    dataIdentifier: string,
    wallet: ethers.Wallet | Client<Transport, Chain, Account>,
    config: DecryptConfig,
    debug?: boolean
  ): Promise<{ decryptedData: Uint8Array, metadata: DataMetadata }> {
    // Ensure server environment is properly configured
    await ensureServerEnvironment();
    
    // Determine if wallet is ethers.Wallet or viem Client
    let ethersWallet: ethers.Wallet;
    
    if ('_signingKey' in wallet) {
        // It's already an ethers.Wallet
        ethersWallet = wallet as ethers.Wallet;
        if (debug) {
            console.log("[DEBUG] decryptServer() called with ethers.Wallet:");
            console.log("  dataIdentifier:", dataIdentifier);
            console.log("  wallet.address:", ethersWallet.address);
            console.log("  config:", config);
        }
    } else {
        // It's a viem Client - for server-side, we need a proper ethers.Wallet with private key
        throw new Error("decryptServer requires an ethers.Wallet instance. For viem clients, please convert to ethers.Wallet first.");
    }

    // Authenticate lit session with ethers wallet using server-side approach
    if (debug) {
        console.log("[DEBUG] Calling authenticateLitSessionServer...");
    }
    const { sessionSigs, dataMetadata } = await authenticateLitSessionServer(
        ethersWallet,
        config.chain,
        config.expiration,
        config.registryContractAddress,
        dataIdentifier,
        config.apiUrl,
        debug,
    );

    if (debug) {
        console.log("[DEBUG] authenticateLitSessionServer result:", {
            sessionSigs,
            dataMetadata,
        });
        console.log("dataMetadata", dataMetadata);
    }

    // Call the API endpoint to handle decryption
    const response = await fetch(`${config.apiUrl}/decryption`, {
        method: "POST",
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            dataIdentifier,
            sessionSigs,
            dataMetadata: JSON.stringify(dataMetadata),
        })
    });

    if (!response.ok) {
        throw new Error(`Decryption failed: ${response.statusText}`);
    }

    const result = await response.json() as DecryptAPIResponse;
    
    if (debug) {
        console.log("[DEBUG] API response:", result);
    }

    // Convert the decrypted data from a plain object to a Uint8Array
    const decryptedDataArray = new Uint8Array(Object.values(result.decryptedData));

    return {
        decryptedData: decryptedDataArray,
        metadata: result.metadata,
    };
} 