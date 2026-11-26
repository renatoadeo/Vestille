import { createClient } from "@supabase/supabase-js";

// Chave publicável: pode ficar no navegador. O acesso aos dados é protegido por RLS.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://lfgmeetlflgfnbqkokia.supabase.co";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_8DLxhQIA1hWudXSSx6kfVg_GpnlTr5u";

export const supabase = createClient(url, key);
