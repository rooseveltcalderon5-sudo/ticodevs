import { z } from "zod";

export const applicationSchema = z.object({
  fullName: z.string().trim().min(3, "Escribe tu nombre completo").max(100, "Máximo 100 caracteres"),
  age: z.coerce
    .number({ message: "Escribe tu edad" })
    .int("La edad debe ser un número entero")
    .min(11, "La edad mínima es 11 años")
    .max(99, "Edad no válida"),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{8,20}$/, "Usa solo números, espacios, guiones y + opcional")
    .refine((v) => {
      const d = v.replace(/\D/g, "");
      return d.length >= 8 && d.length <= 15;
    }, "El teléfono debe tener entre 8 y 15 dígitos"),
  experience: z.string().trim().min(2, "Cuéntanos tu experiencia (o escribe 'Ninguna')").max(1500, "Máximo 1500 caracteres"),
  comments: z.string().trim().max(1500, "Máximo 1500 caracteres"),
  returnReason: z.string().trim().max(1500, "Máximo 1500 caracteres"),
  projectIds: z.array(z.string().uuid()).min(1, "Selecciona al menos un proyecto"),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;

const SERVER_ERRORS: Record<string, string> = {
  invalid_name: "El nombre no es válido.",
  invalid_age: "La edad no es válida.",
  invalid_phone: "El teléfono no es válido.",
  invalid_experience: "La experiencia no es válida.",
  invalid_comments: "Los comentarios son demasiado largos.",
  no_projects: "Selecciona al menos un proyecto.",
  invalid_projects: "Uno de los proyectos ya no está disponible. Recarga la página.",
  duplicate_submission: "Ya recibimos una solicitud con este teléfono hace unos instantes.",
  return_wait: "Después de una expulsión debes esperar 30 días antes de volver a solicitar ingreso.",
  return_reason_required: "Para regresar tras una expulsión, explica por qué deberíamos volver a confiar en ti.",
  invalid_return_reason: "La explicación de regreso no debe superar 1500 caracteres.",
};

export function submissionErrorMessage(raw: string | undefined): string {
  if (!raw) return "No pudimos guardar tu solicitud. Revisa tu conexión e inténtalo de nuevo.";
  const key = Object.keys(SERVER_ERRORS).find((k) => raw.includes(k));
  if (key) return SERVER_ERRORS[key] ?? raw;
  return "No pudimos guardar tu solicitud. Revisa tu conexión e inténtalo de nuevo.";
}

export function decisionErrorMessage(raw: string | undefined): string {
  if (!raw) return "No se pudo guardar el cambio. Revisa tu conexión.";
  const rule = raw.match(/permanence_rule:(\S+)/);
  if (rule?.[1]) {
    const d = new Date(rule[1]);
    return `Regla de 15 días: esta persona podrá ingresar a otro proyecto a partir del ${d.toLocaleString("es-CR")}.`;
  }
  if (raw.includes("not_authorized")) return "Tu cuenta no tiene permiso de administrador.";
  if (raw.includes("return_wait")) return "Esta persona no puede reingresar todavía: debe esperar 30 días desde la expulsión y presentar una nueva solicitud.";
  if (raw.includes("return_reason_required")) return "La solicitud debe explicar por qué volver a confiar en esta persona.";
  if (raw.includes("already_decided")) return "Esta solicitud ya fue decidida. Actualiza la página.";
  if (raw.includes("pending_entry")) return "Hay una incorporación aceptada sin ingreso confirmado. Confirma primero el ingreso real.";
  if (raw.includes("already_joined")) return "El ingreso ya fue confirmado.";
  if (raw.includes("already_removed")) return "Esta incorporación ya fue retirada.";
  if (raw.includes("already_member")) return "Esta persona ya pertenece a ese proyecto.";
  return "No se pudo guardar el cambio. Revisa tu conexión e inténtalo de nuevo.";
}
