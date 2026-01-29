import { ethers } from "ethers";
import {
  createSiweMessageWithRecaps,
  generateAuthSig,
  LitAccessControlConditionResource,
  LitActionResource,
} from "@lit-protocol/auth-helpers";
import { LIT_NETWORK, LIT_ABILITY } from "@lit-protocol/constants";
import { LitNodeClient } from "@lit-protocol/lit-node-client";
import {
  type AccessControlConditions,
  type EvmContractConditions,
  type LIT_NETWORKS_KEYS,
} from "@lit-protocol/types";
import { createEvmConditions, createEvmBalanceConditions } from "@keypo/typescript-sdk";
import { getPermissionedFileMetadata } from "./getPermissionedFileMetadata";

interface AuthCallbackParams {
  resourceAbilityRequests?: any[];
  expiration?: string;
  uri?: string;
  resources?: any;
}

const ONE_DAY_FROM_NOW = new Date(
  Date.now() + 1000 * 60 * 60 * 24,
).toISOString();

export const genAuthSigServer = async (
  wallet: ethers.Wallet,
  client: LitNodeClient,
  uri: string,
  resources: any[],
  expiration: string = ONE_DAY_FROM_NOW,
  debug?: boolean,
): Promise<any> => {
  if (debug) {
    console.log("[DEBUG] genAuthSigServer called with:", {
      wallet,
      client,
      uri,
      resources,
      expiration,
    });
  }
  const blockHash = await client.getLatestBlockhash();
  if (debug) {
    console.log("[DEBUG] genAuthSigServer: blockHash:", blockHash);
  }
  const address = wallet.address;
  if (debug) {
    console.log("[DEBUG] genAuthSigServer: address:", address);
  }
  
  const message = await createSiweMessageWithRecaps({
    walletAddress: address,
    nonce: blockHash,
    litNodeClient: client,
    resources,
    expiration: expiration,
    uri,
  });
  if (debug) {
    console.log("[DEBUG] genAuthSigServer: constructed message:", message);
  }
  const authSig = await generateAuthSig({
    signer: wallet,
    toSign: message,
  });
  if (debug) {
    console.log("[DEBUG] genAuthSigServer: generated authSig:", authSig);
  }
  return authSig;
};

export const genSessionServer = async (
  wallet: ethers.Wallet,
  client: LitNodeClient,
  resources: any[],
  expiration: string,
  chain: string,
  authSig?: any,
  debug?: boolean,
): Promise<any> => {
  if (debug) {
    console.log("[DEBUG] genSessionServer called with:", {
      wallet,
      client,
      resources,
      expiration,
      chain,
      authSig,
    });
  }

  // Get the latest blockhash for the authNeededCallback
  const latestBlockhash = await client.getLatestBlockhash();
  if (debug) {
    console.log("[DEBUG] genSessionServer: latestBlockhash:", latestBlockhash);
  }

  // Define the authNeededCallback function following the Lit Protocol server-side pattern
  const authNeededCallback = async (params: AuthCallbackParams) => {
    if (debug) {
      console.log("[DEBUG] authNeededCallback called with params:", params);
    }
    
    if (!params.uri) {
      throw new Error("uri is required");
    }
    if (!params.expiration) {
      throw new Error("expiration is required");
    }
    if (!params.resourceAbilityRequests) {
      throw new Error("resourceAbilityRequests is required");
    }

    if (authSig) {
      if (debug) {
        console.log("[DEBUG] Returning provided authSig");
      }
      return authSig;
    }

    // Create the SIWE message following the Lit Protocol pattern
    const toSign = await createSiweMessageWithRecaps({
      uri: params.uri,
      expiration: params.expiration,
      resources: params.resourceAbilityRequests,
      walletAddress: wallet.address,
      nonce: latestBlockhash,
      litNodeClient: client,
    });

    if (debug) {
      console.log("[DEBUG] authNeededCallback: constructed message:", toSign);
    }

    // Generate the authSig following the Lit Protocol pattern
    const generatedAuthSig = await generateAuthSig({
      signer: wallet,
      toSign,
    });

    if (debug) {
      console.log("[DEBUG] authNeededCallback: generated authSig:", generatedAuthSig);
    }

    return generatedAuthSig;
  };

  return client.getSessionSigs({
    chain: chain,
    resourceAbilityRequests: resources,
    authNeededCallback,
  });
};

