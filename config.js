/* Public settings. These are safe to publish: the anon key only works together with
   the database's row-level security, and the VAPID key is the public half. */
window.HOMEBASE_CONFIG = {
  supabaseUrl: "https://ewpdcgafdhithbdvjfcy.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV3cGRjZ2FmZGhpdGhiZHZqZmN5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNTI4MzMsImV4cCI6MjExMTkyODgzM30.uK1lkoRJD3CZaQoflfgPpKb4zdisLuBR0TGNHC2gm98",
  vapidPublicKey: "",
  aiEnabled: false,
  coparentOpen: false,   // true offers Co-parenting to everyone who signs up; until then only through the ?coparent link
};
