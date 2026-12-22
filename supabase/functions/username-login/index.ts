import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4'

// Signs someone in with a username without ever telling the browser which
// email belongs to that username. Deploy with --no-verify-jwt, because people
// calling this are not signed in yet.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// The same message for a wrong username and a wrong password.
const INVALID_LOGIN = 'Incorrect username or password.'

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const { username, password } = await request.json()
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return response({ error: INVALID_LOGIN })
    }

    const url = Deno.env.get('SUPABASE_URL')!
    const options = { auth: { persistSession: false, autoRefreshToken: false } }
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options)
    const { data, error: lookupError } = await admin.rpc('get_profile_email_by_username', { username_input: username.trim() })
    if (lookupError) throw lookupError

    const email = data?.[0]?.email
    if (!email) return response({ error: INVALID_LOGIN })

    const publicClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, options)
    const { data: login, error } = await publicClient.auth.signInWithPassword({ email, password })
    if (error || !login.session) return response({ error: INVALID_LOGIN })

    return response({ access_token: login.session.access_token, refresh_token: login.session.refresh_token })
  } catch (error) {
    console.error(error)
    return response({ error: 'Unable to sign in right now. Try your email instead.' }, 500)
  }
})
