ALTER TABLE "orders" ADD COLUMN "fx" jsonb;--> statement-breakpoint
ALTER TABLE "quotes" ADD COLUMN "fx" jsonb;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "fx" jsonb;