export const authenticateLitSessionServer = async (
  wallet: ethers.Wallet,
  chain: string,
  expiration: string,
  permissionsRegistryContractAddress: string,
  dataIdentifier: string,
  apiUrl: string,
  debug?: boolean,
): Promise<{
  sessionSigs: any;
  authSig: any;
  litNodeClient: LitNodeClient;
  dataToEncryptHash: string;
  evmConditions: (AccessControlConditions | EvmContractConditions)[];
  dataMetadata: any;
}> => {
  let walletAddress;
  try {
    walletAddress = await wallet.getAddress();
    if (debug) {
      console.log("[DEBUG] authenticateLitSessionServer called with:", {
        walletAddress,
        chain,
        expiration,
        permissionsRegistryContractAddress,
        dataIdentifier,
      });
    }
  } catch (err) {
    console.error("[DEBUG] Error getting wallet address:", err);
    throw err;
  }

  // Use ethers wallet directly as signer
  const signer = wallet;
  let dataMetadata;
  try {
    if (debug) console.log("[DEBUG] Fetching permissioned file metadata...");
    dataMetadata = await getPermissionedFileMetadata(
      dataIdentifier,
      apiUrl,
      debug
    );
    if (debug) console.log("[DEBUG] dataMetadata (raw):", dataMetadata);
    if (!dataMetadata) {
      throw new Error(
        "No data metadata found for the provided smart contract address",
      );
    }
  } catch (err) {
    console.error("[DEBUG] Error fetching permissioned file metadata:", err);
    throw err;
  }

  let dataMetadataObject;
  try {
    dataMetadataObject = JSON.parse(dataMetadata);
    if (debug) console.log("[DEBUG] dataMetadataObject (parsed):", dataMetadataObject);
  } catch (err) {
    console.error("[DEBUG] Error parsing dataMetadata:", err);
    throw err;
  }

  let litNodeClient;
  try {
    if (debug) console.log("[DEBUG] Creating LitNodeClient...");
    litNodeClient = new LitNodeClient({
      litNetwork: LIT_NETWORK.DatilDev as LIT_NETWORKS_KEYS,
      debug: false,
    });
    if (debug) console.log("[DEBUG] Connecting LitNodeClient...");
    await litNodeClient.connect();
    if (debug) console.log("[DEBUG] LitNodeClient connected.");
  } catch (err) {
    console.error("[DEBUG] Error creating/connecting LitNodeClient:", err);
    throw err;
  }

  // if dataMetadataObject.proxyMetadata exists, use createEvmBalanceConditions instead of createEvmConditions
  let conditions: AccessControlConditions[] | EvmContractConditions[] = [];
  try {
    if (dataMetadataObject.proxyMetadata) {
      if (debug) console.log("[DEBUG] Using createEvmBalanceConditions...");
      conditions = createEvmBalanceConditions(
        chain,
        dataMetadataObject.proxyMetadata.proxyAddress,
      ) as AccessControlConditions[];
    } else {
      if (debug) console.log("[DEBUG] Using createEvmConditions...");
      conditions = createEvmConditions(
        chain,
        permissionsRegistryContractAddress,
        dataIdentifier,
      ) as EvmContractConditions[];
    }
    if (debug) console.log("[DEBUG] conditions:", conditions);
  } catch (err) {
    console.error("[DEBUG] Error creating conditions:", err);
    throw err;
  }

  let accsResourceString;
  try {
    if (debug) console.log("[DEBUG] Generating resource strings...");
    accsResourceString = await LitAccessControlConditionResource.generateResourceString(
      conditions as any,
      dataMetadataObject.encryptedData.dataToEncryptHash,
    );
    if (debug) console.log("[DEBUG] accsResourceString:", accsResourceString);
  } catch (err) {
    console.error("[DEBUG] Error generating resource string:", err);
    throw err;
  }

  let resources;
  try {
    resources = [
      {
        resource: new LitActionResource("*"),
        ability: LIT_ABILITY.LitActionExecution,
      },
      {
        resource: new LitAccessControlConditionResource(accsResourceString),
        ability: LIT_ABILITY.AccessControlConditionDecryption,
      },
    ];
    if (debug) console.log("[DEBUG] resources:", resources);
  } catch (err) {
    console.error("[DEBUG] Error creating resources array:", err);
    throw err;
  }

  let sessionSigs;
  try {
    if (debug) console.log("[DEBUG] Calling genSessionServer...");
    sessionSigs = await genSessionServer(wallet, litNodeClient, resources, expiration, chain, undefined, debug);
    if (debug) console.log("[DEBUG] sessionSigs:", sessionSigs);
  } catch (err) {
    console.error("[DEBUG] Error in genSessionServer:", err);
    throw err;
  }

  let authSig;
  try {
    if (debug) console.log("[DEBUG] Calling genAuthSigServer...");
    // Only get another authSig if proxyMetadata exists
    if (dataMetadataObject.proxyMetadata) {
      authSig = await genAuthSigServer(
        wallet,
        litNodeClient,
        "https://www.keypo.io",
        resources,
        undefined,
        debug,
      );
      if (debug) console.log("[DEBUG] authSig:", authSig);
    } else {
      authSig = null;
    }
  } catch (err) {
    console.error("[DEBUG] Error in genAuthSigServer:", err);
    throw err;
  }

  return {
    sessionSigs,
    authSig,
    dataToEncryptHash: dataMetadataObject.encryptedData.dataToEncryptHash,
    evmConditions: conditions,
    litNodeClient: litNodeClient,
    dataMetadata: dataMetadataObject,
  };
}; 