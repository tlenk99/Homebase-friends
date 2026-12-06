/* Public settings. These are safe to publish: the anon key only works together with
   the database's row-level security, and the VAPID key is the public half. */
window.HOMEBASE_CONFIG = {
  supabaseUrl: "https://ewpdcgafdhithbdvjfcy.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV3cGRjZ2FmZGhpdGhiZHZqZmN5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNTI4MzMsImV4cCI6MjExMTkyODgzM30.uK1lkoRJD3CZaQoflfgPpKb4zdisLuBR0TGNHC2gm98",
  vapidPublicKey: "",
  aiEnabled: false,
  // Google sign-in for the optional "Find in my Gmail" (public client ID; the app is in Google's test mode)
  googleClientId: "1086796090735-vf6iq0iotg6uc1iubpef6ipd9p48qdn1.apps.googleusercontent.com",
};
