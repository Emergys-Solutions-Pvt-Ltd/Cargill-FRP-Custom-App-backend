import logger from "../utils/logger.js";

interface VaultKvResponse {
  data?: {
    data?: Record<string, unknown>;
  } & Record<string, unknown>;
}

/**
 * Loads secrets into `process.env` before the rest of the app is imported.
 *
 * Default (`SECRETS_PROVIDER` unset or "env"): no-op — values come from `.env` / the environment.
 * `SECRETS_PROVIDER=vault`: fetches a HashiCorp Vault KV v2 secret and injects every key into
 * `process.env`. Fails fast (exit 1) if Vault is unreachable.
 */
export const loadConfig = async (): Promise<void> => {
  if ((process.env.SECRETS_PROVIDER ?? "env").toLowerCase() !== "vault") {
    logger.info("Using environment variables for configuration.");
    return;
  }

  logger.info("Fetching secrets from HashiCorp Vault...");

  const vaultAddr = process.env.VAULT_ADDR ?? "http://127.0.0.1:8200";
  const vaultToken = process.env.VAULT_TOKEN;
  const secretPath = process.env.VAULT_SECRET_PATH ?? "secret/data/prod/cargil/api"; // KV v2 format

  if (!vaultToken) {
    logger.fatal("Failed to load Vault secrets: VAULT_TOKEN is missing.");
    process.exit(1);
  }

  try {
    const response = await fetch(`${vaultAddr}/v1/${secretPath}`, {
      method: "GET",
      headers: { "X-Vault-Token": vaultToken },
    });

    if (!response.ok) {
      throw new Error(`Vault API error: ${response.status} ${response.statusText}`);
    }

    const json = (await response.json()) as VaultKvResponse;

    // Vault KV v2 wraps the actual secrets in data.data
    const secrets = json.data?.data ?? json.data ?? {};

    for (const [key, value] of Object.entries(secrets)) {
      process.env[key] = String(value);
    }

    logger.info("HashiCorp Vault secrets loaded successfully.");
  } catch (err) {
    logger.fatal({ err }, "Failed to load Vault secrets");
    process.exit(1);
  }
};
