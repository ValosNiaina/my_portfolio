CREATE TABLE "download_counts" (
	"doc" text NOT NULL,
	"lang" text NOT NULL,
	"day" date NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "download_counts_doc_lang_day_pk" PRIMARY KEY("doc","lang","day")
);
