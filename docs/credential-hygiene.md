# Credential hygiene and historical exposure

Use a local ignored `.env` or the provider's secret environment-variable
configuration. The committed example intentionally contains no credential
values. Uncomment only required fields and generate your own high-entropy
secrets; do not paste production credentials into project docs, screenshots,
issue descriptions, test fixtures, or source.

For local Docker Compose set `DB_PASSWORD` and `GRAFANA_ADMIN_PASSWORD` in the
local environment before starting. The API requires `DB_PASSWORD` if
`DATABASE_URL` is absent; hosted environments with `DATABASE_URL` use the
configured connection URI. Existing local databases retain their original
passwords until explicitly changed: setting a different Compose value alone
does not rotate a password on an existing data volume.

Run `node scripts/check-secret-hygiene.mjs` and
`node --test scripts/secret-hygiene.test.mjs` with Node 24. The PR check
prints only a file, line and category for a narrow set of known credential
signatures and template rules. It is not a complete all-history scanner or
provider validation.

Removing values from HEAD does not invalidate earlier public commits.
For any exposed credential, verify its status privately with the provider.
Create a replacement with equivalent least privilege, update the intended
deployment secret, verify the application, then revoke the exposed credential.
Coordinate database and Redis changes to avoid outage or accidental data loss.
SMTP app passwords must be revoked in the account which issued them, even if a
new mail provider is currently used. Do not reuse any exposed generic password.
Do not delete data volumes, reset a production database, or rewrite published
history without a separate reviewed migration plan.

## Redis and verification-state cutover

For production email OTP, configure a dedicated TLS-enabled Redis service
(`REDIS_URL` using the provider's Redis-protocol `rediss://` connection URI,
not its REST endpoint). Keep provider eviction and auto-upgrade disabled for this dedicated free database. Keep `REDIS_DISABLED` unset or false. Populate
the existing `JWT_SECRET` with a high-entropy generated secret of at least
32 characters. Keep that key in its existing secret store, not this repo;
do not rotate a working signing key merely to configure Redis. Rotation
invalidates active JWTs and OTPs, and needs its own reviewed plan.

Authentication state never falls back to process memory. If Redis is not
ready, has an invalid connection URI, rejects TLS verification or returns an
uncertain command result, OTP requests fail closed. Registration obtains a
durably recorded code before creating an account or scheduling its existing
workflows. Codes expire after five minutes; an atomic resend cooldown is one
minute, and five failed attempts lock the subject for fifteen minutes.
Verification atomically consumes a successful code. Redis keys use a
domain-separated HMAC-derived pseudonym; the code is stored only as a
separate keyed digest. The legacy OTP namespace is not migrated or accepted:
a fresh code is required after rollout. Non-security caches retain their
best-effort memory behavior.

The local integration suite runs only with an explicitly supplied dedicated
empty loopback Redis test database, e.g.
`BEAUTY_TEST_REDIS_URL=redis://127.0.0.1:55472/15`; never point this test at
a real service. Production TLS behavior is covered by a separate mocked
client test; a local integration test cannot certify a cloud provider.
No deployment should be restarted until missing external dependencies,
startup/marketing jobs, and credential rotation have been reviewed.
