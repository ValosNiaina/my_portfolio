CREATE TABLE "project_categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name_en" text NOT NULL,
	"name_fr" text NOT NULL,
	"description_en" text DEFAULT '' NOT NULL,
	"description_fr" text DEFAULT '' NOT NULL,
	"icon" text DEFAULT '' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "project_category_id" integer;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_project_category_id_project_categories_id_fk" FOREIGN KEY ("project_category_id") REFERENCES "public"."project_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- The 7 filters that were written in the code become editable categories (same order, same names).
INSERT INTO "project_categories" ("slug", "name_en", "name_fr", "sort") VALUES
	('brand', 'Brand', 'Marque', 0),
	('uiux', 'UI/UX', 'UI/UX', 1),
	('poster', 'Poster', 'Affiche', 2),
	('illustration', 'Illustration', 'Illustration', 3),
	('3d', '3D', '3D', 4),
	('motion', 'Motion', 'Motion', 5),
	('web', 'Web', 'Web', 6)
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
-- Any other value found on a project is kept as its own category, never lost.
INSERT INTO "project_categories" ("slug", "name_en", "name_fr", "sort")
SELECT DISTINCT p."discipline", p."discipline", p."discipline", 100 FROM "projects" p
WHERE p."discipline" <> '' ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
UPDATE "projects" p SET "project_category_id" = c."id" FROM "project_categories" c WHERE c."slug" = p."discipline";
