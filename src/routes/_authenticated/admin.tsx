import { Button } from "@/components/ui/button";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, LogOut, Loader2, Search, ShieldAlert, X, UserMinus, History, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { decisionErrorMessage } from "@/lib/application-schema";
import { computeEligibility, formatRemaining } from "@/lib/permanence";
import { assets } from "@/components/site/brand-assets";

type Tab = "solicitudes" | "proyectos" | "permanencia";
type StatusFilter = "todas" | "pendiente" | "aceptada" | "rechazada";

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab; q?: string; status?: StatusFilter; project?: string } => {
    const out: { tab?: Tab; q?: string; status?: StatusFilter; project?: string } = {};
    if (["solicitudes", "proyectos", "permanencia"].includes(String(s["tab"]))) out.tab = s["tab"] as Tab;
    if (typeof s["q"] === "string" && s["q"]) out.q = s["q"];
    if (["pendiente", "aceptada", "rechazada"].includes(String(s["status"]))) out.status = s["status"] as StatusFilter;
    if (typeof s["project"] === "string" && s["project"]) out.project = s["project"];
    return out;
  },
  head: () => ({
    meta: [
      { title: "Panel de administración — Tico DEVs" },
      { name: "description", content: "Panel privado de solicitudes." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Panel — Tico DEVs" },
      { property: "og:description", content: "Panel privado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

const fmt = (d: string | null | undefined) => (d ? new Date(d).toLocaleString("es-CR", { dateStyle: "medium", timeStyle: "short" }) : "—");

async function copyText(text: string, label = "Teléfono copiado") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(label);
  } catch {
    toast.error("No se pudo copiar. Cópialo manualmente: " + text);
  }
}

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "aceptada" ? "bg-success/15 text-success border-success/40"
    : status === "rechazada" ? "bg-destructive/15 text-destructive border-destructive/40"
    : "bg-gold-soft text-gold border-gold/40";
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${cls}`}>{status}</span>;
}

function useAdminData() {
  return useQuery({
    queryKey: ["admin-data"],
    queryFn: async () => {
      const [apps, mems, projects] = await Promise.all([
        supabase
          .from("applications")
          .select("*, application_projects(id, project_id, status, decided_at, projects(name)), application_events(id, action, project_id, created_at, projects(name))")
          .order("created_at", { ascending: false }),
        supabase.from("memberships").select("*, projects(name), participants(full_name, phone)").order("joined_at", { ascending: false }),
        supabase.from("projects").select("id, name").order("sort_order"),
      ]);
      const err = apps.error ?? mems.error ?? projects.error;
      if (err) throw new Error(err.message);
      return { apps: apps.data ?? [], memberships: mems.data ?? [], projects: projects.data ?? [] };
    },
  });
}

function AdminPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const role = useQuery({
    queryKey: ["my-admin-role"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return { isAdmin: false, email: "" };
      const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "admin");
      if (error) throw new Error(error.message);
      const { data: authorized, error: roleError } = await supabase.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      if (roleError) throw new Error(roleError.message);
      return { isAdmin: authorized === true && (data?.length ?? 0) > 0, email: u.user.email ?? "" };
    },
  });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (role.isPending) return <Centered><Loader2 className="h-8 w-8 animate-spin text-gold" /></Centered>;
  if (role.isError) return <Centered><p>No se pudo verificar tu acceso. <Button variant="plain" className="text-gold underline" onClick={() => role.refetch()}>Reintentar</Button></p></Centered>;
  if (!role.data.isAdmin) {
    return (
      <Centered>
        <div className="max-w-md rounded-xl border border-destructive/40 bg-card p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
          <h1 className="mt-3 font-display text-2xl font-bold uppercase">Sin acceso</h1>
          <p className="mt-2 text-sm text-muted-foreground">La cuenta {role.data.email} no está autorizada para el panel de administración.</p>
          <div className="mt-5 flex justify-center gap-3">
            <Button variant="plain" onClick={signOut} className="rounded-md border border-border px-4 py-2 text-sm">Cerrar sesión</Button>
            <Link to="/" className="rounded-md bg-gold-gradient px-4 py-2 text-sm font-semibold text-primary-foreground">Ir al inicio</Link>
          </div>
        </div>
      </Centered>
    );
  }
  return <Dashboard email={role.data.email} onSignOut={signOut} />;
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center bg-stadium px-4">{children}</div>;
}

function Dashboard({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const raw = Route.useSearch();
  const search = { tab: raw.tab ?? "solicitudes", q: raw.q ?? "", status: raw.status ?? "todas", project: raw.project ?? "" } as const;
  const nav = Route.useNavigate();
  const data = useAdminData();
  const set = (patch: Partial<{ tab: Tab; q: string; status: StatusFilter; project: string }>) =>
    nav({
      to: ".",
      search: (prev) => {
        const next = { ...prev, ...patch };
        if (!next.q) delete next.q;
        if (!next.project) delete next.project;
        if (next.status === "todas") delete next.status;
        if (next.tab === "solicitudes") delete next.tab;
        return next;
      },
      replace: true,
    });

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-charcoal/80">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <img src={assets.ticoLogo} alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-full" />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold uppercase">Panel Tico <span className="text-gold">DEVs</span></p>
              <p className="truncate text-xs text-muted-foreground">{email}</p>
            </div>
          </Link>
          <Button variant="plain" onClick={onSignOut} className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:border-gold">
            <LogOut className="h-4 w-4" /> Salir
          </Button>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6" aria-label="Secciones del panel">
          {(["solicitudes", "proyectos", "permanencia"] as Tab[]).map((t) => (
            <Button variant="plain" key={t} onClick={() => set({ tab: t })} className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium capitalize ${search.tab === t ? "border-gold text-gold" : "border-transparent text-muted-foreground"}`}>
              {t === "proyectos" ? "Miembros por proyecto" : t}
            </Button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {data.isPending ? (
          <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-gold" /></div>
        ) : data.isError ? (
          <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center">
            <p>No se pudieron cargar los datos. Revisa tu conexión.</p>
            <Button variant="plain" onClick={() => data.refetch()} className="mt-3 inline-flex items-center gap-1.5 text-gold"><RefreshCw className="h-4 w-4" /> Reintentar</Button>
          </div>
        ) : search.tab === "solicitudes" ? (
          <Applications data={data.data} search={search} set={set} />
        ) : search.tab === "proyectos" ? (
          <ProjectMembers data={data.data} />
        ) : (
          <Permanence data={data.data} />
        )}
      </main>
    </div>
  );
}

