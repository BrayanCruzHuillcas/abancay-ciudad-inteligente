CREATE TABLE users (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 email TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('ciudadano','operador','administrador')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE reports (
 id TEXT PRIMARY KEY,
 code TEXT NOT NULL UNIQUE,
 author_id TEXT NOT NULL REFERENCES users(id),
 title TEXT NOT NULL,
 category TEXT NOT NULL,
 description TEXT NOT NULL,
 district TEXT NOT NULL,
 reference TEXT NOT NULL,
 lat REAL,
 lng REAL,
 photo_key TEXT,
 status TEXT NOT NULL DEFAULT 'Recibido',
 priority TEXT NOT NULL DEFAULT 'Normal',
 department TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE events (
 id TEXT PRIMARY KEY,
 report_id TEXT NOT NULL REFERENCES reports(id),
 actor_id TEXT NOT NULL REFERENCES users(id),
 status TEXT NOT NULL,
 message TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX idx_reports_author ON reports(author_id, created_at);
--> statement-breakpoint
CREATE INDEX idx_reports_status ON reports(status, category, created_at);
--> statement-breakpoint
CREATE INDEX idx_events_report ON events(report_id, created_at);
