import { prisma } from "../../lib/prisma";
import { TipoEscenario } from "../generated/prisma/client";
import { AppError } from "../utils/AppError";
import { leerPagina, listaPaginada, QueryPagina } from "../utils/paginacion";
import { esTipoEscenario, formatearFechaEjercicio, parsearFechaEjercicio } from "../constants/emergencias.constants";
import { ordenarPorGrupo } from "../constants/grupos.constants";

export const NOTA_PENDIENTE =
    "Pendiente significa que todavía no hay una verificación registrada. No indica que el estudiante esté ausente.";

export const NOTA_RESULTADOS =
    "Las cifras describen el avance del registro. No concluyen ausencia ni definen por sí mismas una acción de refuerzo.";

export type ResumenConteo = {
    total: number;
    verificados: number;
    pendientes: number;
    porcentaje: number;
};

export const resumirConteo = (total: number, verificados: number): ResumenConteo => {
    const totalSeguro = Math.max(0, total);
    const verificadosSeguros = Math.min(Math.max(0, verificados), totalSeguro);
    return {
        total: totalSeguro,
        verificados: verificadosSeguros,
        pendientes: totalSeguro - verificadosSeguros,
        porcentaje: totalSeguro === 0 ? 0 : Math.round((verificadosSeguros * 100) / totalSeguro),
    };
};

type GrupoPlano = { id: number; codigo: string; nombre: string };

type FilaConteo = {
    ejercicioId: number;
    grupoId: number;
    estudianteGrupoId: number;
};

const exigirEjercicioId = (id: number) => {
    if (!Number.isInteger(id) || id < 1) {
        throw new AppError("El ejercicio indicado no es válido.", 400);
    }
};

const presentarFecha = (fecha: Date) => formatearFechaEjercicio(fecha);

const cargarEjercicio = async (id: number) => {
    exigirEjercicioId(id);
    const ejercicio = await prisma.ejercicioEmergencia.findUnique({
        where: { id },
        select: {
            id: true,
            nombre: true,
            fecha: true,
            horaInicio: true,
            tipoEscenario: true,
            lugar: true,
            gruposSeleccionados: {
                select: { grupo: { select: { id: true, codigo: true, nombre: true } } },
            },
        },
    });
    if (!ejercicio) {
        throw new AppError("El ejercicio de emergencia no existe.", 404);
    }
    return ejercicio;
};

const filasDeEjercicios = async (ejercicioIds: number[]): Promise<FilaConteo[]> => {
    if (ejercicioIds.length === 0) return [];
    const verificaciones = await prisma.verificacionEstudiante.findMany({
        where: {
            ejercicioId: { in: ejercicioIds },
            estudiante: { activo: true },
        },
        select: {
            ejercicioId: true,
            grupoId: true,
            estudiante: { select: { grupoId: true } },
        },
    });
    return verificaciones.map((fila) => ({
        ejercicioId: fila.ejercicioId,
        grupoId: fila.grupoId,
        estudianteGrupoId: fila.estudiante.grupoId,
    }));
};

const conteoPorGrupo = (
    grupos: GrupoPlano[],
    estudiantesPorGrupo: Map<number, number>,
    verificadosPorGrupo: Map<number, number>
) =>
    ordenarPorGrupo(grupos).map((grupo) => ({
        grupo,
        ...resumirConteo(estudiantesPorGrupo.get(grupo.id) ?? 0, verificadosPorGrupo.get(grupo.id) ?? 0),
    }));

const estudiantesActivosPorGrupo = async (grupoIds: number[]) => {
    const conteos = new Map<number, number>();
    if (grupoIds.length === 0) return conteos;
    const filas = await prisma.estudiante.groupBy({
        by: ["grupoId"],
        where: { activo: true, grupoId: { in: grupoIds } },
        _count: { _all: true },
    });
    for (const fila of filas) conteos.set(fila.grupoId, fila._count._all);
    return conteos;
};

/**
 * HU-09, HU-10 y HU-15. Totales del ejercicio a partir de los grupos seleccionados
 * y de las verificaciones guardadas. Pendiente es la ausencia de fila.
 */
export const obtenerConsolidadoEjercicio = async (ejercicioId: number) => {
    const ejercicio = await cargarEjercicio(ejercicioId);
    const grupos = ejercicio.gruposSeleccionados.map((seleccion) => seleccion.grupo);
    const grupoIds = grupos.map((grupo) => grupo.id);
    const estudiantesPorGrupo = await estudiantesActivosPorGrupo(grupoIds);
    const verificadosPorGrupo = new Map<number, number>();
    const filas = await filasDeEjercicios([ejercicio.id]);
    for (const fila of filas) {
        if (fila.grupoId !== fila.estudianteGrupoId) continue;
        if (!grupoIds.includes(fila.grupoId)) continue;
        verificadosPorGrupo.set(fila.grupoId, (verificadosPorGrupo.get(fila.grupoId) ?? 0) + 1);
    }

    const porGrupo = conteoPorGrupo(grupos, estudiantesPorGrupo, verificadosPorGrupo);
    const resumen = resumirConteo(
        porGrupo.reduce((acc, item) => acc + item.total, 0),
        porGrupo.reduce((acc, item) => acc + item.verificados, 0)
    );

    return {
        ejercicio: {
            id: ejercicio.id,
            nombre: ejercicio.nombre,
            fecha: presentarFecha(ejercicio.fecha),
            horaInicio: ejercicio.horaInicio,
            tipoEscenario: ejercicio.tipoEscenario,
            lugar: ejercicio.lugar,
        },
        resumen,
        nota: NOTA_PENDIENTE,
        grupos: porGrupo,
    };
};

