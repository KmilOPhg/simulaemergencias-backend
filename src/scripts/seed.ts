import "dotenv/config";
import bcrypt from "bcrypt";
import { prisma } from "../../lib/prisma";
import { TipoEscenario } from "../generated/prisma/client";
import { parsearFechaEjercicio } from "../constants/emergencias.constants";
import {
    GRUPOS_INSTITUCIONALES,
    construirEstudiantesFicticios,
    verificacionDeReferencia,
} from "./datosFicticios";

// ─── Roles ───────────────────────────────────────────────────────────────────

async function seedRoles() {
    const roles = [
        { nombre: "admin", descripcion: "Administrador del sistema (acceso total)" },
        { nombre: "user", descripcion: "Usuario operativo estándar" },
    ] as const;

    for (const r of roles) {
        await prisma.rol.upsert({
            where: { nombre: r.nombre },
            create: { nombre: r.nombre, descripcion: r.descripcion, activo: true },
            update: { descripcion: r.descripcion, activo: true },
        });
    }

    const result = await prisma.rol.findMany({ select: { id: true, nombre: true } });
    console.log("✔ Roles:");
    console.table(result);
    return result;
}

// ─── Permisos ────────────────────────────────────────────────────────────────

const PERMISOS = [
    // USUARIOS
    { codigo: "usuarios.crear", nombre: "Crear usuarios", descripcion: "Registrar usuarios (POST /auth/register)", modulo: "USUARIOS" },
    { codigo: "usuarios.consultar", nombre: "Consultar usuarios", descripcion: "Listar y ver detalle de usuarios", modulo: "USUARIOS" },
    { codigo: "usuarios.actualizar", nombre: "Actualizar usuarios", descripcion: "Modificar datos de usuarios", modulo: "USUARIOS" },
    { codigo: "usuarios.deshabilitar", nombre: "Deshabilitar usuarios", descripcion: "Activar/inactivar usuarios", modulo: "USUARIOS" },
    // ROLES
    { codigo: "roles.crear", nombre: "Crear roles", descripcion: "Crear rol y asignar permisos", modulo: "ROLES" },
    { codigo: "roles.consultar", nombre: "Consultar roles", descripcion: "Listar roles y ver rol con permisos", modulo: "ROLES" },
    { codigo: "roles.actualizar", nombre: "Actualizar roles", descripcion: "Modificar rol y sus permisos", modulo: "ROLES" },
    { codigo: "roles.inhabilitar", nombre: "Inhabilitar roles", descripcion: "Activar/inactivar un rol", modulo: "ROLES" },
    // RECURSOS (módulo de ejemplo)
    { codigo: "recursos.crear", nombre: "Crear recursos", descripcion: "Alta de recursos", modulo: "RECURSOS" },
    { codigo: "recursos.consultar", nombre: "Consultar recursos", descripcion: "Listar y ver recursos", modulo: "RECURSOS" },
    { codigo: "recursos.actualizar", nombre: "Actualizar recursos", descripcion: "Modificar recursos", modulo: "RECURSOS" },
    { codigo: "recursos.deshabilitar", nombre: "Deshabilitar recursos", descripcion: "Activar/inactivar recursos", modulo: "RECURSOS" },
    // ESTUDIANTES (HU-01)
    { codigo: "estudiantes.consultar", nombre: "Consultar estudiantes", descripcion: "Listar estudiantes, buscar por código único y consultar por grupo", modulo: "ESTUDIANTES" },
    { codigo: "estudiantes.actualizar", nombre: "Actualizar estudiantes", descripcion: "Corregir nombres, apellidos y grupo de un estudiante", modulo: "ESTUDIANTES" },
    { codigo: "estudiantes.eliminar", nombre: "Eliminar estudiantes", descripcion: "Sacar un estudiante del listado activo", modulo: "ESTUDIANTES" },
    // GRUPOS (HU-03 y HU-06)
    { codigo: "grupos.consultar", nombre: "Consultar grupos", descripcion: "Listar los grupos disponibles para seleccionar", modulo: "GRUPOS" },
    // EJERCICIOS (HU-04, HU-06 y HU-14)
    { codigo: "ejercicios.crear", nombre: "Registrar ejercicios", descripcion: "Registrar un ejercicio de emergencia", modulo: "EJERCICIOS" },
    { codigo: "ejercicios.consultar", nombre: "Consultar ejercicios", descripcion: "Consultar ejercicios y grupos seleccionados ya guardados", modulo: "EJERCICIOS" },
    { codigo: "ejercicios.seleccionarGrupo", nombre: "Seleccionar grupo del ejercicio", descripcion: "Asociar el grupo que se está verificando a un ejercicio", modulo: "EJERCICIOS" },
    { codigo: "ejercicios.actualizar", nombre: "Actualizar ejercicios", descripcion: "Corregir los datos de un ejercicio de emergencia", modulo: "EJERCICIOS" },
    { codigo: "ejercicios.eliminar", nombre: "Eliminar ejercicios", descripcion: "Eliminar un ejercicio y sus verificaciones", modulo: "EJERCICIOS" },
    // VERIFICACIONES (HU-07 y HU-14)
    { codigo: "verificaciones.registrar", nombre: "Registrar verificaciones", descripcion: "Registrar la verificación de un estudiante en un ejercicio", modulo: "VERIFICACIONES" },
    { codigo: "verificaciones.consultar", nombre: "Consultar verificaciones", descripcion: "Consultar las verificaciones confirmadas de un ejercicio", modulo: "VERIFICACIONES" },
    { codigo: "verificaciones.eliminar", nombre: "Quitar verificaciones", descripcion: "Desmarcar la verificación registrada de un estudiante", modulo: "VERIFICACIONES" },
] as const;

