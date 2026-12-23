
CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

-- profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  theme text NOT NULL DEFAULT 'dark' CHECK (theme IN ('dark','light')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own profile read" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));
CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- categories
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX categories_user_name_idx ON public.categories (user_id, lower(name));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own categories" ON public.categories FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- locations
CREATE TABLE public.locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  parent_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'box' CHECK (kind IN ('home','room','cabinet','closet','shelf','drawer','box')),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  last_opened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX locations_user_idx ON public.locations (user_id, name);
CREATE INDEX locations_parent_idx ON public.locations (parent_id);
CREATE INDEX locations_user_opened_idx ON public.locations (user_id, last_opened_at DESC NULLS LAST);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.locations TO authenticated;
GRANT ALL ON public.locations TO service_role;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own locations" ON public.locations FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER locations_touch BEFORE UPDATE ON public.locations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.check_location_parent() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE cur uuid; owner uuid; hops int := 0;
BEGIN
  IF NEW.parent_id IS NULL THEN RETURN NEW; END IF;
  IF NEW.parent_id = NEW.id THEN RAISE EXCEPTION 'A location cannot be inside itself' USING ERRCODE = '23514'; END IF;
  SELECT user_id INTO owner FROM public.locations WHERE id = NEW.parent_id;
  IF owner IS NULL OR owner <> NEW.user_id THEN RAISE EXCEPTION 'Parent location not found' USING ERRCODE = '23503'; END IF;
  cur := NEW.parent_id;
  WHILE cur IS NOT NULL LOOP
    IF cur = NEW.id THEN RAISE EXCEPTION 'A location cannot be moved inside one of its own sub-locations' USING ERRCODE = '23514'; END IF;
    hops := hops + 1;
    IF hops > 64 THEN RAISE EXCEPTION 'Locations are nested too deeply' USING ERRCODE = '23514'; END IF;
    SELECT parent_id INTO cur FROM public.locations WHERE id = cur;
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER locations_check_parent BEFORE INSERT OR UPDATE OF parent_id ON public.locations FOR EACH ROW EXECUTE FUNCTION public.check_location_parent();

-- qr codes
CREATE TABLE public.qr_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  location_id uuid NOT NULL UNIQUE REFERENCES public.locations(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  regenerated_at timestamptz
);
CREATE INDEX qr_codes_user_idx ON public.qr_codes (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.qr_codes TO authenticated;
GRANT ALL ON public.qr_codes TO service_role;
ALTER TABLE public.qr_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own qr codes" ON public.qr_codes FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.create_location_qr() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  INSERT INTO public.qr_codes (user_id, location_id) VALUES (NEW.user_id, NEW.id);
  RETURN NEW;
END $$;
CREATE TRIGGER locations_create_qr AFTER INSERT ON public.locations FOR EACH ROW EXECUTE FUNCTION public.create_location_qr();

-- items
CREATE TABLE public.items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 9999),
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  location_id uuid REFERENCES public.locations(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX items_user_created_idx ON public.items (user_id, created_at DESC, id);
CREATE INDEX items_location_idx ON public.items (location_id);
CREATE INDEX items_category_idx ON public.items (category_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.items TO authenticated;
GRANT ALL ON public.items TO service_role;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own items" ON public.items FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE TRIGGER items_touch BEFORE UPDATE ON public.items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.check_item_refs() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.location_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.locations WHERE id = NEW.location_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Storage location not found' USING ERRCODE = '23503';
  END IF;
  IF NEW.category_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.categories WHERE id = NEW.category_id AND user_id = NEW.user_id) THEN
    RAISE EXCEPTION 'Category not found' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER items_check_refs BEFORE INSERT OR UPDATE OF location_id, category_id ON public.items FOR EACH ROW EXECUTE FUNCTION public.check_item_refs();

-- item photos
CREATE TABLE public.item_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  position integer NOT NULL DEFAULT 0,
  width integer NOT NULL DEFAULT 0,
  height integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX item_photos_item_idx ON public.item_photos (item_id, position, created_at);
CREATE INDEX item_photos_user_idx ON public.item_photos (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.item_photos TO authenticated;
GRANT ALL ON public.item_photos TO service_role;
ALTER TABLE public.item_photos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own item photos" ON public.item_photos FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.items i WHERE i.id = item_id AND i.user_id = (select auth.uid())));

-- tags
CREATE TABLE public.tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 30),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX tags_user_name_idx ON public.tags (user_id, lower(name));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tags TO authenticated;
GRANT ALL ON public.tags TO service_role;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own tags" ON public.tags FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.item_tags (
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  PRIMARY KEY (item_id, tag_id)
);
CREATE INDEX item_tags_tag_idx ON public.item_tags (tag_id);
CREATE INDEX item_tags_user_idx ON public.item_tags (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.item_tags TO authenticated;
GRANT ALL ON public.item_tags TO service_role;
ALTER TABLE public.item_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own item tags" ON public.item_tags FOR ALL TO authenticated USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.items i WHERE i.id = item_id AND i.user_id = (select auth.uid()))
    AND EXISTS (SELECT 1 FROM public.tags t WHERE t.id = tag_id AND t.user_id = (select auth.uid())));

-- favorites
CREATE TABLE public.favorites (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  item_id uuid NOT NULL REFERENCES public.items(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);
CREATE INDEX favorites_item_idx ON public.favorites (item_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.favorites TO authenticated;
GRANT ALL ON public.favorites TO service_role;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own favorites" ON public.favorites FOR ALL TO authenticated USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.items i WHERE i.id = item_id AND i.user_id = (select auth.uid())));

-- helpers that run as the caller (row-level security applies)
CREATE OR REPLACE FUNCTION public.location_subtree(p_id uuid) RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH RECURSIVE sub AS (
    SELECT id FROM public.locations WHERE id = p_id
    UNION ALL
    SELECT l.id FROM public.locations l JOIN sub ON l.parent_id = sub.id
  ) SELECT id FROM sub
$$;

CREATE OR REPLACE FUNCTION public.search_item_ids(q text) RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH p AS (SELECT '%' || replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%' AS pat)
  SELECT i.id FROM public.items i CROSS JOIN p
  LEFT JOIN public.categories c ON c.id = i.category_id
  WHERE i.user_id = (select auth.uid()) AND btrim(q) <> '' AND (
    i.name ILIKE p.pat OR i.description ILIKE p.pat OR c.name ILIKE p.pat
    OR EXISTS (SELECT 1 FROM public.item_tags it JOIN public.tags t ON t.id = it.tag_id WHERE it.item_id = i.id AND t.name ILIKE p.pat)
    OR EXISTS (
      WITH RECURSIVE anc AS (
        SELECT l.id, l.parent_id, l.name FROM public.locations l WHERE l.id = i.location_id
        UNION ALL
        SELECT l.id, l.parent_id, l.name FROM public.locations l JOIN anc ON l.id = anc.parent_id
      ) SELECT 1 FROM anc WHERE anc.name ILIKE p.pat)
  )
  ORDER BY (i.name ILIKE p.pat) DESC, lower(i.name), i.id
  LIMIT 60
$$;

CREATE OR REPLACE FUNCTION public.location_item_counts() RETURNS TABLE (location_id uuid, item_count bigint) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT i.location_id, count(*) FROM public.items i WHERE i.user_id = (select auth.uid()) AND i.location_id IS NOT NULL GROUP BY i.location_id
$$;

CREATE OR REPLACE FUNCTION public.category_item_counts() RETURNS TABLE (category_id uuid, item_count bigint) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT i.category_id, count(*) FROM public.items i WHERE i.user_id = (select auth.uid()) GROUP BY i.category_id
$$;

-- Removes a location. 'keep' moves its items and sub-locations up to its parent; 'delete' removes everything inside it.
CREATE OR REPLACE FUNCTION public.delete_location(p_id uuid, p_mode text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_parent uuid; v_found boolean;
BEGIN
  SELECT true, parent_id INTO v_found, v_parent FROM public.locations WHERE id = p_id AND user_id = (select auth.uid());
  IF v_found IS NULL THEN RAISE EXCEPTION 'Location not found' USING ERRCODE = 'P0002'; END IF;
  IF p_mode = 'delete' THEN
    DELETE FROM public.items WHERE location_id IN (SELECT public.location_subtree(p_id));
    DELETE FROM public.locations WHERE id IN (SELECT public.location_subtree(p_id));
  ELSIF p_mode = 'keep' THEN
    UPDATE public.items SET location_id = v_parent WHERE location_id = p_id;
    UPDATE public.locations SET parent_id = v_parent WHERE parent_id = p_id;
    DELETE FROM public.locations WHERE id = p_id;
  ELSE
    RAISE EXCEPTION 'Unknown mode' USING ERRCODE = '22023';
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.location_subtree(uuid), public.search_item_ids(text), public.location_item_counts(), public.category_item_counts(), public.delete_location(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.location_subtree(uuid), public.search_item_ids(text), public.location_item_counts(), public.category_item_counts(), public.delete_location(uuid, text) TO authenticated, service_role;

-- new accounts get a profile and a starting set of categories
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data ->> 'display_name', ''), 60))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.categories (user_id, name)
  SELECT NEW.id, n FROM unnest(ARRAY['Electronics','Clothing','Documents','Tools','Kitchen','Books','Keepsakes','Other']) AS n
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