/**
 * HU-08. Estado de cada estudiante de los grupos seleccionados.
 * VERIFICADO: existe la fila. PENDIENTE: no existe y no se lee como ausencia.
 */
export const listarEstadoEjercicio = async (ejercicioId: number, consulta?: QueryPagina & { grupoId?: number }) => {
    const ejercicio = await cargarEjercicio(ejercicioId);
    const grupos = ejercicio.gruposSeleccionados.map((seleccion) => seleccion.grupo);
    const grupoIds = new Set(grupos.map((grupo) => grupo.id));

    let grupoFiltrado: GrupoPlano | null = null;
    if (consulta?.grupoId !== undefined) {
        if (!Number.isInteger(consulta.grupoId) || consulta.grupoId < 1) {
            throw new AppError("El grupo indicado no es válido.", 400);
        }
        grupoFiltrado = grupos.find((grupo) => grupo.id === consulta.grupoId) ?? null;
        if (!grupoFiltrado) {
            const existe = await prisma.grupo.findFirst({
                where: { id: consulta.grupoId, activo: true },
                select: { id: true },
            });
            if (!existe) throw new AppError("El grupo no existe.", 404);
            throw new AppError("El grupo no está seleccionado para este ejercicio.", 400);
        }
    }

    const idsConsulta = grupoFiltrado ? [grupoFiltrado.id] : [...grupoIds];
    const { pagina, limite, salto } = leerPagina(consulta);
    const where = { activo: true as const, grupoId: { in: idsConsulta } };

    const [estudiantes, total, verificaciones] = await Promise.all([
        idsConsulta.length === 0
            ? Promise.resolve([])
            : prisma.estudiante.findMany({
                  where,
                  skip: salto,
                  take: limite,
                  orderBy: [{ apellidos: "asc" }, { nombres: "asc" }, { id: "asc" }],
                  select: {
                      id: true,
                      codigoUnico: true,
                      nombres: true,
                      apellidos: true,
                      grupo: { select: { id: true, codigo: true, nombre: true } },
                  },
              }),
        idsConsulta.length === 0 ? Promise.resolve(0) : prisma.estudiante.count({ where }),
        idsConsulta.length === 0
            ? Promise.resolve([])
            : prisma.verificacionEstudiante.findMany({
                  where: { ejercicioId: ejercicio.id, grupoId: { in: idsConsulta }, estudiante: { activo: true } },
                  select: { estudianteId: true, grupoId: true, estudiante: { select: { grupoId: true } } },
              }),
    ]);

    const verificados = new Set(
        verificaciones
            .filter((fila) => fila.grupoId === fila.estudiante.grupoId)
            .map((fila) => fila.estudianteId)
    );
    const resumen = resumirConteo(total, verificados.size);

    return {
        ejercicio: {
            id: ejercicio.id,
            nombre: ejercicio.nombre,
            fecha: presentarFecha(ejercicio.fecha),
            tipoEscenario: ejercicio.tipoEscenario,
        },
        grupo: grupoFiltrado,
        resumen,
        nota: NOTA_PENDIENTE,
        estudiantes: listaPaginada(
            estudiantes.map((estudiante) => ({
                ...estudiante,
                estado: verificados.has(estudiante.id) ? ("VERIFICADO" as const) : ("PENDIENTE" as const),
            })),
            total,
            pagina,
            limite
        ),
    };
};

const filtrarEjercicios = (filtro?: { tipoEscenario?: unknown; fecha?: unknown }) => {
    const where: { tipoEscenario?: TipoEscenario; fecha?: Date } = {};
    if (typeof filtro?.tipoEscenario === "string" && filtro.tipoEscenario.trim() !== "") {
        const tipo = filtro.tipoEscenario.trim().toUpperCase();
        if (!esTipoEscenario(tipo)) {
            throw new AppError("El tipo de escenario debe ser SISMO, INCENDIO o INTRUSO.", 400);
        }
        where.tipoEscenario = tipo;
    }
    if (typeof filtro?.fecha === "string" && filtro.fecha.trim() !== "") {
        const fecha = parsearFechaEjercicio(filtro.fecha.trim());
        if (!fecha) {
            throw new AppError("La fecha debe ser un día válido con formato AAAA-MM-DD.", 400);
        }
        where.fecha = fecha;
    }
    return where;
};