async function seedPermisos() {
    for (const permiso of PERMISOS) {
        await prisma.permiso.upsert({
            where: { codigo: permiso.codigo },
            create: permiso,
            update: permiso,
        });
    }

    const result = await prisma.permiso.findMany({ select: { id: true, codigo: true, nombre: true, modulo: true } });
    console.log("✔ Permisos:");
    console.table(result);
    return result;
}

// ─── Asignación de permisos por rol ──────────────────────────────────────────

async function seedRolPermisos() {
    const admin = await prisma.rol.findUniqueOrThrow({ where: { nombre: "admin" } });
    const user = await prisma.rol.findUniqueOrThrow({ where: { nombre: "user" } });
    const permisos = await prisma.permiso.findMany();

    // admin: todos los permisos
    await prisma.rolPermiso.createMany({
        data: permisos.map((p) => ({ rolId: admin.id, permisoId: p.id })),
        skipDuplicates: true,
    });

    // user: responsable operativo de los ejercicios (consulta estudiantes, registra ejercicios y verificaciones)
    const permisosOperativos = new Set([
        "recursos.consultar",
        "estudiantes.consultar",
        "grupos.consultar",
        "ejercicios.crear",
        "ejercicios.consultar",
        "ejercicios.seleccionarGrupo",
        "verificaciones.registrar",
        "verificaciones.consultar",
        "verificaciones.eliminar",
        "estudiantes.actualizar",
        "estudiantes.eliminar",
        "ejercicios.actualizar",
        "ejercicios.eliminar",
    ]);
    const permisosUser = permisos.filter((p) => permisosOperativos.has(p.codigo));
    await prisma.rolPermiso.createMany({
        data: permisosUser.map((p) => ({ rolId: user.id, permisoId: p.id })),
        skipDuplicates: true,
    });

    console.log("✔ Permisos asignados a roles admin/user.");
}

// ─── Usuario administrador por defecto ───────────────────────────────────────

async function seedUsuarioAdmin() {
    const email = process.env.SEED_ADMIN_EMAIL || "admin@example.com";
    const password = process.env.SEED_ADMIN_PASSWORD || "Admin123";

    const existente = await prisma.usuario.findUnique({ where: { email } });
    if (existente) {
        console.log(`✔ Usuario admin ya existe (${email}), no se modifica.`);
        return;
    }

    const admin = await prisma.rol.findUniqueOrThrow({ where: { nombre: "admin" } });
    const passwordHash = await bcrypt.hash(password, 10);

    const usuario = await prisma.usuario.create({
        data: {
            nombre: "Administrador",
            email,
            passwordHash,
            usuarioRoles: { create: [{ rolId: admin.id }] },
        },
    });

    console.log(`✔ Usuario admin creado: ${email} / ${password} (id ${usuario.id})`);
    console.log("  ⚠ Cambia esta contraseña antes de ir a producción.");
}

const ESTUDIANTES = construirEstudiantesFicticios();

async function seedGruposYEstudiantes() {
    for (const grupo of GRUPOS_INSTITUCIONALES) {
        await prisma.grupo.upsert({
            where: { codigo: grupo.codigo },
            create: { codigo: grupo.codigo, nombre: grupo.nombre, activo: true },
            update: { nombre: grupo.nombre, activo: true },
        });
    }

    const grupos = await prisma.grupo.findMany({ select: { id: true, codigo: true } });
    const grupoPorCodigo = new Map(grupos.map((grupo) => [grupo.codigo, grupo.id]));

    for (const estudiante of ESTUDIANTES) {
        const grupoId = grupoPorCodigo.get(estudiante.grupo);
        if (!grupoId) {
            throw new Error(`No existe el grupo ${estudiante.grupo} para sembrar estudiantes`);
        }
        const anterior = estudiante.codigoAnterior
            ? await prisma.estudiante.findUnique({ where: { codigoUnico: estudiante.codigoAnterior } })
            : null;
        const actual = await prisma.estudiante.findUnique({ where: { codigoUnico: estudiante.codigoUnico } });
        if (anterior && !actual) {
            await prisma.estudiante.update({
                where: { id: anterior.id },
                data: { codigoUnico: estudiante.codigoUnico },
            });
        }
        await prisma.estudiante.upsert({
            where: { codigoUnico: estudiante.codigoUnico },
            create: {
                codigoUnico: estudiante.codigoUnico,
                nombres: estudiante.nombres,
                apellidos: estudiante.apellidos,
                grupoId,
                activo: true,
            },
            update: {
                nombres: estudiante.nombres,
                apellidos: estudiante.apellidos,
                grupoId,
                activo: true,
            },
        });
    }

    const verificaciones = await prisma.verificacionEstudiante.findMany({
        select: { id: true, grupoId: true, estudiante: { select: { grupoId: true } } },
    });
    for (const verificacion of verificaciones) {
        if (verificacion.grupoId !== verificacion.estudiante.grupoId) {
            await prisma.verificacionEstudiante.update({
                where: { id: verificacion.id },
                data: { grupoId: verificacion.estudiante.grupoId },
            });
        }
    }

    const grupoAnterior = await prisma.grupo.findUnique({
        where: { codigo: "3B" },
        include: { _count: { select: { estudiantes: true } } },
    });
    if (grupoAnterior && grupoAnterior._count.estudiantes === 0) {
        await prisma.grupo.update({ where: { id: grupoAnterior.id }, data: { activo: false } });
    }

    console.log(`✔ Grupos ficticios: ${GRUPOS_INSTITUCIONALES.length}. Estudiantes ficticios: ${ESTUDIANTES.length}.`);
}

