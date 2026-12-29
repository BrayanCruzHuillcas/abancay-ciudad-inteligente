CREATE TABLE role_grants(user_id TEXT PRIMARY KEY REFERENCES users(id),role TEXT NOT NULL CHECK(role IN ('ciudadano','operador')));
--> statement-breakpoint
ALTER TABLE reports ADD COLUMN public_approved INTEGER NOT NULL DEFAULT 0;