/**
 * HU-05 y HU-11. Historial de solo lectura. Los conteos salen de lo ya guardado.
 */
export const listarHistorialEjercicios = async (filtro?: QueryPagina & { tipoEscenario?: unknown; fecha?: unknown }) => {
    const { pagina, limite, salto } = leerPagina(filtro);
    const where = filtrarEjercicios(filtro);
    const [ejercicios, total] = await Promise.all([
        prisma.ejercicioEmergencia.findMany({
            where,
            skip: salto,
            take: limite,
            orderBy: [{ fecha: "desc" }, { id: "desc" }],
            select: {
                id: true,
                nombre: true,
                fecha: true,
                horaInicio: true,
                tipoEscenario: true,
                lugar: true,
                descripcion: true,
                creadoEn: true,
                registradoPor: { select: { id: true, nombre: true } },
                gruposSeleccionados: { select: { grupoId: true } },
            },
        }),
        prisma.ejercicioEmergencia.count({ where }),
    ]);

    const grupoIds = [...new Set(ejercicios.flatMap((ejercicio) => ejercicio.gruposSeleccionados.map((item) => item.grupoId)))];
    const [estudiantesPorGrupo, filas] = await Promise.all([
        estudiantesActivosPorGrupo(grupoIds),
        filasDeEjercicios(ejercicios.map((ejercicio) => ejercicio.id)),
    ]);

    const datos = ejercicios.map((ejercicio) => {
        const seleccionados = new Set(ejercicio.gruposSeleccionados.map((item) => item.grupoId));
        let totalEstudiantes = 0;
        for (const grupoId of seleccionados) totalEstudiantes += estudiantesPorGrupo.get(grupoId) ?? 0;
        const verificados = filas.filter(
            (fila) =>
                fila.ejercicioId === ejercicio.id &&
                fila.grupoId === fila.estudianteGrupoId &&
                seleccionados.has(fila.grupoId)
        ).length;
        const { gruposSeleccionados, ...resto } = ejercicio;
        return {
            ...resto,
            fecha: presentarFecha(resto.fecha),
            gruposSeleccionados: gruposSeleccionados.length,
            resumen: resumirConteo(totalEstudiantes, verificados),
        };
    });

    return listaPaginada(datos, total, pagina, limite);
};

/**
 * HU-12. Resultados separados por grupo, calculados con los registros existentes.
 * No propone una acción de refuerzo.
 */
export const listarResultadosPorGrupo = async (grupoId?: number) => {
    const whereGrupo: { activo: true; id?: number } = { activo: true };
    if (grupoId !== undefined) {
        if (!Number.isInteger(grupoId) || grupoId < 1) {
            throw new AppError("El grupo indicado no es válido.", 400);
        }
        const existe = await prisma.grupo.findFirst({ where: { id: grupoId, activo: true }, select: { id: true } });
        if (!existe) throw new AppError("El grupo no existe.", 404);
        whereGrupo.id = grupoId;
    }

    const grupos = await prisma.grupo.findMany({
        where: whereGrupo,
        select: { id: true, codigo: true, nombre: true },
    });
    const grupoIds = grupos.map((grupo) => grupo.id);
    const selecciones = grupoIds.length === 0
        ? []
        : await prisma.ejercicioGrupo.findMany({
              where: { grupoId: { in: grupoIds } },
              select: {
                  grupoId: true,
                  ejercicio: {
                      select: { id: true, nombre: true, fecha: true, tipoEscenario: true },
                  },
              },
          });

    const estudiantesPorGrupo = await estudiantesActivosPorGrupo(grupoIds);
    const filas = await filasDeEjercicios([...new Set(selecciones.map((item) => item.ejercicio.id))]);

    const resultados = ordenarPorGrupo(grupos).map((grupo) => {
        const ejercicios = selecciones
            .filter((item) => item.grupoId === grupo.id)
            .map((item) => item.ejercicio)
            .sort((a, b) => b.fecha.getTime() - a.fecha.getTime() || b.id - a.id);
        return {
            grupo,
            ejercicios: ejercicios.map((ejercicio) => {
                const verificados = filas.filter(
                    (fila) =>
                        fila.ejercicioId === ejercicio.id &&
                        fila.grupoId === grupo.id &&
                        fila.estudianteGrupoId === grupo.id
                ).length;
                return {
                    id: ejercicio.id,
                    nombre: ejercicio.nombre,
                    fecha: presentarFecha(ejercicio.fecha),
                    tipoEscenario: ejercicio.tipoEscenario,
                    ...resumirConteo(estudiantesPorGrupo.get(grupo.id) ?? 0, verificados),
                };
            }),
        };
    });

    return {
        nota: NOTA_RESULTADOS,
        notaPendiente: NOTA_PENDIENTE,
        grupos: resultados,
    };
};
