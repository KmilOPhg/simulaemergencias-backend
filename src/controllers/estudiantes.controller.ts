import { Request, Response } from "express";
import { sendSuccessResponse } from "../utils/JSONResponse";
import { actualizarEstudiante, buscarEstudiantePorCodigo, eliminarEstudiante, listarEstudiantes } from "../services/estudiantes";

export const listarEstudiantesController = async (req: Request, res: Response) => {
    const grupoId = req.query.grupoId ? Number(req.query.grupoId) : undefined;
    const data = await listarEstudiantes({ page: req.query.page, limit: req.query.limit, grupoId });
    if (grupoId && data.total === 0) {
        return sendSuccessResponse(res, 200, "El grupo no tiene estudiantes asociados.", data);
    }
    return sendSuccessResponse(res, 200, "Listado de estudiantes obtenido correctamente", data);
};

export const buscarEstudiantePorCodigoController = async (req: Request, res: Response) => {
    const crudo = req.params.codigo ?? req.params.codigoUnico;
    const codigo = Array.isArray(crudo) ? crudo[0] : crudo;
    const data = await buscarEstudiantePorCodigo(codigo ?? "");
    return sendSuccessResponse(res, 200, "Estudiante encontrado correctamente", data);
};

export const actualizarEstudianteController = async (req: Request, res: Response) => {
    const data = await actualizarEstudiante(Number(req.params.id), {
        nombres: req.body.nombres,
        apellidos: req.body.apellidos,
        grupoId: Number(req.body.grupoId),
    });
    return sendSuccessResponse(res, 200, "Estudiante actualizado correctamente", data);
};

export const eliminarEstudianteController = async (req: Request, res: Response) => {
    const data = await eliminarEstudiante(Number(req.params.id));
    return sendSuccessResponse(res, 200, "Estudiante eliminado del listado", data);
};
