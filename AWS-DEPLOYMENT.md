# Teesta isolated AWS release

Run commands in PowerShell 7.4+ from the repository root. **The public site is a separate release decision.** Only the local checks below are authorized so far. No step needs Route 53, the client domain, the current host or any existing AWS app. Keep the current site online.

## Approval scope and budget

Proposed deployment ID is `f66a93f999`. Use the same ID for subsequent releases. All AWS resources are in Mumbai (`ap-south-1`) except IAM, which is global. Reject name collisions and use a different, newly approved ID. No existing repository, Lambda, role or hosted zone should be adopted.

| Change | Monthly example in USD |
|---|---:|
| New private ECR repository `teesta-tgoi-f66a93f999`, immutable tags, scan on push, 1 GB total retained layers | 0.10 |
| One Linux x86-64 Lambda of the same name, 1 GiB RAM, 512 MiB temporary disk, 30 s timeout, 10 reserved concurrent executions, no provisioned concurrency, 100,000 invocations averaging 250 ms | 0.44 |
| Alias `live`, published versions, one AWS HTTPS Function URL using streaming, 1 GB of billable streaming beyond the first 6 MB per response | 0.008 |
| One Secrets Manager secret `teesta-tgoi-f66a93f999/runtime` with the AWS managed key and 1,000 retrievals | 0.405 |
| CloudWatch group `/aws/lambda/teesta-tgoi-f66a93f999`, 14 days retention, 0.25 GB ingestion and 0.1 GB stored | 0.17 |
| Execution role `teesta-tgoi-f66a93f999-runtime`, Lambda trust, inline RuntimeOnly policy allowing log writes and reading just that secret | 0 |
| Optional new dedicated Supabase Pro organization with one Micro PostgreSQL project in Mumbai, including the first compute credit | 25 |
| Existing restricted Cloudinary account within its plan | 0 incremental |

**Illustrative total about $1.12 AWS or $26.12 including that Postgres plan.** Estimate assumes spare account-wide internet egress allowance, no Lambda compute credits and basic ECR scanning. Excludes tax, excess traffic, enhanced Inspector scanning, additional retained releases, backup upgrades, external media overages and optional monitoring services. This is not a budget cap. Requests include assets, API calls, crawlers and page navigation. 1 million invokes averaging 1 s at 1 GiB cost about $16.87 for Lambda compute and requests alone. Set billing alerts separately with approval. Keep the current and rollback digests in ECR. Review unreferenced layers and retained secret versions regularly.

