const SUPABASE_URL = "https://zxytnliyvbffvjwdatuk.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_EzwfZjLPzWd2hS5aRaIj7Q_mGpLw3hh";

const { createClient } = supabase;

const db = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
window.db = db;

console.log("LaundryDesk Supabase connected!");