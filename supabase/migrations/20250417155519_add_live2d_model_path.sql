-- Add live2d_model_path to personalities table
-- Note: This assumes personalities table already exists (created in 20250417155518_remote_schema.sql)
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'personalities') THEN
        ALTER TABLE "public"."personalities"
        ADD COLUMN IF NOT EXISTS "live2d_model_path" "text" DEFAULT NULL;
        
        COMMENT ON COLUMN "public"."personalities"."live2d_model_path" IS 'Path to Live2D model for avatar display (e.g., /live2d-models/default/model.json)';
    END IF;
END $$;

