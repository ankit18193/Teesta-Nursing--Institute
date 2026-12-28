import { writeFile } from "node:fs/promises";
import { configure } from "./runtime.mjs";

if (process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.TEESTA_SECRET_ARN) {
  try {
    const { SecretsManagerClient, GetSecretValueCommand } = await import("@aws-sdk/client-secrets-manager");
    const client = new SecretsManagerClient({ maxAttempts: 2 });
    const result = await client.send(new GetSecretValueCommand({
      SecretId: process.env.TEESTA_SECRET_ARN,
      VersionId: process.env.TEESTA_SECRET_VERSION
    }), { abortSignal: AbortSignal.timeout(6500) });
    const secret = JSON.parse(result.SecretString);
    const env = configure(secret);
    if (secret.PG_CA_PEM) await writeFile("/tmp/postgres-ca.pem", secret.PG_CA_PEM, { mode: 0o600 });
    Object.assign(process.env, env);
    client.destroy();
  } catch {
    console.error("Lambda runtime configuration failed. Check the secret, execution role and database settings.");
    process.exit(1);
  }
} else {
  // Local integration suite only. No AWS credentials or SDK calls.
  await import("../docker/database.mjs");
}
