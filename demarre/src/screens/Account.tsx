import { useState, useSyncExternalStore, useEffect } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { getSyncStatus, onSyncStatus, syncNow } from '../lib/sync';
import { useStore } from '../store';

export const useAuthSession = () => {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
};

export default function Account() {
  const session = useAuthSession();
  const status = useSyncExternalStore(onSyncStatus, getSyncStatus);
  const pending = useStore((s) => Object.keys(s.outbox).length + (s.settings_dirty ? 1 : 0));
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  if (!supabase) {
    return (
      <div className="card">
        <h2>Sauvegarde</h2>
        <p className="muted small">Supabase n’est pas configuré (variables VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY). Tes données restent sur ce téléphone uniquement. Voir SETUP.md.</p>
      </div>
    );
  }
  const sb = supabase;

  const send = async () => {
    setBusy(true); setMsg('');
    const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) return setMsg(error.message);
    setStep('code');
    setMsg('Email envoyé. Sur iPhone : dans Mail, appuie longuement sur le lien → « Copier le lien », puis colle-le ici. (Dans un navigateur, tu peux aussi simplement cliquer le lien.)');
  };

  const verify = async () => {
    setBusy(true); setMsg('');
    const input = code.trim();
    // Lien de l'email collé tel quel : on en extrait le jeton (…/verify?token=…&type=magiclink).
    const link = input.match(/[?&]token=([^&\s]+)/);
    const linkType = input.match(/[?&]type=([a-z_]+)/)?.[1];
    const { error } = link
      ? await sb.auth.verifyOtp({ token_hash: decodeURIComponent(link[1]), type: linkType === 'signup' ? 'signup' : 'magiclink' })
      : await sb.auth.verifyOtp({ email: email.trim(), token: input, type: 'email' });
    setBusy(false);
    if (error) setMsg(error.message);
  };

  const statusText = {
    off: 'désactivée',
    idle: status.at ? `à jour (${new Date(status.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })})` : 'en attente',
    syncing: 'synchronisation…',
    error: `erreur : ${status.error}`,
    offline: 'hors ligne — les modifs seront envoyées au retour du réseau',
  }[status.state];

  if (session) {
    return (
      <div className="card">
        <h2>Sauvegarde</h2>
        <p className="small">Connecté : <strong>{session.user.email}</strong></p>
        <p className="small muted">Synchro {statusText}{pending ? ` · ${pending} modif(s) en attente` : ''}</p>
        <div className="row">
          <button className="btn small" onClick={() => void syncNow()}>Synchroniser</button>
          <button className="btn ghost small" onClick={() => void sb.auth.signOut()}>Déconnexion</button>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>Sauvegarde</h2>
      <p className="small muted">Connecte-toi pour sauvegarder dans Supabase. Sans connexion, tout reste sur ce téléphone.</p>
      {step === 'email' ? (
        <>
          <input type="email" autoComplete="email" inputMode="email" placeholder="ton@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn primary" disabled={busy || !email.includes('@')} onClick={() => void send()}>Recevoir le lien / code</button>
        </>
      ) : (
        <>
          <input autoComplete="one-time-code" placeholder="Colle le lien de l’email (ou le code)" value={code} onChange={(e) => setCode(e.target.value)} />
          <div className="row">
            <button className="btn primary grow" disabled={busy || code.trim().length < 6} onClick={() => void verify()}>Valider</button>
            <button className="btn ghost" onClick={() => setStep('email')}>Retour</button>
          </div>
        </>
      )}
      {msg && <p className="small muted">{msg}</p>}
    </div>
  );
}
