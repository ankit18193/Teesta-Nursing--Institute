# Teesta application API

All paths start with `/api`. Send JSON from the same origin. The admin browser uses an eight-hour HTTP-only session cookie. Login no longer returns a bearer token. Sign-out and credential changes revoke all sessions for that administrator.

| Path | Public | Administrator | Fields or behavior |
| --- | --- | --- | --- |
| /auth/login | POST | | email, password |
| /auth/logout | POST | | Clears cookie and revokes active sessions if signed in |
| /auth/account | | PATCH | current, email, password |
| /dashboard/stats | | GET | Counts by module |
| /inquiry | POST | GET | name, phone, optional email, course and message. List supports page, limit and search |
| /inquiry/:id | | PATCH, POST, DELETE | PATCH edits, POST converts once to a lead and archives the original |
| /leads | | GET, POST | Same contact fields, optional status. GET also supports status filtering |
| /leads/:id | | PATCH, DELETE | Partial fields, including NEW, CONTACTED or CONVERTED status |
| /applications | POST | GET | name, email, phone, address and course. GET uses page with 20 records per page |
| /applications/:id | | PATCH, DELETE | Status may be Received, Reviewing, Accepted or Declined |
| /news | GET | POST | title, description, optional HTTPS image and pdf |
| /notices | GET | POST | title, content |
| /courses | GET | POST | title, duration, description, eligibility |
| /contact | GET | POST | address, phone, email. POST creates or replaces the singleton |
| /downloads | GET | POST | title and HTTPS url |
| /gallery | GET | POST | image |
| /testimonials | GET | POST | name, course, message, optional image |
| /upload | | POST | Same as POST /gallery. Creates a persistent gallery item |

News, notices, courses, contact and downloads also support public GET and authenticated PATCH and DELETE at the individual record path ending in `/:id`. Send the complete form on edit. Gallery and testimonials support PATCH and DELETE there. Send a base64 data URL for JPEG, PNG or WebP up to 3 MiB. Omit the image on testimonial edits to preserve the existing one.

Use `npm test` to run the offline workflow tests. They use simulated storage and do not verify the external services. Run migrations and generate Prisma Client before starting a fresh checkout. Include both the December Inquiry migration and the subsequent admin content migration in source control. Set SITE_URL to the approved public origin before generating the public sitemap. No client credentials belong in this file.

## Local acceptance checks

Use Node 24, an isolated copy of the current production build with no environment files, and a local PostgreSQL login allowed to create schemas. Use a test origin of `http://127.0.0.1:39781` for SITE_URL in that build. Set TEST_BUILD_DIR to its absolute path before running the following from the source directory.

- `npm test` checks form validation, authorization boundaries, media logic and rate limiting with fake storage.
- `node --env-file=.env tests/integration.mjs` creates a unique local test schema, applies migrations, exercises the API, and removes that schema. Use a dedicated local test database when possible. No existing admin login is used.
- Append `--browser` for browser workflows and layout checks. Set TEST_CHROME if Chrome is installed outside its default Windows location. Screenshots of synthetic data are saved in the test build directory.
- Append `--live-media` only when authorized to create and remove temporary assets in the configured Cloudinary product environment. This uses a random media namespace and checks that the test assets are gone. Requires image creation, read and deletion permissions. A successful Admin API ping alone does not verify upload permissions.

Tests use port 39781 on loopback. Let cleanup finish before starting a second run. Do not publish the test directory, screenshots, local environment files, or browser profiles.


## One-time Cloudinary folder setup

Run `node scripts/setup-cloudinary.mjs` from the application root using Node 24, with development dependencies, a generated Prisma client and local PostgreSQL available. The application's .env must contain only its ordinary Teesta Media Library User credentials in CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET. Keep privileged credentials out of environment files, command arguments, logs and source control.

The script prompts privately for a separate privileged product environment key and secret from the same cloud. It looks up the immutable ID of the existing teesta folder, checks the six child paths, and adds cld::role::folder::manager at the parent through POST /folder_operations/invite/:folder_external_id only if needed. All descendants inherit the grant, including future subfolders. Existing grants are retained, so check for any broader permissions separately.

After readback it verifies visibility with the Teesta key. A separate process uses the runtime key and a disposable local database schema for live checks. It creates small random images prefixed verify_ in gallery, testimonials, news, documents, banners and courses. Gallery and testimonial checks invoke the application handlers and verify replacement, database rows, public reads and deletion. The other four checks verify create, read and delete access directly. Document checks use an image and do not certify PDF delivery. The test does not change existing rows or move old media. Leave it running through cleanup. If interrupted, review the test prefix before removing anything.

Use `node scripts/setup-cloudinary.mjs --check` for a read-only visibility check. Use `node scripts/setup-cloudinary.mjs --verify` to repeat live tests without granting roles. A failed live check does not revoke a successful grant. No setup command belongs in application startup.

Only gallery and testimonial handlers upload files today. News and download forms store HTTPS links. Existing teesta/<id> references continue working. Public IDs for new images are separate from the explicit dynamic asset folder. Clients cannot choose an upload destination.
