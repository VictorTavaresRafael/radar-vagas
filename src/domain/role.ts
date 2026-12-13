import { normalizeForMatch } from "@/lib/text";

/**
 * Cargo de gestão, liderança ou contas pelo título ("Engineering Manager", "Head of
 * Engineering", "Technical Account Manager"). Passa no filtro de área por ter termo técnico,
 * mas está fora dos alvos do perfil (Front-end, Full Stack e QA de nível pleno).
 */
const MANAGEMENT =
  /\b(manager|management|gerente|gestor[a]?|head|diretor[a]?|director|vp|vice president|chief|cto|cio|coordenador[a]?|supervisor[a]?)\b/;

export function isManagementRole(title: string): boolean {
  return MANAGEMENT.test(normalizeForMatch(title));
}
