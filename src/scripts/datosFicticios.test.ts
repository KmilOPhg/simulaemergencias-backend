import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GRUPOS_INSTITUCIONALES, construirEstudiantesFicticios, verificacionDeReferencia } from "./datosFicticios";

describe("universo ficticio de Ágape School", () => {
    it("reparte 208 estudiantes en los nueve grupos", () => {
        const estudiantes = construirEstudiantesFicticios();
        assert.equal(estudiantes.length, 208);
        assert.equal(new Set(estudiantes.map((item) => item.codigoUnico)).size, 208);
        assert.equal(new Set(estudiantes.map((item) => `${item.nombres} ${item.apellidos}`)).size, 208);
        for (const grupo of GRUPOS_INSTITUCIONALES) {
            assert.equal(
                estudiantes.filter((item) => item.grupo === grupo.codigo).length,
                grupo.cupo
            );
        }
        assert.equal(estudiantes.find((item) => item.codigoUnico === "AGAPE-001")?.grupo, "1A");
        assert.equal(estudiantes.find((item) => item.codigoUnico === "AGAPE-005")?.grupo, "3A");
    });

    it("deja pendientes en los ejercicios de referencia", () => {
        const estudiantes = construirEstudiantesFicticios();
        const sismo = estudiantes.filter((item) => verificacionDeReferencia("sismo", item.grupo, item.codigoUnico));
        const quinto = estudiantes.filter((item) => item.grupo === "5A");
        assert.ok(sismo.length > 0 && sismo.length < estudiantes.length);
        assert.equal(quinto.every((item) => !verificacionDeReferencia("incendio", item.grupo, item.codigoUnico)), true);
    });
});
