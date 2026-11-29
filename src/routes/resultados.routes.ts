import { Router } from "express";
import { query } from "express-validator";
import asyncWrapper from "../utils/AsyncWrapper";
import { authenticateToken, checkPermissions, validateRequest } from "../middlewares/auth.middleware";
import { TIPOS_ESCENARIO, parsearFechaEjercicio } from "../constants/emergencias.constants";
import { historialEjerciciosController, resultadosPorGrupoController } from "../controllers/consolidado.controller";

const router = Router();

// GET /api/resultados/historial — HU-05 y HU-11
router.get("/historial", [
    query("page").optional().isInt({ min: 1 }).withMessage("La página debe ser un entero mayor o igual a 1"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("El límite debe estar entre 1 y 100"),
    query("tipoEscenario").optional({ values: "falsy" }).isString().bail().customSanitizer((valor: string) => valor.trim().toUpperCase()).isIn([...TIPOS_ESCENARIO]).withMessage("El tipo de escenario debe ser SISMO, INCENDIO o INTRUSO"),
    query("fecha").optional({ values: "falsy" }).custom((valor) => {
        if (typeof valor !== "string" || !parsearFechaEjercicio(valor.trim())) {
            throw new Error("La fecha debe ser un día válido con formato AAAA-MM-DD");
        }
        return true;
    }),
], validateRequest, authenticateToken, checkPermissions(["ejercicios.consultar"]), asyncWrapper(historialEjerciciosController));

// GET /api/resultados/grupos — HU-12
router.get("/grupos", [
    query("grupoId").optional().isInt({ min: 1 }).withMessage("El grupo debe ser un id válido"),
], validateRequest, authenticateToken, checkPermissions(["verificaciones.consultar"]), asyncWrapper(resultadosPorGrupoController));

export default router;
