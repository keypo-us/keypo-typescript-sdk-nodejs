import { ethers } from "ethers";
import { authenticateLitSessionServer } from "./utils/authenticateLitSessionServer";
import { type ProxyExecuteConfig } from "@keypo/typescript-sdk";
import { ensureServerEnvironment } from "./utils/ensureServerEnvironment";

export async function proxyExecuteServer(
    dataIdentifier: string,
    wallet: ethers.Wallet,
    request: {
      method: string,
      url: string,
      headers?: Record<string, string>,
      body?: any
    },
    config: ProxyExecuteConfig,
    debug?: boolean
  ): Promise<any> {
    // Ensure server environment is properly configured
    await ensureServerEnvironment();
    
    if (debug) {
      console.log("dataIdentifier", dataIdentifier);
      console.log("wallet", wallet);
      console.log("request", request);
      console.log("config", config);
    }

    try {
      // authenticate lit session using server-side approach
      const { sessionSigs, authSig, litNodeClient, dataMetadata } = await authenticateLitSessionServer(
        wallet,
        config.chain,
        config.expiration,
        config.permissionsRegistryContractAddress,
        dataIdentifier,
        config.apiUrl,
        debug,
      );
      if (debug) {
        console.log("sessionSigs", sessionSigs);
        console.log("authSig", authSig);
        console.log("litNodeClient", litNodeClient);
        console.log("dataMetadata", dataMetadata);
        console.log("request", request);
      }

      // prepare the request, which should include sessionSigs, authsig, evmConditions, dataMetadata, and the request body
      const preparedRequest = {
        sessionSigs,
        authSig,
        dataMetadata: JSON.stringify(dataMetadata),
        request: JSON.stringify(request),
      };

      // make the request to the proxy
      const response = await fetch(`${config.apiUrl}/proxy`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(preparedRequest),
      });
      const data = await response.json() as { Response: any };
      return data.Response;
    } catch (error) {
      console.error("Error in proxyExecuteServer:", error);
      throw error;
    }
} 