type AdminData = NonNullable<ReturnType<typeof useAdminData>["data"]>;

function Applications({ data, search, set }: { data: AdminData; search: { q: string; status: StatusFilter; project: string }; set: (p: Partial<{ q: string; status: StatusFilter; project: string }>) => void }) {
  const [q, setQ] = useState(search.q);
  const counts = useMemo(() => ({
    pendiente: data.apps.filter((a) => a.status === "pendiente").length,
    aceptada: data.apps.filter((a) => a.status === "aceptada").length,
    rechazada: data.apps.filter((a) => a.status === "rechazada").length,
  }), [data.apps]);

  const filtered = data.apps.filter((a) => {
    if (search.status !== "todas" && a.status !== search.status) return false;
    if (search.project && !a.application_projects.some((p) => p.project_id === search.project)) return false;
    const term = search.q.trim().toLowerCase();
    if (term) {
      const hay = `${a.full_name} ${a.phone} ${a.experience} ${a.comments ?? ""}`.toLowerCase();
      if (!hay.includes(term)) return false;
    }
    return true;
  });

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        {(["pendiente", "aceptada", "rechazada"] as const).map((s) => (
          <Button variant="plain" key={s} onClick={() => set({ status: search.status === s ? "todas" : s })} className={`rounded-lg border p-4 text-left ${search.status === s ? "border-gold bg-gold-soft" : "border-border bg-card"}`}>
            <p className="text-2xl font-bold">{counts[s]}</p>
            <p className="text-xs capitalize text-muted-foreground">{s === "pendiente" ? "Pendientes" : s === "aceptada" ? "Aceptadas" : "Rechazadas"}</p>
          </Button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_180px_220px]">
        <form onSubmit={(e) => { e.preventDefault(); set({ q }); }} className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input aria-label="Buscar" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => set({ q })} placeholder="Buscar por nombre, teléfono o texto" className="w-full rounded-md border border-input bg-charcoal py-2 pl-9 pr-3 text-sm" />
        </form>
        <select aria-label="Estado" value={search.status} onChange={(e) => set({ status: e.target.value as StatusFilter })} className="rounded-md border border-input bg-charcoal px-3 py-2 text-sm">
          <option value="todas">Todos los estados</option>
          <option value="pendiente">Pendiente</option>
          <option value="aceptada">Aceptada</option>
          <option value="rechazada">Rechazada</option>
        </select>
        <select aria-label="Proyecto" value={search.project} onChange={(e) => set({ project: e.target.value })} className="rounded-md border border-input bg-charcoal px-3 py-2 text-sm">
          <option value="">Todos los proyectos</option>
          {data.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      <div className="mt-6 space-y-4">
        {filtered.length === 0 && <p className="py-12 text-center text-muted-foreground">No hay solicitudes con estos filtros.</p>}
        {filtered.map((a) => <ApplicationCard key={a.id} app={a} memberships={data.memberships} />)}
      </div>
    </div>
  );
}

function ApplicationCard({ app, memberships }: { app: AdminData["apps"][number]; memberships: AdminData["memberships"] }) {
  const qc = useQueryClient();
  const [showHistory, setShowHistory] = useState(false);
  const mine = memberships.filter((m) => m.participant_id === app.participant_id);
  const elig = computeEligibility(mine);
  const decide = useMutation({
    mutationFn: async (v: { id: string; decision: "aceptada" | "rechazada" }) => {
      const { error } = await supabase.rpc("decide_application_project", { _application_project_id: v.id, _decision: v.decision });
      if (error) throw new Error(error.message);
    },
    onSuccess: (_d, v) => {
      toast.success(v.decision === "aceptada" ? "Solicitud aceptada; falta confirmar el ingreso real" : "Solicitud rechazada");
      qc.invalidateQueries({ queryKey: ["admin-data"] });
    },
    onError: (e) => {
      toast.error(decisionErrorMessage(e.message));
      qc.invalidateQueries({ queryKey: ["admin-data"] });
    },
  });

  return (
    <article className="rounded-xl border border-border bg-card p-5" data-testid="application-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold">{app.full_name}</h3>
          <p className="text-sm text-muted-foreground">{app.age} años · Recibida {fmt(app.created_at)}{app.decided_at ? ` · Decidida ${fmt(app.decided_at)}` : ""}</p>
        </div>
        <StatusBadge status={app.status} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-charcoal px-3 py-1.5 font-mono text-sm">{app.phone}</span>
        <Button variant="plain" onClick={() => copyText(app.phone)} className="inline-flex items-center gap-1.5 rounded-md border border-gold/40 px-3 py-1.5 text-sm text-gold hover:bg-gold-soft">
          <Copy className="h-3.5 w-3.5" /> Copiar teléfono
        </Button>
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Experiencia</dt><dd className="whitespace-pre-wrap break-words">{app.experience}</dd></div>
        <div><dt className="text-muted-foreground">Comentarios</dt><dd className="whitespace-pre-wrap break-words">{app.comments || "—"}</dd></div>
        {app.return_reason && <div className="sm:col-span-2"><dt className="text-muted-foreground">Motivo para recuperar la confianza</dt><dd className="whitespace-pre-wrap break-words">{app.return_reason}</dd></div>}
      </dl>

      <div className={`mt-4 rounded-md border p-3 text-sm ${elig.eligible ? "border-success/40 bg-success/10" : "border-gold/40 bg-gold-soft"}`}>
        {elig.returnRemainingMs > 0 ? <p>Tras expulsión: podrá solicitar reingreso el <strong>{fmt(elig.returnAt?.toISOString())}</strong> · {formatRemaining(elig.returnRemainingMs)}.</p> : elig.pendingEntry ? <p>Incorporación aceptada sin ingreso real confirmado; los 15 días aún no empiezan.</p> : elig.eligible ? (
          <p>✓ Cumple la regla de 15 días: puede ingresar a un proyecto.</p>
        ) : (
          <p>⏳ Último ingreso {fmt(elig.lastJoinedAt?.toISOString())}. Podrá ingresar a otro proyecto el <strong>{fmt(elig.eligibleAt?.toISOString())}</strong> ({formatRemaining(elig.remainingMs)}).</p>
        )}
      </div>

      <ul className="mt-4 space-y-2">
        {app.application_projects.map((ap) => {
          const name = ap.projects?.name ?? "Proyecto";
          const pending = decide.isPending && decide.variables?.id === ap.id;
          return (
            <li key={ap.id} className="rounded-lg border border-border bg-background/50 p-3">
              <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0">
                  <p className="break-words font-medium">{name}</p>
                  <p className="text-xs text-muted-foreground">{ap.decided_at ? `Decidido ${fmt(ap.decided_at)}` : "Sin decidir"}</p>
                </div>
                {ap.status === "pendiente" ? (
                  <div className="flex gap-2">
                    <Button variant="plain" disabled={decide.isPending} onClick={() => decide.mutate({ id: ap.id, decision: "aceptada" })} className="inline-flex items-center gap-1 rounded-md bg-success/20 px-3 py-1.5 text-sm font-medium text-success disabled:opacity-50">
                      {pending && decide.variables?.decision === "aceptada" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Aceptar
                    </Button>
                    <Button variant="plain" disabled={decide.isPending} onClick={() => decide.mutate({ id: ap.id, decision: "rechazada" })} className="inline-flex items-center gap-1 rounded-md bg-destructive/20 px-3 py-1.5 text-sm font-medium text-destructive disabled:opacity-50">
                      {pending && decide.variables?.decision === "rechazada" ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} Rechazar
                    </Button>
                  </div>
                ) : <StatusBadge status={ap.status} />}
              </div>
              {ap.status === "aceptada" && (
                <div className="mt-2 rounded-md bg-pitch/40 p-2 text-xs">
                  <p className="text-muted-foreground">Agregar manualmente al grupo de WhatsApp de <strong className="text-foreground">{name}</strong>:</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span>{app.full_name} · <span className="font-mono">{app.phone}</span></span>
                    <Button variant="plain" onClick={() => copyText(`${app.full_name} - ${app.phone}`, "Datos copiados")} className="text-gold underline">Copiar datos</Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Button variant="plain" onClick={() => setShowHistory((v) => !v)} className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-gold">
        <History className="h-4 w-4" /> {showHistory ? "Ocultar historial" : "Ver historial"}
      </Button>
      {showHistory && (
        <ol className="mt-2 space-y-1 border-l border-gold/30 pl-4 text-sm">
          {[...app.application_events].sort((x, y) => x.created_at.localeCompare(y.created_at)).map((e) => (
            <li key={e.id}><span className="capitalize text-gold">{e.action}</span>{e.projects?.name ? ` · ${e.projects.name}` : ""} — <span className="text-muted-foreground">{fmt(e.created_at)}</span></li>
          ))}
        </ol>
      )}
    </article>
  );
}

function ProjectMembers({ data }: { data: AdminData }) {
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("remove_membership", { _membership_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { toast.success("Miembro expulsado"); qc.invalidateQueries({ queryKey: ["admin-data"] }); },
    onError: (e) => toast.error(decisionErrorMessage(e.message)),
  });
  return (
    <div className="space-y-6">
      {data.projects.map((p) => {
        const active = data.memberships.filter((m) => m.project_id === p.id && !m.left_at);
        return (
          <section key={p.id} className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-display text-2xl font-bold uppercase">{p.name}</h2>
            <p className="text-sm text-muted-foreground">{active.filter((m) => m.joined_at !== null).length} miembro(s) activo(s) · {active.filter((m) => m.joined_at === null).length} ingreso(s) por confirmar</p>
            {active.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Aún no hay miembros.</p> : (
              <ul className="mt-4 divide-y divide-border">
                {active.map((m) => {
                  const days = m.joined_at ? Math.floor((Date.now() - new Date(m.joined_at).getTime()) / 86400000) : 0;
                  return (
                    <li key={m.id} className="grid grid-cols-1 items-center gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                      <div className="min-w-0">
                        <p className="break-words font-medium">{m.participants?.full_name}</p>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{m.participants?.phone}</span> · Aceptado {fmt(m.accepted_at)}
                          {m.joined_at ? ` · Ingresó ${fmt(m.joined_at)} · ${days} día(s) en el proyecto` : " · Ingreso real por confirmar"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {!m.joined_at && <ConfirmEntry membershipId={m.id} />}
                        <Button variant="plain" onClick={() => copyText(m.participants?.phone ?? "")} aria-label="Copiar teléfono" className="rounded-md border border-border p-2 hover:border-gold"><Copy className="h-4 w-4" /></Button>
                        <Button variant="plain"
                          disabled={remove.isPending}
                          onClick={() => { if (window.confirm(`¿Expulsar a ${m.participants?.full_name} de ${p.name}?`)) remove.mutate(m.id); }}
                          className="inline-flex items-center gap-1 rounded-md bg-destructive/20 px-3 py-1.5 text-sm text-destructive disabled:opacity-50"
                        >
                          <UserMinus className="h-4 w-4" /> Expulsar
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function ConfirmEntry({ membershipId }: { membershipId: string }) {
  const qc = useQueryClient();
  const confirm = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("confirm_membership_entry", { _membership_id: membershipId });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Ingreso real confirmado; comienza la permanencia de 15 días");
      qc.invalidateQueries({ queryKey: ["admin-data"] });
    },
    onError: (e) => toast.error(decisionErrorMessage(e.message)),
  });
  return <Button variant="outline" size="sm" disabled={confirm.isPending} onClick={() => {
    if (window.confirm("¿Confirmas que esta persona ya ingresó al proyecto? Los 15 días comienzan ahora.")) confirm.mutate();
  }}>{confirm.isPending ? <Loader2 className="animate-spin" /> : <Check />} Confirmar ingreso</Button>;
}

function Permanence({ data }: { data: AdminData }) {
  const byPerson = new Map<string, AdminData["memberships"]>();
  for (const m of data.memberships) byPerson.set(m.participant_id, [...(byPerson.get(m.participant_id) ?? []), m]);
  if (byPerson.size === 0) return <p className="py-12 text-center text-muted-foreground">Todavía no hay participantes aceptados.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[...byPerson.entries()].map(([pid, list]) => {
        const e = computeEligibility(list);
        const first = list[0];
        return (
          <article key={pid} className="rounded-xl border border-border bg-card p-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-semibold">{first?.participants?.full_name}</h3>
                <p className="font-mono text-xs text-muted-foreground">{first?.participants?.phone}</p>
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${e.eligible ? "bg-success/15 text-success" : "bg-gold-soft text-gold"}`}>
                {e.returnRemainingMs > 0 ? "Espera por expulsión" : e.eligible ? "Apto" : e.pendingEntry ? "Ingreso pendiente" : "En permanencia"}
              </span>
            </div>
            {e.returnRemainingMs > 0 ? <p className="mt-2 text-sm">Podrá solicitar reingreso el <strong>{fmt(e.returnAt?.toISOString())}</strong> · {formatRemaining(e.returnRemainingMs)}. Debe explicar por qué recuperar la confianza.</p> : e.pendingEntry ? <p className="mt-2 text-sm">Aceptado, esperando ingreso real. Los 15 días todavía no empiezan.</p> : !e.eligible && <p className="mt-2 text-sm">Podrá ingresar a otro proyecto el <strong>{fmt(e.eligibleAt?.toISOString())}</strong> · {formatRemaining(e.remainingMs)}</p>}
            <ol className="mt-3 space-y-1 border-l border-gold/30 pl-4 text-sm">
              {list.map((m) => (
                <li key={m.id}>
                  <span className="font-medium">{m.projects?.name}</span> — aceptado {fmt(m.accepted_at)} · {m.joined_at ? `ingresó ${fmt(m.joined_at)}` : "ingreso por confirmar"}
                  {m.left_at ? <span className="text-destructive"> · expulsado {fmt(m.left_at)}</span> : <span className="text-success"> · activo</span>}
                </li>
              ))}
            </ol>
          </article>
        );
      })}
    </div>
  );
}
