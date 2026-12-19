update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
  || jsonb_build_object('academy_admin', true)
where email = 'mwauradairiesinfo@gmail.com';
