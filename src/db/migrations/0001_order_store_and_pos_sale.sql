ALTER TABLE "web"."order_items" ADD COLUMN "store_id" uuid;--> statement-breakpoint
ALTER TABLE "web"."order_items" ADD COLUMN "store_name" text;--> statement-breakpoint
ALTER TABLE "web"."order_items" ADD COLUMN "pos_invoice_id" uuid;--> statement-breakpoint
ALTER TABLE "web"."order_items" ADD COLUMN "pos_invoice_no" bigint;--> statement-breakpoint
ALTER TABLE "web"."orders" ADD COLUMN "pos_posted_at" timestamp with time zone;