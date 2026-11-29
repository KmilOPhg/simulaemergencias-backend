import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NOTA_PENDIENTE, NOTA_RESULTADOS, resumirConteo } from "./consolidado";

describe("consolidado de verificaciones", () => {
    it("calcula pendientes como registros sin fila y no como ausencia", () => {
        assert.deepEqual(resumirConteo(10, 4), {
            total: 10,
            verificados: 4,
            pendientes: 6,
            porcentaje: 40,
        });
        assert.match(NOTA_PENDIENTE, /no indica que el estudiante esté ausente/i);
        assert.match(NOTA_RESULTADOS, /ni definen por sí mismas una acción de refuerzo/i);
    });

    it("mantiene el resumen en cero cuando no hay estudiantes seleccionados", () => {
        assert.deepEqual(resumirConteo(0, 0), {
            total: 0,
            verificados: 0,
            pendientes: 0,
            porcentaje: 0,
        });
    });

    it("no deja que los verificados superen el total del grupo", () => {
        assert.equal(resumirConteo(3, 8).verificados, 3);
        assert.equal(resumirConteo(3, 8).pendientes, 0);
    });
});
