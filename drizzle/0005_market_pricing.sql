CREATE TABLE "promotions" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description_en" text DEFAULT '' NOT NULL,
	"description_fr" text DEFAULT '' NOT NULL,
	"discount_pct" integer NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"market" text DEFAULT 'all' NOT NULL,
	"all_services" boolean DEFAULT false NOT NULL,
	"service_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"subcategory_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"state" text DEFAULT 'draft' NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"show_end_date" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "currency" text DEFAULT 'EUR' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "market" text DEFAULT 'intl' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "prices_shown" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "service_categories" ADD COLUMN "from_price" integer;--> statement-breakpoint
ALTER TABLE "service_categories" ADD COLUMN "from_price_mga" integer;--> statement-breakpoint
ALTER TABLE "service_subcategories" ADD COLUMN "from_price" integer;--> statement-breakpoint
ALTER TABLE "service_subcategories" ADD COLUMN "from_price_mga" integer;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "price_mga" integer;