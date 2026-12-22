import { ensureSchema } from './ensure-helper';

const PASSWORD_RESET_REQUESTS = 'password_reset_requests';

export async function ensurePasswordResetRequestsSchema() {
	await ensureSchema(PASSWORD_RESET_REQUESTS, [
		`CREATE TABLE IF NOT EXISTS "password_reset_request" (
			"id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
			"auth_user_id" integer REFERENCES "auth_user"("id") ON DELETE SET NULL,
			"username_normalized" text NOT NULL,
			"display_name" text,
			"reason" text NOT NULL,
			"status" text NOT NULL DEFAULT 'pending',
			"request_ip_hash" text,
			"expires_at" text NOT NULL,
			"resolved_at" text,
			"resolved_by" integer REFERENCES "auth_user"("id"),
			"resolution_note" text,
			"created_at" text NOT NULL,
			"updated_at" text
		)`,
		`CREATE INDEX IF NOT EXISTS "password_reset_request_status_idx" ON "password_reset_request" ("status")`,
		`CREATE INDEX IF NOT EXISTS "password_reset_request_username_idx" ON "password_reset_request" ("username_normalized")`,
		`CREATE INDEX IF NOT EXISTS "password_reset_request_created_idx" ON "password_reset_request" ("created_at")`
	]);
}
