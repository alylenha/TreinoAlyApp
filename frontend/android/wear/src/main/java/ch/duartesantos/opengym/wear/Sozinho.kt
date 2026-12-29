package ch.duartesantos.opengym.wear

import android.content.Context
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import java.io.File
import java.util.Calendar

/*
 * O relógio sem celular (build com -PtreinoAly, docs/RELOGIO.md). O openGym espera que o app do
 * celular mande o treino do dia e guarde o resultado; aqui a ficha vai dentro do app
 * (assets/ficha.json, gerada por frontend/src/pessoal/ficha-relogio.test.js) e cada treino feito
 * fica guardado no próprio relógio. As contas são funções puras, testadas em SozinhoTest.kt.
 */

/** A ficha: os treinos e, para cada dia da semana (0 = domingo), o índice do treino do dia. */
@Serializable
data class FichaRelogio(val restSec: Double = 90.0, val settings: WatchSettings = WatchSettings(),
    val treinos: List<ReadySession> = emptyList(), val semana: Map<String, Int> = emptyMap())

/** Um treino terminado no relógio, inteiro, para depois poder ir ao app do iPhone. */
@Serializable
data class TreinoFeito(val end: Double, val workout: ActiveWorkout, val routineIds: List<String> = emptyList(),
    val hrAvg: Int? = null, val hrMax: Int? = null, val kcal: Double? = null)

object SozinhoCore {
    private fun feitas(e: Entry) = e.sets.filter { it.done && !it.warmup }

    /** A última vez que o exercício foi feito, do treino mais novo para o mais antigo. */
    fun ultima(id: String, feitos: List<TreinoFeito>): Entry? =
        feitos.sortedByDescending { it.end }.firstNotNullOfOrNull { t -> t.workout.entries.firstOrNull { it.id == id && feitas(it).isNotEmpty() } }

    /** As cargas da última vez nas séries de hoje. As repetições seguem a ficha: aqui não há progressão automática. */
    fun comHistorico(s: ReadySession, feitos: List<TreinoFeito>): ReadySession = s.copy(entries = s.entries.map { e ->
        val antes = ultima(e.id, feitos)?.let(::feitas) ?: return@map e
        val textos = Entry(e.id, sets = antes.map { r -> r.copy(sides = null, w = r.sides?.L?.w ?: r.w, r = r.sides?.L?.r ?: r.r) }, mode = e.mode, bodyweight = e.bodyweight)
        var i = 0
        e.copy(
            sets = e.sets.map { r -> if (r.warmup) r else comCarga(r, antes[minOf(i++, antes.lastIndex)]) },
            last = antes.indices.mapNotNull { nextSetNumbers(textos, it, "kg") }.joinToString(", ").replace('.', ',').ifEmpty { null },
        )
    })

    private fun comCarga(r: SetRow, de: SetRow): SetRow = r.copy(w = de.w ?: r.w,
        sides = r.sides?.let { Sides(L = it.L.copy(w = de.sides?.L?.w ?: de.w ?: it.L.w), R = it.R.copy(w = de.sides?.R?.w ?: de.w ?: it.R.w)) })

    /** A carga nova segue para as séries abaixo que ainda tinham a antiga (o iPhone faz isto em mudarSerie). */
    fun seguirCarga(antes: SessionState, depois: SessionState, ei: Int, si: Int): SessionState {
        val velha = antes.workout?.entries?.getOrNull(ei)?.sets?.getOrNull(si) ?: return depois
        val w = depois.workout ?: return depois
        val e = w.entries.getOrNull(ei) ?: return depois
        val nova = e.sets.getOrNull(si) ?: return depois
        if (velha.warmup) return depois
        fun muda(tem: Double?, de: Double?, para: Double?) = if (para != null && (tem ?: 0.0) == (de ?: 0.0)) para else tem
        val sets = e.sets.mapIndexed { i, r ->
            if (i <= si || r.done || r.warmup) r
            else if (r.sides != null) r.copy(sides = Sides(
                L = r.sides.L.copy(w = muda(r.sides.L.w, velha.sides?.L?.w, nova.sides?.L?.w)),
                R = r.sides.R.copy(w = muda(r.sides.R.w, velha.sides?.R?.w, nova.sides?.R?.w))))
            else r.copy(w = muda(r.w, velha.w, nova.w))
        }
        return depois.copy(workout = w.copy(entries = w.entries.mapIndexed { i, x -> if (i == ei) x.copy(sets = sets) else x }))
    }

    /** O que o celular mandaria neste dia: o treino do dia e, abaixo, os outros. */
    fun retrato(f: FichaRelogio, diaDaSemana: Int, feitos: List<TreinoFeito>): Snapshot {
        val hoje = f.semana[diaDaSemana.toString()]
        val prontos = f.treinos.map { comHistorico(it, feitos) }
        return Snapshot(unit = "kg", restSec = f.restSec, settings = f.settings,
            ready = Ready(today = hoje?.let(prontos::getOrNull), others = prontos.filterIndexed { i, _ -> i != hoje }))
    }
}

object Sozinho {
    /** Este build funciona sem celular. */
    val ligado get() = BuildConfig.SOZINHO
    private val lista = ListSerializer(TreinoFeito.serializer())
    private fun arquivo(ctx: Context) = File(ctx.filesDir, "treinos.json")

    private fun ficha(ctx: Context): FichaRelogio =
        WireJson.decodeFromString(FichaRelogio.serializer(), ctx.assets.open("ficha.json").bufferedReader().use { it.readText() })

    fun feitos(ctx: Context): List<TreinoFeito> {
        val f = arquivo(ctx)
        if (!f.exists()) return emptyList()
        return try { WireJson.decodeFromString(lista, f.readText()) } catch (_: Exception) {
            // Ilegível: fica de lado em vez de ser escrito por cima.
            f.renameTo(File(ctx.filesDir, "treinos-ilegivel-${System.currentTimeMillis()}.json")); emptyList()
        }
    }

    /** O treino de hoje na tela inicial, a cada vez que o app abre. Um treino em andamento não muda. */
    fun preparar(ctx: Context) {
        if (!ligado || WearStore.state.value.workout != null) return
        val dia = Calendar.getInstance().get(Calendar.DAY_OF_WEEK) - 1
        WearStore.applySnapshotJson(WireJson.encodeToString(Snapshot.serializer(), SozinhoCore.retrato(ficha(ctx), dia, feitos(ctx))))
    }

    /** Guarda um treino terminado: primeiro num arquivo ao lado, depois troca, para nunca ficar pela metade. */
    fun guardar(ctx: Context, w: ActiveWorkout, fim: Double, hr: Pair<Int, Int>?, kcal: Double?) {
        if (!ligado || w.entries.none { e -> e.sets.any { it.done || it.sides?.L?.done == true || it.sides?.R?.done == true } }) return
        val ids = ficha(ctx).treinos.firstOrNull { it.name == w.name }?.routineIds.orEmpty()
        val todos = feitos(ctx).filter { it.workout.id != w.id } + TreinoFeito(fim, w, ids, hr?.first, hr?.second, kcal)
        val novo = File(ctx.filesDir, "treinos.json.novo")
        novo.writeText(WireJson.encodeToString(lista, todos))
        if (!novo.renameTo(arquivo(ctx))) throw java.io.IOException("treinos.json")
    }
}
