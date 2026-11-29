/** Universo ficticio de Ágape School: 208 estudiantes en 9 grupos. No son personas reales. */

export const GRUPOS_INSTITUCIONALES = [
    { codigo: "PAR", nombre: "Párvulos", cupo: 18 },
    { codigo: "PRE", nombre: "Prejardín", cupo: 20 },
    { codigo: "JAR", nombre: "Jardín", cupo: 22 },
    { codigo: "TRA", nombre: "Transición", cupo: 24 },
    { codigo: "1A", nombre: "Primero A", cupo: 26 },
    { codigo: "2A", nombre: "Segundo A", cupo: 24 },
    { codigo: "3A", nombre: "Tercero A", cupo: 26 },
    { codigo: "4A", nombre: "Cuarto A", cupo: 24 },
    { codigo: "5A", nombre: "Quinto A", cupo: 24 },
] as const;

export type EstudianteFicticio = {
    codigoUnico: string;
    codigoAnterior?: string;
    nombres: string;
    apellidos: string;
    grupo: string;
};

const REFERENCIA: EstudianteFicticio[] = [
    { codigoUnico: "AGAPE-001", codigoAnterior: "AGP-1001", nombres: "Lucía", apellidos: "Herrera Díaz", grupo: "1A" },
    { codigoUnico: "AGAPE-002", codigoAnterior: "AGP-1002", nombres: "Mateo", apellidos: "Rojas Peña", grupo: "1A" },
    { codigoUnico: "AGAPE-003", codigoAnterior: "AGP-1003", nombres: "Sofía", apellidos: "Castro Luna", grupo: "1A" },
    { codigoUnico: "AGAPE-004", codigoAnterior: "AGP-1004", nombres: "Emiliano", apellidos: "Vargas Ortiz", grupo: "1A" },
    { codigoUnico: "AGAPE-005", codigoAnterior: "AGP-3001", nombres: "Valentina", apellidos: "Morales Ruiz", grupo: "3A" },
    { codigoUnico: "AGAPE-006", codigoAnterior: "AGP-3002", nombres: "Samuel", apellidos: "Delgado Cruz", grupo: "3A" },
    { codigoUnico: "AGAPE-007", codigoAnterior: "AGP-3003", nombres: "Isabella", apellidos: "Núñez Pardo", grupo: "3A" },
    { codigoUnico: "AGAPE-008", codigoAnterior: "AGP-3004", nombres: "Tomás", apellidos: "Guerrero Silva", grupo: "3A" },
    { codigoUnico: "AGAPE-009", codigoAnterior: "AGP-5001", nombres: "Camila", apellidos: "Restrepo Gil", grupo: "5A" },
    { codigoUnico: "AGAPE-010", codigoAnterior: "AGP-5002", nombres: "Juan", apellidos: "Osorio Méndez", grupo: "5A" },
    { codigoUnico: "AGAPE-011", codigoAnterior: "AGP-5003", nombres: "Mariana", apellidos: "Cifuentes León", grupo: "5A" },
    { codigoUnico: "AGAPE-012", codigoAnterior: "AGP-5004", nombres: "Andrés", apellidos: "Palacios Ríos", grupo: "5A" },
];

const NOMBRES = [
    "Ana", "Bruno", "Carla", "Diego", "Elena", "Felipe", "Gabriela", "Hugo",
    "Irene", "Julián", "Karina", "Leonardo", "Martina", "Nicolás", "Olivia", "Pablo",
    "Renata", "Santiago", "Tamara", "Ulises", "Violeta", "William", "Ximena", "Yeray",
    "Zoe", "Adriana", "Benjamín", "Constanza", "Daniel", "Esteban",
];

const APELLIDOS = [
    "Acosta", "Benítez", "Cabrera", "Duarte", "Escobar", "Figueroa", "Giraldo", "Hoyos",
    "Ibáñez", "Jaramillo", "Lagos", "Mendoza", "Navarro", "Ospina", "Paredes", "Quintero",
    "Rincón", "Salazar", "Téllez", "Uribe", "Valencia", "Yepes", "Zapata", "Arango",
    "Bermúdez", "Cardona", "Echeverri", "Franco", "Gómez", "Henao",
];

const codigoDe = (numero: number) => `AGAPE-${String(numero).padStart(3, "0")}`;

export const construirEstudiantesFicticios = (): EstudianteFicticio[] => {
    const cupo = new Map<string, number>(GRUPOS_INSTITUCIONALES.map((grupo) => [grupo.codigo, grupo.cupo]));
    const lista: EstudianteFicticio[] = [];

    for (const estudiante of REFERENCIA) {
        const queda = cupo.get(estudiante.grupo) ?? 0;
        if (queda < 1) {
            throw new Error(`No queda cupo ficticio en el grupo ${estudiante.grupo}`);
        }
        cupo.set(estudiante.grupo, queda - 1);
        lista.push(estudiante);
    }

    const nombresUsados = new Set(REFERENCIA.map((estudiante) => `${estudiante.nombres}|${estudiante.apellidos}`));
    let consecutivo = REFERENCIA.length + 1;
    for (const grupo of GRUPOS_INSTITUCIONALES) {
        let queda = cupo.get(grupo.codigo) ?? 0;
        while (queda > 0) {
            let nombres = "";
            let apellidos = "";
            for (let salto = 0; salto < NOMBRES.length * APELLIDOS.length; salto += 1) {
                const candidatoNombres = NOMBRES[(consecutivo + salto) % NOMBRES.length];
                const primerApellido = APELLIDOS[(consecutivo * 3 + salto) % APELLIDOS.length];
                const segundoApellido = APELLIDOS[(consecutivo * 7 + 11 + salto) % APELLIDOS.length];
                if (primerApellido === segundoApellido) continue;
                const clave = `${candidatoNombres}|${primerApellido} ${segundoApellido}`;
                if (nombresUsados.has(clave)) continue;
                nombresUsados.add(clave);
                nombres = candidatoNombres;
                apellidos = `${primerApellido} ${segundoApellido}`;
                break;
            }
            if (!nombres) throw new Error(`No hay un nombre ficticio disponible para ${codigoDe(consecutivo)}`);
            lista.push({
                codigoUnico: codigoDe(consecutivo),
                nombres,
                apellidos,
                grupo: grupo.codigo,
            });
            consecutivo += 1;
            queda -= 1;
        }
    }

    if (lista.length !== 208) {
        throw new Error(`El universo ficticio debe tener 208 estudiantes y tiene ${lista.length}`);
    }
    return lista;
};

export const numeroDeCodigo = (codigoUnico: string): number => Number(codigoUnico.slice(codigoUnico.lastIndexOf("-") + 1));

/** Patrones fijos para que el panel y la comparación por grupo tengan registros y pendientes. */
export const verificacionDeReferencia = (ejercicio: "sismo" | "incendio", codigoGrupo: string, codigoUnico: string): boolean => {
    const numero = numeroDeCodigo(codigoUnico);
    if (!Number.isInteger(numero)) return false;
    if (ejercicio === "sismo") return numero % 3 !== 0;
    if (codigoGrupo === "5A") return false;
    if (codigoGrupo === "PAR" || codigoGrupo === "PRE" || codigoGrupo === "JAR") return true;
    return numero % 2 === 0;
};
