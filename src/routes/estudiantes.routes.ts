import { Router } from "express";
import { body, param, query } from "express-validator";
import asyncWrapper from "../utils/AsyncWrapper";
import { authenticateToken, checkPermissions, validateRequest } from "../middlewares/auth.middleware";
import {
    actualizarEstudianteController,
    buscarEstudiantePorCodigoController,
    eliminarEstudianteController,
    listarEstudiantesController,
} from "../controllers/estudiantes.controller";

const router = Router();

// GET /api/estudiantes/codigo/:codigo — HU-02
router.get("/codigo/:codigo", [
    param("codigo").trim().notEmpty().withMessage("El código del estudiante es obligatorio"),
], validateRequest, authenticateToken, checkPermissions(["estudiantes.consultar"]), asyncWrapper(buscarEstudiantePorCodigoController));

// GET /api/estudiantes — HU-01. grupoId opcional cubre HU-03
router.get("/", [
    query("page").optional().isInt({ min: 1 }).withMessage("La página debe ser un entero mayor o igual a 1"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("El límite debe estar entre 1 y 100"),
    query("grupoId").optional().isInt({ min: 1 }).withMessage("El grupo debe ser un id válido"),
], validateRequest, authenticateToken, checkPermissions(["estudiantes.consultar"]), asyncWrapper(listarEstudiantesController));

const idEstudiante = param("id").isInt({ min: 1 }).withMessage("El id del estudiante debe ser un entero mayor o igual a 1");

router.patch("/:id", [
    idEstudiante,
    body("nombres").trim().notEmpty().withMessage("Los nombres son obligatorios")
        .isLength({ max: 120 }).withMessage("Los nombres no pueden superar 120 caracteres"),
    body("apellidos").trim().notEmpty().withMessage("Los apellidos son obligatorios")
        .isLength({ max: 120 }).withMessage("Los apellidos no pueden superar 120 caracteres"),
    body("grupoId").isInt({ min: 1 }).withMessage("El grupo debe ser un id válido").toInt(),
], validateRequest, authenticateToken, checkPermissions(["estudiantes.actualizar"]), asyncWrapper(actualizarEstudianteController));

router.delete("/:id", [
    idEstudiante,
], validateRequest, authenticateToken, checkPermissions(["estudiantes.eliminar"]), asyncWrapper(eliminarEstudianteController));

export default router;