const EJERCICIOS_REFERENCIA = [
    {
        clave: "sismo" as const,
        nombre: "Simulacro de sismo — evacuación al parque",
        fecha: "2026-08-10",
        horaInicio: "09:00",
        tipoEscenario: TipoEscenario.SISMO,
        lugar: "Parque Simón Bolívar",
        descripcion: "Ejercicio ficticio de referencia. Los registros no corresponden a personas reales.",
    },
    {
        clave: "incendio" as const,
        nombre: "Simulacro de incendio — punto de encuentro",
        fecha: "2026-10-15",
        horaInicio: "10:30",
        tipoEscenario: TipoEscenario.INCENDIO,
        lugar: "Patio central",
        descripcion: "Ejercicio ficticio para comparar el avance del registro entre grupos.",
    },
];

async function seedEjerciciosReferencia() {
    const email = process.env.SEED_ADMIN_EMAIL || "admin@example.com";
    const admin = await prisma.usuario.findUnique({ where: { email }, select: { id: true } });
    if (!admin) {
        console.log("✔ Sin usuario admin: no se crean ejercicios de referencia.");
        return;
    }

    const grupos = await prisma.grupo.findMany({
        where: { activo: true, codigo: { in: GRUPOS_INSTITUCIONALES.map((grupo) => grupo.codigo) } },
        select: { id: true, codigo: true },
    });
    const estudiantes = await prisma.estudiante.findMany({
        where: { activo: true, grupoId: { in: grupos.map((grupo) => grupo.id) } },
        select: { id: true, codigoUnico: true, grupoId: true, grupo: { select: { codigo: true } } },
    });

    for (const ejercicio of EJERCICIOS_REFERENCIA) {
        const existente = await prisma.ejercicioEmergencia.findFirst({
            where: { nombre: ejercicio.nombre },
            select: { id: true },
        });
        if (existente) {
            console.log(`✔ Ejercicio de referencia ya existe (${ejercicio.nombre}).`);
            continue;
        }

        const fecha = parsearFechaEjercicio(ejercicio.fecha);
        if (!fecha) throw new Error(`Fecha inválida en el ejercicio de referencia ${ejercicio.nombre}`);

        const creado = await prisma.ejercicioEmergencia.create({
            data: {
                nombre: ejercicio.nombre,
                fecha,
                horaInicio: ejercicio.horaInicio,
                tipoEscenario: ejercicio.tipoEscenario,
                lugar: ejercicio.lugar,
                descripcion: ejercicio.descripcion,
                registradoPorId: admin.id,
                gruposSeleccionados: {
                    create: grupos.map((grupo) => ({ grupoId: grupo.id, seleccionadoPorId: admin.id })),
                },
            },
            select: { id: true },
        });

        const verificaciones = estudiantes
            .filter((estudiante) => verificacionDeReferencia(ejercicio.clave, estudiante.grupo.codigo, estudiante.codigoUnico))
            .map((estudiante) => ({
                ejercicioId: creado.id,
                estudianteId: estudiante.id,
                grupoId: estudiante.grupoId,
                registradoPorId: admin.id,
                observacion: "Registro ficticio de referencia.",
            }));

        if (verificaciones.length > 0) {
            await prisma.verificacionEstudiante.createMany({ data: verificaciones, skipDuplicates: true });
        }
        console.log(`✔ Ejercicio de referencia: ${ejercicio.nombre} (${verificaciones.length} verificaciones).`);
    }
}

async function main() {
    await seedRoles();
    await seedPermisos();
    await seedRolPermisos();
    await seedUsuarioAdmin();
    await seedGruposYEstudiantes();
    await seedEjerciciosReferencia();
}

main()
    .catch((err) => {
        console.error(err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
