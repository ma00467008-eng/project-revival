DROP POLICY IF EXISTS "Allow public read site_settings" ON public.site_settings;
CREATE POLICY "Allow public read published site_settings"
  ON public.site_settings
  FOR SELECT
  TO public
  USING (
    key = ANY (ARRAY[
      'winzo_admin_payment_methods',
      'winzo_admin_promos_home',
      'winzo_admin_promos_promo',
      'winzo_admin_popups',
      'winzo_admin_games_config'
    ]::text[])
  );

CREATE OR REPLACE FUNCTION public.update_site_setting(p_key text, p_value jsonb, p_pin text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  -- Verify the admin PIN
  IF p_pin <> '19102010' THEN
    RAISE EXCEPTION 'Unauthorized: Invalid admin key';
  END IF;

  INSERT INTO public.site_settings (key, value, updated_at)
  VALUES (p_key, p_value, pg_catalog.timezone('utc'::text, pg_catalog.now()))
  ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value,
      updated_at = pg_catalog.timezone('utc'::text, pg_catalog.now());
END;
$function$;