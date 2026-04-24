const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function check() {
  const { data: sessions } = await supabase.from('upload_sessions').select('*');
  console.log('Sessions:', sessions.length);
  for (const session of sessions) {
    const { data: prods } = await supabase.from('products').select('*').eq('upload_session_id', session.id);
    console.log(`Session ${session.id} has ${prods.length} products (expected ${session.total_images})`);
  }
}
check();
