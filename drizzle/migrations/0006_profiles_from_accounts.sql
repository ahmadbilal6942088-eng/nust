CREATE OR REPLACE FUNCTION public.handle_new_user_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'),''), NULLIF(trim(NEW.raw_user_meta_data->>'name'),''), split_part(NEW.email,'@',1), ''))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS on_auth_user_profile ON auth.users;
CREATE TRIGGER on_auth_user_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();
INSERT INTO public.profiles (id, full_name)
SELECT u.id, COALESCE(NULLIF(trim(u.raw_user_meta_data->>'full_name'),''), NULLIF(trim(u.raw_user_meta_data->>'name'),''), split_part(u.email,'@',1), '')
FROM auth.users u ON CONFLICT (id) DO NOTHING;
UPDATE public.profiles p SET full_name = COALESCE(NULLIF(trim(u.raw_user_meta_data->>'full_name'),''), NULLIF(trim(u.raw_user_meta_data->>'name'),''), p.full_name)
FROM auth.users u WHERE u.id = p.id AND trim(p.full_name) = '';