# O relógio do Aly (Wear OS, sem celular)

O app Wear OS do openGym (docs/WEAR_OS.md) montado com `-PtreinoAly`: a ficha vai dentro do app e nada
passa pelo celular, porque o Aly usa iPhone e o Data Layer só liga a um Android. Precisa de Wear OS 3 (API 30) ou mais novo.

- Faz: treino do dia pelo dia da semana, os outros treinos, contagem 3-2-1, séries com carga e repetições, descanso com
  vibração, batimentos se o relógio permitir. A carga nova segue para as séries seguintes e volta no próximo treino.
- Guarda cada treino feito em `files/treinos.json`, no relógio. **Ainda não envia ao iPhone**: falta o Aly escolher o caminho.
  Desinstalar o app apaga esse arquivo.
- Não faz: progressão automática, registrar cardio, bloco (Tile) e mostrador.
- Código: `Sozinho.kt` (testes em `SozinhoTest.kt`) e os desvios `Sozinho.ligado`. Sem a propriedade, é o app original.

## Trocar a ficha

Substitua `frontend/android/wear/src/treinoaly/treino-aly.json` e rode, em `frontend/`:
`ATUALIZAR_RELOGIO=1 npx vitest run src/pessoal/ficha-relogio.test.js`

## Montar

Em `frontend/android`, com JDK 17+, `ANDROID_HOME` (platform 36, build-tools 35) e acesso a `dl.google.com`:

```bash
gradle -PtreinoAly :wear:testDebugUnitTest
gradle -PtreinoAly :wear:assembleRelease     # sai sem assinatura: zipalign e apksigner em seguida
```

Assine sempre com a mesma chave (fora do repositório). Com outra, o relógio recusa a atualização e só aceita
desinstalando, o que apaga os treinos.

## Instalar

No relógio: Configurações → Sobre → tocar 7 vezes no número da versão → Opções do desenvolvedor → Depuração por Wi-Fi.
No computador, na mesma rede: `adb pair IP:PORTA`, `adb connect IP:PORTA`, `adb install -r treino-relogio.apk`.
