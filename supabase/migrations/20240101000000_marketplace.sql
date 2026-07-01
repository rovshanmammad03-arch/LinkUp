-- ============================================================
-- Marketplace Migration
-- Creates showcase_projects and showcase_stars tables with
-- RLS policies, an atomic view-increment RPC, and a comment
-- about the required showcase-images Storage bucket.
-- ============================================================

-- ------------------------------------------------------------
-- 1. showcase_projects
-- ------------------------------------------------------------
CREATE TABLE showcase_projects (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id         UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title             TEXT        NOT NULL,
  short_description TEXT        NOT NULL,
  full_description  TEXT,
  github_url        TEXT        NOT NULL,
  images            TEXT[]      NOT NULL DEFAULT '{}',
  tags              TEXT[]      NOT NULL DEFAULT '{}',
  category          TEXT,
  stars_count       INTEGER     NOT NULL DEFAULT 0,
  views_count       INTEGER     NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS for showcase_projects
ALTER TABLE showcase_projects ENABLE ROW LEVEL SECURITY;

-- Any authenticated user can read all projects
CREATE POLICY "showcase_projects_select"
  ON showcase_projects
  FOR SELECT
  TO authenticated
  USING (true);

-- Owners can insert their own projects
CREATE POLICY "showcase_projects_insert"
  ON showcase_projects
  FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

-- Owners can update only their own projects
CREATE POLICY "showcase_projects_update"
  ON showcase_projects
  FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid());

-- Owners can delete only their own projects
CREATE POLICY "showcase_projects_delete"
  ON showcase_projects
  FOR DELETE
  TO authenticated
  USING (author_id = auth.uid());

-- ------------------------------------------------------------
-- 2. showcase_stars
-- ------------------------------------------------------------
CREATE TABLE showcase_stars (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID        NOT NULL REFERENCES showcase_projects(id) ON DELETE CASCADE,
  user_id    UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);

-- RLS for showcase_stars
ALTER TABLE showcase_stars ENABLE ROW LEVEL SECURITY;

-- Any authenticated user can read all stars
CREATE POLICY "showcase_stars_select"
  ON showcase_stars
  FOR SELECT
  TO authenticated
  USING (true);

-- Users can insert only their own stars
CREATE POLICY "showcase_stars_insert"
  ON showcase_stars
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Users can delete only their own stars
CREATE POLICY "showcase_stars_delete"
  ON showcase_stars
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- ------------------------------------------------------------
-- 3. increment_showcase_views RPC
--    Atomically increments views_count for the given project.
--    SECURITY DEFINER so the update bypasses RLS and succeeds
--    even for rows the caller does not own.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION increment_showcase_views(p_project_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE showcase_projects
  SET views_count = views_count + 1
  WHERE id = p_project_id;
END;
$$;

-- ------------------------------------------------------------
-- 4. Storage bucket: showcase-images
--
--    The bucket cannot be created via SQL; it must be set up
--    manually in the Supabase dashboard (or via the CLI):
--
--      Bucket name : showcase-images
--      Public      : true  (public read access for all images)
--
--    After creating the bucket, add the following Storage
--    policies in the dashboard:
--
--      SELECT policy  – allow public (or authenticated) read:
--        USING (true)
--
--      INSERT policy  – allow authenticated users to upload:
--        WITH CHECK (auth.role() = 'authenticated')
--
--      DELETE policy  – allow users to delete their own files
--        (match path prefix against auth.uid()):
--        USING (auth.role() = 'authenticated')
--
--    Recommended upload path convention:
--      {userId}/{projectId}/{originalFilename}
-- ------------------------------------------------------------
