import { Router } from "express";
import { param, query } from "express-validator";
import asyncWrapper from "../utils/AsyncWrapper";
import { authenticateToken, checkPermissions, validateRequest } from "../middlewares/auth.middleware";
import { consolidadoEjercicioController, estadoEjercicioController } from "../controllers/consolidado.controller";

const router = Router({ mergeParams: true });
const pagina = [
    query("page").optional().isInt({ min: 1 }).withMessage("La página debe ser un entero mayor o igual a 1"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("El límite debe estar entre 1 y 100"),
];

// GET /api/ejercicios/:ejercicioId/consolidado — HU-09, HU-10 y HU-15
router.get("/consolidado", [
    param("ejercicioId").isInt({ min: 1 }).withMessage("El id del ejercicio debe ser un entero mayor o igual a 1"),
], validateRequest, authenticateToken, checkPermissions(["verificaciones.consultar"]), asyncWrapper(consolidadoEjercicioController));

// GET /api/ejercicios/:ejercicioId/estado — HU-08
router.get("/estado", [
    param("ejercicioId").isInt({ min: 1 }).withMessage("El id del ejercicio debe ser un entero mayor o igual a 1"),
    query("grupoId").optional().isInt({ min: 1 }).withMessage("El grupo debe ser un id válido"),
    ...pagina,
], validateRequest, authenticateToken, checkPermissions(["verificaciones.consultar"]), asyncWrapper(estadoEjercicioController));

export default router;