Rates from [Lambda](https://aws.amazon.com/lambda/pricing/), [ECR](https://aws.amazon.com/ecr/pricing/), [Secrets Manager](https://aws.amazon.com/secrets-manager/pricing/), [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/) and [Supabase](https://supabase.com/pricing). Reprice for actual traffic and account agreements before launch.

## Local build and verification

Use a clean checkout with Node 24 and the lockfiles. Do not run npm ci under an active development server. Keep the existing local .env pointing to a local test-capable PostgreSQL instance. The suite creates and removes a random test schema and binds a temporary container on 127.0.0.1:39781. No real media credentials are forwarded. Use Linux x86-64 Docker Desktop and Chrome.

```powershell
npm ci
npm ci --prefix infra/aws --ignore-scripts
npm audit --omit=dev
npm audit --prefix docker/lambda --omit=dev
npm audit --prefix infra/aws --omit=dev
./scripts/package-aws.ps1
node infra/aws/deploy.mjs plan
```

The Lambda image extends the locally built web image. The pinned [AWS Lambda Web Adapter](https://github.com/aws/aws-lambda-web-adapter) forwards requests to port 3000. The extension readiness check uses the static homepage. The private and live health checks use /api/health and read the database. Only /tmp is writable in the Lambda simulation. Next image caching is instance-local. The largest asset exceeds the 6 MB buffered limit. Keep [streaming](https://docs.aws.amazon.com/lambda/latest/dg/configuration-response-streaming.html) enabled at the adapter and URL. The inbound synchronous limit still applies. Keep image uploads under 3 MiB and JSON bodies under 4,250,000 bytes. Do not put this function inside a VPC without revisiting streaming, network egress and database architecture.

## Restore non-root access

Use IAM Identity Center or a dedicated deployment role. Never configure root access keys. For an SSO profile, run the first command only if it has not been configured. Use the provider's local sign-in flow. If the default profile uses invalid static or temporary credentials, replace it through the local credential provider. Do not share them in chat.

```powershell
aws configure sso --profile teesta-deploy
aws sso login --profile teesta-deploy
$env:AWS_PROFILE = 'teesta-deploy'
$env:TEESTA_ID = 'f66a93f999'
$env:TEESTA_AWS_ACCOUNT = Read-Host 'Expected AWS account ID, verified independently'
node infra/aws/deploy.mjs check
```

The release tool verifies STS identity and the expected account before mutations. The deployer needs ECR repository creation, tagging, inspection, token and push access, logs group creation and retention, IAM role creation, tagging, GetRole, inline policy and PassRole restricted to this Lambda role, secret metadata access and Lambda image, tag, concurrency, version, alias, invoke, URL and policy management. ECR may also need GetRepositoryPolicy and SetRepositoryPolicy to establish same-account Lambda image retrieval. Confirm spare concurrency first. Reserving ten reduces the regional pool available to other functions. AWS requires at least 100 unreserved slots to remain. Use a dedicated account if there is any risk to another workload. Check IAM and service quotas before init.

## After explicit approval only

### 1. Prepare a separate database

The local DATABASE_URL is a loopback address and cannot work in AWS. Suggested baseline is a new [Mumbai project](https://supabase.com/docs/guides/platform/regions). Confirm provider, data location and client consent first. Disable the Supabase Data API for a Prisma-only deployment. Provision a dedicated empty schema named teesta owned by a migration role and a separate restricted runtime login. Keep both credentials out of Git. Use a trusted password manager or the provider UI to generate them. Review and test daily backups and a restore into an isolated copy. Verify the required retention and recovery objectives with the client.

For first install only, put TEESTA_MIGRATION_URL, TEESTA_ADMIN_EMAIL and TEESTA_ADMIN_PASSWORD in an access-restricted file outside the repository. Use a real client-controlled email and unique 16–72 byte password. The [session pooler](https://supabase.com/docs/guides/database/prisma) URL uses postgresql, port 5432, database postgres and query options `schema=teesta&sslmode=require&sslaccept=strict`. Add sslcert pointing at the trusted provider CA file if needed. URL-encode credentials. The first-install script refuses an occupied schema. Review all migration SQL. Historical migrations include a column drop, so never replay these on a populated client schema.

```powershell
node --env-file="$HOME/teesta-private/first-install.env" infra/aws/database.mjs --approved-empty-schema
```

If initialization fails after migrations, inspect the schema and restore the isolated backup or finish administrator setup separately. Do not reset a populated database. Grant the runtime role schema usage, table SELECT/INSERT/UPDATE/DELETE on application tables and sequence usage. Exclude _prisma_migrations and DDL. Verify the admin login before wider sharing. No local admin, applicant records or media are copied. Import only client-approved content separately.

### 2. Set production secrets

Create the named Secrets Manager secret as a JSON object in the AWS console with the approved non-root identity. Supply exactly these runtime keys.

- DATABASE_URL uses the restricted [transaction pooler](https://supabase.com/docs/guides/database/prisma) on port 6543 with `schema=teesta&pgbouncer=true&connection_limit=1&pool_timeout=10&sslmode=require&sslaccept=strict`. Use the pooler's exact username and host. If the TLS chain requires it, include the public CA certificate in PG_CA_PEM.
- JWT_SECRET is a newly generated random value with at least 32 bytes of entropy.
- CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET belong to a scoped application key. Confirm upload, replacement, delivery and deletion in teesta/gallery and teesta/testimonials. Retain the approved folder permissions for news, documents, banners and courses. Never copy .env.cloudinary-setup or use root credentials. Avoid managing the same media IDs as an existing website.
- SITE_URL is set automatically to the new HTTPS URL. The role fetches a pinned secret version on cold start. Rotate by staging and promoting a new release. Keep the previous secret version and credentials valid for rollback unless compromised.

### 3. Private deployment

```powershell
node infra/aws/deploy.mjs init --approved-init
node infra/aws/deploy.mjs stage --approved-stage
```

Run init once. It verifies secret metadata, creates the ECR repository, log group and role. Stage pushes the tested local tag, pins the ECR digest and creates or updates the isolated Lambda. The initial alias points at a bootstrap version. The URL uses NONE with **no public permissions yet**. Stage assigns the resulting URL to SITE_URL in a new version and privately invokes its database health probe. Later stages leave the serving alias unchanged. Record the returned candidate version, Git revision or source snapshot, secret version and image digest. Inspect ECR scan findings. Confirm the URL rejects anonymous requests before opening access. On partial provisioning failures inspect the dedicated resources and permissions. Do not rerun init against name collisions or delete existing app resources.

### 4. Public access and smoke checks

Confirm explicit public-launch approval after staging. Verify production data, HTTPS, privacy and retention, client branding, placeholder links, and secure admin ownership. Per-process request limits do not aggregate across Lambda instances. Add shared abuse controls, alerting and a tested restore process before collecting real applications. Set up separate monitoring with approval. Only use version numbers returned by stage.

```powershell
$candidate = Read-Host 'Staged candidate version'
node infra/aws/deploy.mjs open --approved-open $candidate
```

Open probes the candidate, moves the alias, then grants [two URL permissions](https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html) for anonymous HTTPS access. Direct unauthenticated Lambda invocation remains disallowed. It smoke-tests health, home, login and sitemap. Check the resulting unique lambda-url.ap-south-1.on.aws address, login/logout, mobile navigation, cache behavior, authorized test media and synthetic form handling. No custom domain, certificate purchase, Route 53 or original website change is needed.

## Updates and rollback

Build and verify locally again. Stage with approval, record the current live version, then use the new candidate number for promote. Both promote and rollback require the URL to already be open.

```powershell
node infra/aws/deploy.mjs stage --approved-stage
$candidate = Read-Host 'Verified staged version'
node infra/aws/deploy.mjs promote --approved-promote $candidate
```

Only if rollback is needed, select the last verified published version.

```powershell
$previous = Read-Host 'Previously healthy published version'
node infra/aws/deploy.mjs rollback --approved-rollback $previous
```

Run rollback only when needed. It probes the old version and atomically moves the same live alias back, keeping the HTTPS URL. A failed public check attempts to restore the prior alias. A failed first open also attempts to revoke both grants. Verify the final state in AWS. In an emergency or during first-launch failure close access and verify an external request returns 403.

```powershell
node infra/aws/deploy.mjs close --approved-close
```

Closing the URL does not stop storage or database charges. Decommission only after separate approval and verified backups. Rollback does not reverse data migrations or Cloudinary changes. Use backward-compatible schema releases. If data repair is needed, stop writes, restore into an isolated database, reconcile later submissions and stage a new secret version before reopening.
