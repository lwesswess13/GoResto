-- =====================================================================
-- GoResto — Activation stricte du Row Level Security (RLS) Supabase
-- =====================================================================
-- Objectif :
--   Bloquer tout accès direct non autorisé via PostgREST / clé `anon` ou
--   `authenticated` de Supabase. Tout le trafic applicatif légitime passe
--   côté serveur via Prisma ORM (connexion PostgreSQL privilégiée).
--
--   Aucune politique permissive n'est créée pour `anon` ou `authenticated` :
--   par défaut avec RLS activé, PostgREST refuse toute lecture/écriture.
-- =====================================================================

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'organizations',
    'users',
    'wilayas',
    'communes',
    'restaurants',
    'restaurant_members',
    'restaurant_hours',
    'restaurant_closures',
    'restaurant_photos',
    'dining_areas',
    'dining_tables',
    'table_sessions',
    'menu_categories',
    'menu_items',
    'menu_item_variants',
    'modifier_groups',
    'modifier_options',
    'menu_item_modifier_groups',
    'ingredients',
    'menu_item_ingredients',
    'stock_movements',
    'stock_waste',
    'reservations',
    'service_slot_rules',
    'reservation_tables',
    'reviews',
    'table_orders',
    'order_items',
    'order_payments',
    'customer_trust',
    'daily_cash_registers',
    'loyalty_passes',
    'loyalty_history',
    'customers',
    'guest_profiles',
    'promo_slots',
    'point_transactions',
    'promotions',
    'realtime_events',
    'waitlist_entries',
    'reports',
    'audit_logs',
    'user_passports',
    'passport_stamps',
    'user_badges',
    'curated_lists',
    'curated_list_items',
    'secret_table_drops',
    'analytics_events',
    'search_aliases',
    'ai_improvement_reports',
    'bug_reports'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    END IF;
  END LOOP;
END $$;
