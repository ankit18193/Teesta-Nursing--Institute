# Teesta free HTTPS preview

The public website runs on Cloudflare Workers Free with static assets. Dynamic API routes use the existing validation and access checks with an HTTPS adapter for Supabase. The separate PostgreSQL schema holds preview data. There is no custom domain or DNS configuration. Robots and noindex headers discourage indexing. Anyone with the URL can visit the public pages and submit forms.

## Rebuild and test

Run from the repository root on the deployment PC using PowerShell 7, Node 24 and Docker Desktop. Use an empty assets output directory for a clean build, especially after removing or renaming pages.

```powershell
npm ci
npm ci --prefix infra/cloudflare
docker buildx build --target cloudflare-assets --output type=local,dest=infra/cloudflare/.cloudflare/assets .
docker pull postgres:16-alpine
npm test
node infra/cloudflare/test.mjs --browser
```

The integration test creates a disposable database and simulates the HTTPS gateway on loopback with the same SQL function. The browser suite requires Chrome. Cloudinary is excluded from this synthetic suite. The Worker build shares the app's API handlers. When a data model or query changes, update the adapter and SQL function, then rerun the suite.

## Automatic deployment

The Teesta preview workflow runs on pull requests targeting cloudflare-release and on pushes to that branch. A standard hosted Ubuntu runner installs locked packages, lints, type checks, runs the unit suite, builds the Next.js export, and tests the Worker against disposable PostgreSQL in Chrome. The desktop checks move the pointer into each dropdown, verify its highlight reaches the edges and click through. They also exercise Escape and mobile selection.

Only a passing push on cloudflare-release can deploy automatically. A separate runner downloads the packaged Worker and assets for that commit. The job skips a superseded commit and publishes with --keep-vars. The teesta-preview GitHub environment allows only that branch. CLOUDFLARE_ACCOUNT_ID is an environment variable. CLOUDFLARE_API_TOKEN is an environment secret with Workers Scripts Edit on the hosting account. Its initial expiry is 28 December 2027. Rotate the token there before expiry. Review workflow changes before merging, since edits to the release branch can use deployment credentials. Application secrets stay on Cloudflare. No database migrations run automatically.

Check the Actions run after each push. A failed check stops publication. If the HTTPS check fails after publication, inspect the deployment and use the rollback steps below. To retain a rollback, revert the offending commit on the release branch before another deployment. A rerun of an older commit cannot override newer branch content.

## Manual preview deployment

Use the existing Windows account with its encrypted files in `%LOCALAPPDATA%\TeestaPreview`. Obtain the project reference and the Mumbai session pooler hostname from the new project's Connect dialog. Both are identifiers. Keep passwords and keys out of command arguments. The deployment script reads only the three application Cloudinary settings from the root .env. It checks the Supabase CA fingerprint before any direct database connection.

```powershell
$project = Read-Host 'Preview project reference'
$pooler = Read-Host 'Mumbai session pooler hostname'
Push-Location infra/cloudflare
node node_modules/wrangler/bin/wrangler.js login --scopes account:read user:read workers_scripts:write
Pop-Location
./infra/cloudflare/release.ps1 api $project $pooler
./infra/cloudflare/release.ps1 deploy $project $pooler
./infra/cloudflare/release.ps1 verify $project $pooler
```

Verify the account and the fixed preview host in release.mjs before deployment. These local maintenance commands are separate from the GitHub Actions workflow. The script uploads the restricted application token, endpoint, publishable key, session secret, site URL and application Cloudinary settings. Temporary JSON is removed on exit. Never use setup credentials for runtime. The verify command uses the initial admin, submits two unique synthetic forms, checks the database and admin lists, cleans up its records and logs out. Run it before changing the initial admin credentials. Logout invalidates other sessions for that account. After handover use the api check and manually verify sign-in with the new account.

## One-time setup on a fresh preview only

Skip this section for the deployed preview. Create an empty free Supabase project in Mumbai with Data API initially disabled. On the designated Windows account run the following after setting the identifiers above. The init command refuses to replace an existing app role. Use a separate private credential directory or Windows account for a different deployment.

```powershell
./infra/cloudflare/setup-password.ps1
./infra/cloudflare/release.ps1 init $project $pooler
./infra/cloudflare/release.ps1 gateway $project $pooler
./infra/cloudflare/setup-password.ps1 -PublishableFor $project
```

Enable the Data API for the public function only. Keep teesta outside the exposed schemas. The publishable key alone must never return any application records. The gateway checks a separate server-only token and runs as the restricted role. Direct SQL is used only by local maintenance and verification scripts. Re-run the api check before publishing. Maintain encrypted recovery copies separately and rotate the bootstrap administrator in Settings before client use.

## Rollback

1. Record the currently working version in Cloudflare Workers & Pages → teesta-institute-preview → Deployments before every update.
2. Select a previously verified HTTPS gateway version and use Roll back. Avoid versions using direct PostgreSQL sockets. For the first working release, restore by rebuilding its Git revision and running deploy again with the current secrets.
3. Check /api/health, /api/contact, /admin/login and the logged-out /admin redirect. Verify that anonymous access to the database still fails. A Worker rollback does not revert PostgreSQL or Cloudinary. Never reset either service to undo a code release. Keep database changes backward compatible and take a backup before future migrations.

## Handover

The new project starts empty. Client content, approved contact and social links, privacy and retention rules, backups, abuse protection and capacity planning need review before a production cutover. The preview uses per-instance throttling. Free plan limits and idle database pauses can affect availability. No automatic paid upgrade is configured by these scripts.
