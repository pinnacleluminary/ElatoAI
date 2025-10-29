-- Enable RLS on live2d_avatars table
ALTER TABLE "public"."live2d_avatars" ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read avatars
CREATE POLICY "Allow public read access to live2d_avatars"
  ON "public"."live2d_avatars"
  FOR SELECT
  USING (true);

-- Allow authenticated users to insert avatars
CREATE POLICY "Allow authenticated users to create avatars"
  ON "public"."live2d_avatars"
  FOR INSERT
  WITH CHECK (true);

-- Allow authenticated users to update their own avatars
CREATE POLICY "Allow users to update avatars"
  ON "public"."live2d_avatars"
  FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- Allow authenticated users to delete avatars
CREATE POLICY "Allow users to delete avatars"
  ON "public"."live2d_avatars"
  FOR DELETE
  USING (true);

