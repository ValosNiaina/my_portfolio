CREATE TABLE "reaction_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"ts" timestamp with time zone DEFAULT now() NOT NULL,
	"target" text NOT NULL,
	"visitor" text NOT NULL,
	"action" text NOT NULL,
	"type" text,
	"prev_type" text,
	"ip_hash" text,
	"reason" text
);
--> statement-breakpoint
CREATE TABLE "reactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"target" text NOT NULL,
	"visitor" text NOT NULL,
	"type" text NOT NULL,
	"ip_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "reaction_events_ts_idx" ON "reaction_events" USING btree ("ts");--> statement-breakpoint
CREATE INDEX "reaction_events_target_ts_idx" ON "reaction_events" USING btree ("target","ts");--> statement-breakpoint
CREATE INDEX "reaction_events_ip_ts_idx" ON "reaction_events" USING btree ("ip_hash","ts");--> statement-breakpoint
CREATE UNIQUE INDEX "reactions_target_visitor_idx" ON "reactions" USING btree ("target","visitor");--> statement-breakpoint
CREATE INDEX "reactions_target_type_idx" ON "reactions" USING btree ("target","type");--> statement-breakpoint
CREATE INDEX "reactions_ip_idx" ON "reactions" USING btree ("ip_hash");--> statement-breakpoint
CREATE INDEX "reactions_created_idx" ON "reactions" USING btree ("created_at");