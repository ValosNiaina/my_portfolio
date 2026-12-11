CREATE TABLE "brands" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text DEFAULT '' NOT NULL,
	"description_en" text DEFAULT '' NOT NULL,
	"description_fr" text DEFAULT '' NOT NULL,
	"alt_text" text DEFAULT '' NOT NULL,
	"since" text DEFAULT '' NOT NULL,
	"logo_url" text,
	"logo_key" text,
	"logo_width" integer,
	"logo_height" integer,
	"invert_dark" boolean DEFAULT false NOT NULL,
	"permission" boolean DEFAULT false NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
