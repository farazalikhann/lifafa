-- ============================================================================
-- Lifafa — 0024: each design's background music, set by the admin
--
-- Run after 0022 (template_settings). Safe to run again: the column is added,
-- and the starting music written, only the first time, when the column is
-- not there yet. A second run changes nothing, so it never undoes what the
-- admin has chosen since.
--
-- template_settings.bgm_track_id: the track a design plays softly after the
-- guest taps the cover, by its id in lib/bgm.ts (royal-shehnai, soft-sitar,
-- santoor-morning, flute-calm, piano-romance, nikah-instrumental, dhol-light,
-- festive-shubh); null for none. Set per design in /admin/cards.
--
-- Which card plays it: every new card starts on its design's music
-- (card_config.bgm = 'design'); a host can pick a library track or Off in
-- step 3, and a song of the card's own still comes first. Cards made before
-- this keep what they had. A track whose file is not on the site plays
-- nowhere. None of that is in the database beyond this column.
--
-- Before this runs, the site gives each design the same starting music this
-- writes (BGM_STARTING_DEFAULTS in lib/bgm.ts), so running it changes nothing
-- a guest hears. Sheesh Mahal, Midnight Lantern and Gurdwara Ivory start with
-- none.
--
-- THE SECURITY SHAPE is 0022's and is unchanged: RLS enabled and FORCEd with
-- no policies, nothing granted to anon or authenticated. Only the server
-- reads or writes it.
-- ============================================================================

do $$
begin
  if to_regclass('public.template_settings') is null then
    raise exception '0024 needs template_settings: run 0022_template_settings.sql first.';
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'template_settings'
      and column_name = 'bgm_track_id'
  ) then
    alter table public.template_settings
      add column bgm_track_id text
      constraint template_settings_bgm_track_id_check
      check (bgm_track_id is null or bgm_track_id ~ '^[a-z0-9][a-z0-9-]{0,39}$');

    -- The starting music, on the designs' rows: added where a design has no
    -- row yet (unranked and untagged, which the gallery reads exactly as no
    -- row), set where it has one.
    insert into public.template_settings (template_id, bgm_track_id)
    values
      ('emerald-shahi',     'royal-shehnai'),
      ('shahi-darwaza',     'royal-shehnai'),
      ('mulmul',            'soft-sitar'),
      ('gulab-mahal',       'soft-sitar'),
      ('dak-ghar',          'santoor-morning'),
      ('nikah-blush',       'nikah-instrumental'),
      ('kesri-anand-karaj', 'dhol-light'),
      ('shubh-vivah-ivory', 'festive-shubh'),
      ('maroon-royal',      'festive-shubh'),
      ('ivory-chapel',      'piano-romance'),
      ('classic',           'piano-romance'),
      ('bodhi-ivory',       'flute-calm'),
      ('lotus-blush',       'flute-calm')
    on conflict (template_id) do update
      set bgm_track_id = excluded.bgm_track_id;
  end if;
end
$$;
