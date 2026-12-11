CREATE TABLE "analytics_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"ts" timestamp with time zone DEFAULT now() NOT NULL,
	"vid" text NOT NULL,
	"pageview_id" text,
	"type" text NOT NULL,
	"label" text NOT NULL,
	"target" text,
	"path" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analytics_pageviews" (
	"id" text PRIMARY KEY NOT NULL,
	"ts" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen" timestamp with time zone DEFAULT now() NOT NULL,
	"path" text NOT NULL,
	"visitor" text NOT NULL,
	"source" text NOT NULL,
	"referrer" text,
	"country" text,
	"city" text,
	"vid" text,
	"device" text NOT NULL,
	"browser" text NOT NULL,
	"os" text NOT NULL,
	"engaged_ms" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "lead_status" text DEFAULT 'new' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "visitor_id" text;--> statement-breakpoint
CREATE INDEX "analytics_events_vid_idx" ON "analytics_events" USING btree ("vid","ts");--> statement-breakpoint
CREATE INDEX "analytics_events_ts_idx" ON "analytics_events" USING btree ("ts");--> statement-breakpoint
CREATE INDEX "analytics_ts_idx" ON "analytics_pageviews" USING btree ("ts");--> statement-breakpoint
CREATE INDEX "analytics_visitor_ts_idx" ON "analytics_pageviews" USING btree ("visitor","ts");--> statement-breakpoint
CREATE INDEX "analytics_last_seen_idx" ON "analytics_pageviews" USING btree ("last_seen");--> statement-breakpoint
CREATE INDEX "analytics_vid_idx" ON "analytics_pageviews" USING btree ("vid");