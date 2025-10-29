-- Create live2d_avatars table for storing avatar configurations
CREATE TABLE IF NOT EXISTS "public"."live2d_avatars" (
    "avatar_id" uuid DEFAULT "gen_random_uuid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" text NOT NULL,
    "description" text,
    "model_path" text NOT NULL,
    "background_url" text,
    "background_type" text DEFAULT 'static' CHECK ("background_type" IN ('static', 'video')),
    "welcome_text" text,
    "voice_provider" text DEFAULT 'openai' CHECK ("voice_provider" IN ('openai', 'elevenlabs', 'gemini')),
    "voice_name" text,
    "voice_description" text,
    "atmosphere_config" jsonb DEFAULT '{}'::jsonb,
    "is_active" boolean DEFAULT true NOT NULL,
    "creator_id" uuid
);

ALTER TABLE "public"."live2d_avatars" OWNER TO "postgres";

COMMENT ON TABLE "public"."live2d_avatars" IS 'Live2D avatar configurations';
COMMENT ON COLUMN "public"."live2d_avatars"."model_path" IS 'Path to Live2D model files (e.g., /live2d-models/default/model.json)';
COMMENT ON COLUMN "public"."live2d_avatars"."background_type" IS 'Type of background: static image or video';
COMMENT ON COLUMN "public"."live2d_avatars"."atmosphere_config" IS 'JSON config for atmosphere (background sound, lighting, mood)';

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS "live2d_avatars_creator_id_idx" ON "public"."live2d_avatars" USING btree ("creator_id");
CREATE INDEX IF NOT EXISTS "live2d_avatars_is_active_idx" ON "public"."live2d_avatars" USING btree ("is_active");

-- Add foreign key to users table (if it exists)
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') THEN
        -- Drop constraint if it exists, then add it
        IF EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'live2d_avatars_creator_id_fkey' AND table_schema = 'public') THEN
            ALTER TABLE ONLY "public"."live2d_avatars" DROP CONSTRAINT "live2d_avatars_creator_id_fkey";
        END IF;
        
        ALTER TABLE ONLY "public"."live2d_avatars"
            ADD CONSTRAINT "live2d_avatars_creator_id_fkey" FOREIGN KEY ("creator_id") 
            REFERENCES "public"."users"("user_id") ON UPDATE CASCADE ON DELETE SET NULL;
    END IF;
END $$;

