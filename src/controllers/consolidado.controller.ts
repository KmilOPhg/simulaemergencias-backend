import { Request, Response } from "express";
import { sendSuccessResponse } from "../utils/JSONResponse";
import {
    listarEstadoEjercicio,
    listarHistorialEjercicios,
    listarResultadosPorGrupo,
    obtenerConsolidadoEjercicio,
} from "../services/consolidado";

const grupoIdQuery = (valor: unknown) => {
    if (valor === undefined || valor === null || valor === "") return undefined;
    return Number(valor);
};

export const consolidadoEjercicioController = async (req: Request, res: Response) => {
    const data = await obtenerConsolidadoEjercicio(Number(req.params.ejercicioId));
    const msg = data.grupos.length === 0
        ? "Este ejercicio no tiene un grupo seleccionado."
        : "Consolidado del ejercicio obtenido correctamente";
    return sendSuccessResponse(res, 200, msg, data);
};

export const estadoEjercicioController = async (req: Request, res: Response) => {
    const data = await listarEstadoEjercicio(Number(req.params.ejercicioId), {
        page: req.query.page,
        limit: req.query.limit,
        grupoId: grupoIdQuery(req.query.grupoId),
    });
    const msg = data.resumen.total === 0
        ? "No hay estudiantes en los grupos seleccionados."
        : "Estados de verificación obtenidos correctamente";
    return sendSuccessResponse(res, 200, msg, data);
};

export const historialEjerciciosController = async (req: Request, res: Response) => {
    const data = await listarHistorialEjercicios({
        page: req.query.page,
        limit: req.query.limit,
        tipoEscenario: req.query.tipoEscenario,
        fecha: req.query.fecha,
    });
    const msg = data.total === 0
        ? "Todavía no existen ejercicios registrados"
        : "Historial de ejercicios obtenido correctamente";
    return sendSuccessResponse(res, 200, msg, data);
};

export const resultadosPorGrupoController = async (req: Request, res: Response) => {
    const data = await listarResultadosPorGrupo(grupoIdQuery(req.query.grupoId));
    const conEjercicios = data.grupos.some((grupo) => grupo.ejercicios.length > 0);
    const msg = conEjercicios
        ? "Resultados por grupo obtenidos correctamente"
        : "Todavía no hay resultados de ejercicios para los grupos consultados";
    return sendSuccessResponse(res, 200, msg, data);
};
