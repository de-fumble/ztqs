/* ZAO The Quick Solution Ltd — Shared Browser Supabase Client */
/* Public client credentials ONLY (never embed service_role or secret keys here). */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://plrvomwufdebmnzhkuvz.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBscnZvbXd1ZmRlYm1uemhrdXZ6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyMDI2NDIsImV4cCI6MjExMzc3ODY0Mn0.hAY0FLlcP-2Ec5KQFIY2yNxv0clEPLzqUlHDGoPncz0';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_Z-IIO7LqpGnB0R98gl5hkg_SvPH5DNu';

  const sdk = window.supabase;
  if (!sdk || typeof sdk.createClient !== 'function') {
    console.error('[ZAO Supabase] @supabase/supabase-js SDK failed to load.');
    window.ZAO_SUPABASE = {
      url: SUPABASE_URL,
      anonKey: SUPABASE_ANON_KEY,
      publishableKey: SUPABASE_PUBLISHABLE_KEY,
      client: null,
      error: 'Supabase SDK not loaded'
    };
    return;
  }

  const client = sdk.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  window.ZAO_SUPABASE = {
    url: SUPABASE_URL,
    anonKey: SUPABASE_ANON_KEY,
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    client
  };
})();
