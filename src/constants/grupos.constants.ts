/** Orden académico de Ágape School, de párvulos a quinto. */
export const ORDEN_GRUPOS = ["PAR", "PRE", "JAR", "TRA", "1A", "2A", "3A", "4A", "5A"] as const;

export const compararCodigoGrupo = (a: string, b: string): number => {
    const ia = ORDEN_GRUPOS.indexOf(a as (typeof ORDEN_GRUPOS)[number]);
    const ib = ORDEN_GRUPOS.indexOf(b as (typeof ORDEN_GRUPOS)[number]);
    const pa = ia === -1 ? ORDEN_GRUPOS.length : ia;
    const pb = ib === -1 ? ORDEN_GRUPOS.length : ib;
    if (pa !== pb) return pa - pb;
    return a.localeCompare(b, "es");
};

export const ordenarPorGrupo = <T extends { codigo: string }>(grupos: T[]): T[] =>
    [...grupos].sort((a, b) => compararCodigoGrupo(a.codigo, b.codigo));
