import { origin, publishableKey, storageKey } from './technical-config.mjs';

// No account creation/admission, hosted configuration, or redirect registration is performed by this source change.
// This dedicated callback never imports Commonplace's General_apps gate or copies its session.
export function createMechanismsConnection(createClient) {
  const client = createClient(origin, publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce', storageKey }
  });
  return Object.freeze({
    async finish(code) {
      if (code) {
        const result = await client.auth.exchangeCodeForSession(code);
        if (result.error) throw new Error('MECHANISMS_SIGN_IN_FAILED');
      }
      const result = await client.auth.getUser();
      const user = result.data?.user;
      if (result.error || !user?.id || user.is_anonymous || !user.email_confirmed_at)
        throw new Error('MECHANISMS_SIGN_IN_REQUIRED');
      // Verification is authentication only. Required server policies decide collection access.
      return true;
    },
    async signIn(callback) {
      const here = new URL(callback);
      if (here.protocol !== 'https:' && !(here.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(here.hostname)))
        throw new Error('MECHANISMS_CALLBACK_INVALID');
      here.search = ''; here.hash = '';
      const result = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here.href } });
      if (result.error) throw new Error('MECHANISMS_SIGN_IN_FAILED');
    },
    async signOut() {
      const result = await client.auth.signOut({ scope: 'local' });
      if (result.error) throw new Error('MECHANISMS_SIGN_OUT_UNCONFIRMED');
      const check = await client.auth.getSession();
      if (check.error || check.data?.session) throw new Error('MECHANISMS_SIGN_OUT_UNCONFIRMED');
    }
  });
}

if (typeof document !== 'undefined') {
  const status = document.getElementById('status');
  const signin = document.getElementById('signin'), signout = document.getElementById('signout');
  const connection = createMechanismsConnection((...args) => window.supabase.createClient(...args));
  const address = new URL(location.href), code = address.searchParams.get('code');
  const hadError = address.searchParams.has('error') || address.hash.includes('error=');
  // Strip codes/errors before any further navigation. Never display or log the code.
  history.replaceState(null, '', address.pathname);
  connection.finish(hadError ? null : code).then(() => {
    status.textContent = 'Signed in. Return to Mechanisms to check collection access.';
    signout.hidden = false;
  }, () => {
    status.textContent = hadError ? 'Sign-in was canceled or could not finish. You can try again.' : 'Sign in with your approved account to continue.';
  }).finally(() => { signin.disabled = false; });
  signin.onclick = async () => {
    signin.disabled = true;
    try { await connection.signIn(new URL('./technical-connect.html', location.href).href); }
    catch { status.textContent = 'Sign-in could not start. Check your connection and try again.'; signin.disabled = false; }
  };
  signout.onclick = async () => {
    signout.disabled = true;
    try { await connection.signOut(); status.textContent = 'Signed out of Mechanisms. Your drafts are retained.'; signout.hidden = true; }
    catch { status.textContent = 'Sign-out is not confirmed. Check your connection and retry.'; }
    finally { signout.disabled = false; }
  };
}
