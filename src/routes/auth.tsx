import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { assets } from "@/components/site/brand-assets";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Acceso administrador — Tico DEVs" },
      { name: "description", content: "Inicio de sesión del panel privado de Tico DEVs." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Acceso administrador — Tico DEVs" },
      { property: "og:description", content: "Inicio de sesión del panel privado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/admin", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) navigate({ to: "/admin", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function signIn() {
    setBusy(true);
    setError(null);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (result.error) {
      setError("No se pudo iniciar sesión. Inténtalo de nuevo.");
      setBusy(false);
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/admin", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-stadium px-4">
      <div className="w-full max-w-sm rounded-2xl border border-gold/30 bg-card/90 p-8 text-center shadow-gold">
        <img src={assets.ticoLogo} alt="Tico DEVs" width={80} height={80} className="mx-auto h-20 w-20 rounded-full" />
        <h1 className="mt-4 font-display text-3xl font-bold uppercase">Panel privado</h1>
        <p className="mt-2 text-sm text-muted-foreground">Acceso exclusivo para la administración autorizada de Tico DEVs.</p>
        <button
          type="button"
          onClick={signIn}
          disabled={busy}
          className="mt-6 inline-flex w-full items-center justify-center gap-[10px] rounded-md border border-[#747775] bg-[#FFFFFF] px-3 py-2.5 text-sm font-medium text-[#1F1F1F] disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : (
            <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.470c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.090C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.950 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
          )}
          Continuar con Google
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        <Link to="/" className="mt-6 inline-block text-sm text-muted-foreground hover:text-gold">← Volver al inicio</Link>
      </div>
    </div>
  );
}
