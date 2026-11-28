CREATE TABLE records (type TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(type,id));
--> statement-breakpoint
CREATE UNIQUE INDEX onebu_user_email ON records(json_extract(data,'$.email')) WHERE type='user';
--> statement-breakpoint
CREATE UNIQUE INDEX onebu_user_enrollment ON records(json_extract(data,'$.enrollment')) WHERE type='user';
--> statement-breakpoint
CREATE TABLE auth_limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL);
