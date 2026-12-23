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
