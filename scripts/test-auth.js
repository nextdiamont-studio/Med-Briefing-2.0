import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL || 'https://pjbthsrnpytdaivchwqe.supabase.co'
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBqYnRoc3JucHl0ZGFpdmNod3FlIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2MjUxNzg0OSwiZXhwIjoyMDc4MDkzODQ5fQ.BB2Dw-kqMsSRtq77GwHROJV0JNayBgKlnQGovx45W2Q'
const anonKey = process.env.VITE_SUPABASE_ANON_KEY || serviceKey

const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
const client = createClient(url, anonKey)

const email = 'test+medbriefing@example.com'
const password = 'MedBriefing123!'

async function run() {
  console.log('Creating test user (if not exists)...')
  await admin.auth.admin.createUser({ email, password, email_confirm: true }).catch(() => {})

  console.log('Signing in...')
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error) {
    console.error('Login failed:', error.message)
    process.exit(1)
  }
  console.log('Login OK. User:', data.user?.email)
}

run().catch((e) => { console.error(e); process.exit(1) })