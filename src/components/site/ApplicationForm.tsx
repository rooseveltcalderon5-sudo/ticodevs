import { Button } from "@/components/ui/button";
import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { CheckCircle2, Loader2, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { applicationSchema, submissionErrorMessage, type ApplicationInput } from "@/lib/application-schema";
import { projectsQuery } from "@/lib/projects-query";

type Errors = Partial<Record<keyof ApplicationInput, string>>;

const fieldCls =
  "w-full rounded-md border border-input bg-charcoal px-3 py-2.5 text-foreground placeholder:text-muted-foreground/70 focus:border-gold focus:outline-hidden focus:ring-2 focus:ring-gold/30";

export function ApplicationForm() {
  const { data: projects } = useSuspenseQuery(projectsQuery);
  const openProjects = projects.filter((p) => p.is_open);
  const [selected, setSelected] = useState<string[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [done, setDone] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const submit = useMutation({
    mutationFn: async (input: ApplicationInput) => {
      const { data, error } = await supabase.rpc("submit_application_v2", {
        _full_name: input.fullName,
        _age: input.age,
        _phone: input.phone,
        _experience: input.experience,
        _comments: input.comments,
        _project_ids: input.projectIds,
        _return_reason: input.returnReason,
      });
      if (error) throw new Error(error.message);
      if (!data) throw new Error("save_not_confirmed");
    },
    onSuccess: () => {
      setDone(true);
      formRef.current?.reset();
      setSelected([]);
    },
  });

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submit.isPending) return;
    const fd = new FormData(e.currentTarget);
    const parsed = applicationSchema.safeParse({
      fullName: fd.get("fullName") ?? "",
      age: fd.get("age") ?? "",
      phone: fd.get("phone") ?? "",
      experience: fd.get("experience") ?? "",
      comments: fd.get("comments") ?? "",
      returnReason: fd.get("returnReason") ?? "",
      projectIds: selected,
    });
    if (!parsed.success) {
      const errs: Errors = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as keyof Errors;
        if (!errs[k]) errs[k] = issue.message;
      }
      setErrors(errs);
      return;
    }
    setErrors({});
    submit.mutate(parsed.data);
  }

  if (done) {
    return (
      <div role="status" className="rounded-xl border border-gold/40 bg-card p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-gold" />
        <h3 className="mt-4 font-display text-3xl font-bold uppercase">Solicitud recibida</h3>
        <p className="mt-2 text-muted-foreground">
          Tu solicitud quedó guardada. El equipo de Tico DEVs la revisará y te contactará por teléfono.
        </p>
        <Button variant="plain" onClick={() => { setDone(false); submit.reset(); }} className="mt-6 rounded-md border border-gold/50 px-4 py-2 text-sm text-gold hover:bg-gold-soft">
          Enviar otra solicitud
        </Button>
      </div>
    );
  }

  const err = (k: keyof Errors) =>
    errors[k] ? <p id={`${k}-error`} className="mt-1 text-sm text-destructive">{errors[k]}</p> : null;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5 rounded-xl border border-border bg-card/70 p-5 sm:p-8">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Proyectos a los que deseas ingresar *</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {openProjects.map((p) => {
            const checked = selected.includes(p.id);
            return (
              <label key={p.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${checked ? "border-gold bg-gold-soft" : "border-border bg-charcoal hover:border-gold/50"}`}>
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[var(--gold)]"
                  checked={checked}
                  onChange={(e) => setSelected((s) => (e.target.checked ? [...s, p.id] : s.filter((x) => x !== p.id)))}
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{p.name}</span>
                  {p.description && <span className="block text-sm text-muted-foreground">{p.description}</span>}
                </span>
              </label>
            );
          })}
        </div>
        {err("projectIds")}
        <p className="mt-2 text-xs text-muted-foreground">
          Regla de permanencia: al ingresar a un proyecto debes permanecer al menos 15 días antes de unirte a otro.
        </p>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-[1fr_140px]">
        <div>
          <label htmlFor="fullName" className="mb-1 block text-sm font-medium">Nombre completo *</label>
          <input id="fullName" name="fullName" autoComplete="name" maxLength={100} className={fieldCls} aria-invalid={!!errors.fullName} />
          {err("fullName")}
        </div>
        <div>
          <label htmlFor="age" className="mb-1 block text-sm font-medium">Edad *</label>
          <input id="age" name="age" type="number" inputMode="numeric" min={11} max={99} className={fieldCls} aria-invalid={!!errors.age} />
          {err("age")}
        </div>
      </div>
      <div>
        <label htmlFor="phone" className="mb-1 block text-sm font-medium">Número de teléfono (WhatsApp) *</label>
        <input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={20} placeholder="+506 8888 8888" className={fieldCls} aria-invalid={!!errors.phone} />
        {err("phone")}
      </div>
      <div>
        <label htmlFor="experience" className="mb-1 block text-sm font-medium">Experiencia en roleplay o en otras ligas *</label>
        <textarea id="experience" name="experience" rows={3} maxLength={1500} className={fieldCls} aria-invalid={!!errors.experience} />
        {err("experience")}
      </div>
      <div>
        <label htmlFor="comments" className="mb-1 block text-sm font-medium">Comentarios adicionales</label>
        <textarea id="comments" name="comments" rows={3} maxLength={1500} className={fieldCls} />
        {err("comments")}
      </div>

      <div>
        <label htmlFor="returnReason" className="mb-1 block text-sm font-medium">Si regresas tras una expulsión: ¿por qué deberíamos volver a confiar en ti?</label>
        <textarea id="returnReason" name="returnReason" rows={3} maxLength={1500} className={fieldCls} />
        <p className="mt-1 text-xs text-muted-foreground">Obligatorio si fuiste expulsado. Puedes volver a solicitar ingreso al mismo u otro proyecto después de 30 días.</p>
        {err("returnReason")}
      </div>

      {submit.isError && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <span>{submissionErrorMessage(submit.error.message)} Tus datos siguen en el formulario; puedes intentarlo de nuevo.</span>
        </div>
      )}

      <Button variant="plain"
        type="submit"
        disabled={submit.isPending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-gold-gradient px-6 py-3 font-semibold text-primary-foreground shadow-gold disabled:opacity-60 sm:w-auto"
      >
        {submit.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        {submit.isPending ? "Enviando…" : submit.isError ? "Reintentar envío" : "Enviar solicitud"}
      </Button>
      <p className="text-xs text-muted-foreground">Tus datos solo los ve la administración de Tico DEVs y nunca se publican.</p>
    </form>
  );
}
