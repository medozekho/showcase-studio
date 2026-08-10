import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  console.warn(
    'Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY — set these in Vercel (or .env.local for local testing).'
  )
}

export const supabase = createClient(url, anonKey)

// ---- Everything below calls Supabase directly — no server / Edge
// Functions / CLI needed. Security is enforced by the functions and
// Row Level Security policies defined in supabase-setup.sql. ----

export const api = {
  async signUp(email, password, displayName) {
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) throw error
    const { error: profileErr } = await supabase.from('profiles').insert({
      id: data.user.id,
      display_name: displayName,
      role: 'shop_owner', // first-ever user should be manually promoted to
                           // 'owner' afterwards in the Supabase Table Editor
    })
    if (profileErr) throw profileErr
    return data
  },

  async login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error

    // Single-active-session enforcement: overwrite any existing session row
    // for this user, which invalidates whatever device was logged in before.
    const sessionToken = crypto.randomUUID()
    await supabase.from('active_sessions').upsert({
      user_id: data.user.id,
      current_session_token: sessionToken,
      last_login_at: new Date().toISOString(),
    })

    return { user: data.user, sessionToken }
  },

  async checkSession(userId, sessionToken) {
    const { data } = await supabase
      .from('active_sessions')
      .select('current_session_token')
      .eq('user_id', userId)
      .single()
    return data?.current_session_token === sessionToken
  },

  async getMyProfile() {
    const { data: auth } = await supabase.auth.getUser()
    if (!auth?.user) return null
    const { data } = await supabase.from('profiles').select('*').eq('id', auth.user.id).single()
    return data
  },

  async createInvite(roleToGrant, parentShopOwnerId = null) {
    const token = crypto.randomUUID().replace(/-/g, '')
    const { data: auth } = await supabase.auth.getUser()
    const { error } = await supabase.from('invites').insert({
      token,
      created_by: auth.user.id,
      role_to_grant: roleToGrant,
      parent_shop_owner_id: parentShopOwnerId,
    })
    if (error) throw error
    return `${window.location.origin}/invite/${token}`
  },

  async redeemInvite(token, email, password, displayName) {
    const { data: invite, error: inviteErr } = await supabase
      .from('invites')
      .select('*')
      .eq('token', token)
      .eq('used', false)
      .gt('expires_at', new Date().toISOString())
      .single()
    if (inviteErr || !invite) throw new Error('Invite link is invalid, expired, or already used')

    const { data: signUp, error: signUpErr } = await supabase.auth.signUp({ email, password })
    if (signUpErr) throw signUpErr

    await supabase.from('profiles').insert({
      id: signUp.user.id,
      display_name: displayName,
      role: invite.role_to_grant,
      parent_shop_owner_id: invite.parent_shop_owner_id,
    })

    await supabase.from('invites').update({ used: true, used_at: new Date().toISOString() }).eq('token', token)
    return signUp.user
  },

  async submitPayment(userId, planId, utr) {
    const { data: plan } = await supabase.from('plans').select('price_inr').eq('id', planId).single()
    if (!plan) throw new Error('Plan not found')
    const { error } = await supabase.from('payments').insert({
      user_id: userId,
      plan_id: planId,
      expected_amount_inr: plan.price_inr,
      utr,
    })
    if (error) {
      if (error.message.includes('duplicate')) throw new Error('This UTR has already been submitted')
      throw error
    }
  },

  reviewPayment: (paymentId, decision) =>
    supabase.rpc(decision === 'approve' ? 'approve_payment' : 'reject_payment', { p_payment_id: paymentId }),

  setUserStatus: (userId, status) => supabase.rpc('set_user_status', { p_user_id: userId, p_status: status }),

  deductCredit: (userId) => supabase.rpc('deduct_credit', { p_user_id: userId }),

  allocateCreditsToWorker: (workerId, amount) =>
    supabase.rpc('allocate_credits_to_worker', { p_worker_id: workerId, p_amount: amount }),

  // ---- Real image upload (Supabase Storage) ----
  async uploadImage(userId, file) {
    const ext = file.name.split('.').pop();
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from('showcase-images').upload(path, file);
    if (error) throw error;
    const { data } = supabase.storage.from('showcase-images').getPublicUrl(path);
    return data.publicUrl;
  },

  // ---- Session persistence: check if a Supabase session already exists
  // (e.g. after a page refresh) instead of always starting at Login ----
  async getExistingSession() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return null;
    const profile = await this.getMyProfile();
    return { user: data.session.user, profile };
  },
}
