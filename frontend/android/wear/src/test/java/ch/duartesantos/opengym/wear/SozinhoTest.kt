package ch.duartesantos.opengym.wear

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import java.io.File

class SozinhoTest {
    private val ficha = WireJson.decodeFromString(FichaRelogio.serializer(), File("src/treinoaly/assets/ficha.json").readText())
    private fun treino(fim: Double, vararg w: Double) = TreinoFeito(fim,
        ActiveWorkout(id = "t$fim", entries = listOf(Entry("0043", sets = w.map { SetRow(w = it, r = 8.0, done = true) }))))
    private val pernas get() = ficha.treinos.first { t -> t.entries.any { it.id == "0043" } }

    @Test fun cadaDiaTemOSeuTreinoEOsOutrosFicamAbaixo() {
        for (d in 0..6) {
            val r = SozinhoCore.retrato(ficha, d, emptyList())
            assertEquals(ficha.treinos[ficha.semana.getValue("$d")].name, r.ready!!.today!!.name)
            assertEquals(ficha.treinos.size - 1, r.ready!!.others.size)
            assertNull(r.active)
        }
    }

    @Test fun aCargaDaUltimaVezVoltaEAsRepeticoesSaoAsDaFicha() {
        val antes = pernas.entries.first { it.id == "0043" }
        val e = SozinhoCore.comHistorico(pernas, listOf(treino(2.0, 60.0, 62.5), treino(1.0, 50.0))).entries.first { it.id == "0043" }
        val uteis = e.sets.filter { !it.warmup }
        assertEquals(listOf(60.0, 62.5, 62.5), uteis.map { it.w })
        assertEquals(antes.sets.map { it.r }, e.sets.map { it.r })
        assertEquals("60 kg × 8, 62,5 kg × 8", e.last)
    }

    @Test fun semHistoricoAFichaFicaIgual() = assertEquals(pernas, SozinhoCore.comHistorico(pernas, emptyList()))

    @Test fun aCargaNovaSegueParaAsSeriesQueTinhamAAntiga() {
        val w = ActiveWorkout(id = "a", entries = listOf(Entry("x", sets = listOf(SetRow(w = 0.0, r = 8.0), SetRow(w = 0.0, r = 8.0), SetRow(w = 5.0, r = 8.0)))))
        val s0 = SessionState(workout = w)
        val s1 = SessionCore.tick(s0, 0, 0, null, 40.0, 8.0, null, 1.0, "e").first
        val sets = SozinhoCore.seguirCarga(s0, s1, 0, 0).workout!!.entries[0].sets
        assertEquals(listOf(40.0, 40.0, 5.0), sets.map { it.w })
        assertEquals(listOf(true, false, false), sets.map { it.done })
    }

    @Test fun porLadoCadaLadoLevaASuaCarga() {
        val lados = Sides(SideRow(0.0, 10.0), SideRow(0.0, 10.0))
        val s0 = SessionState(workout = ActiveWorkout(id = "a", entries = listOf(Entry("x", sets = listOf(SetRow(sides = lados), SetRow(sides = lados))))))
        val s1 = SessionCore.tick(s0, 0, 0, "L", 12.0, 10.0, null, 1.0, "e").first
        val r = SozinhoCore.seguirCarga(s0, s1, 0, 0).workout!!.entries[0].sets[1]
        assertEquals(12.0, r.sides!!.L.w!!, 0.0); assertEquals(0.0, r.sides!!.R.w!!, 0.0)
    }

    @Test fun umTreinoGuardadoVoltaIgual() {
        val t = treino(3.0, 60.0)
        assertEquals(t, WireJson.decodeFromString(TreinoFeito.serializer(), WireJson.encodeToString(TreinoFeito.serializer(), t)))
    }

    /** O retrato não pode encerrar um treino começado aqui, nem se chegar no meio dele. */
    @Test fun oRetratoNaoEncerraUmTreinoEmAndamento() {
        val r = SozinhoCore.retrato(ficha, 1, emptyList())
        val s0 = SessionCore.applySnapshot(SessionState(), r)
        val s1 = SessionCore.start(s0, r.ready!!.today!!, "w", 1.0, "e").first
        assertNotNull(SessionCore.applySnapshot(s1, r).workout)
    }
}
