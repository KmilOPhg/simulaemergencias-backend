import { prisma } from "../../lib/prisma";
import { ordenarPorGrupo } from "../constants/grupos.constants";

/** HU-06. Grupos activos disponibles para seleccionar en un ejercicio. */
export const listarGrupos = async () => {
    const grupos = await prisma.grupo.findMany({
        where: { activo: true },
        select: { id: true, codigo: true, nombre: true },
    });
    return ordenarPorGrupo(grupos);
};
