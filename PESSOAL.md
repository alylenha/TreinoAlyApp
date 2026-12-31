# Treino: versão pessoal do openGym

Cópia modificada do [openGym](https://github.com/DuarteSantos8/openGym) (commit `1160bc00`), de Duarte Santos, sob a
[AGPL-3.0](LICENSE). Modificada a partir de 28/12/2026. As animações dos exercícios têm licença separada, só para uso
não comercial e sem alteração: veja [NOTICE.md](NOTICE.md).

## O que muda

Tudo fica atrás de `VITE_PERSONAL=1`; sem ela o build é o openGym original.

- Três telas: **Hoje** (treino do dia, pilates, natação), **Plano** (semana, fichas, importar ficha) e **Evolução**
  (medidas, mapa dos músculos treinados, histórico). Mais o treino em andamento e os Ajustes (tema e backup).
- Em Hoje, a frequência (`Frequencia.jsx`): um quadrado por dia, laranja quando houve musculação, pilates ou outra atividade.
  Filtros: ano, mês (com setas para os anteriores) e últimos 90 dias, o padrão. Passar o dedo mostra a data e o que foi feito.
- Em Plano, a semana é um quadro com uma coluna por dia (`Semana.jsx`): segurar e arrastar uma ficha muda o dia, e tocar nela
  abre a lista de dias. Cada ficha é um card com os exercícios dentro.
- Cronômetro circular no treino (`Mostrador.jsx`): o centro começa e termina a série, o anel gira para mudar peso e
  repetições. Os toques vibram (`tato.jsx`) e o som vem desligado; volta em Ajustes.
- Boneco com as medidas (`Boneco.jsx`): os contornos do MuscleMap são movidos ponto a ponto (`forma.ts`, `corpo.ts`) conforme
  peso, gordura e circunferências, com as diferenças ampliadas 1,5 vez. O que falta medir é estimado. Os arquivos originais
  não mudam. "Culote" é um campo novo em `lib/measurements.js`.
- Meta (`Meta.jsx`): puxar as áreas do boneco define a meta, com limites e avisos; `planoDaMeta.ts` monta por regras fixas a
  semana de musculação, pilates e natação. Só entra na semana depois do ok, e dá para voltar à semana de antes.
- Ajustar cada medida (`Ajustar.jsx`, em Evolução): digitar ou usar − e + em cada medida, no corpo de agora (grava no dia de hoje)
  e na meta. Só o que foi mexido é salvo; estimativas não viram registro.
- Abre direto no app, sem conta e sem servidor. Os dados ficam só no aparelho.
- Horários de musculação, pilates e natação em Plano (`Horarios.jsx`), levados para a agenda Google (`google.js`, contas em
  `agenda.ts`). O app entra direto no Google pelo navegador, sem servidor, e só mexe na agenda "Treinos", que ele cria. O
  botão aparece quando `CLIENTE`, em `google.js`, tem o ID do cliente OAuth. Uma série que muda termina ontem e outra começa.
- Em português, também sem internet. Pede armazenamento persistente e lembra do backup a cada 14 dias.
- As animações dos exercícios passam de uma imagem para a outra aos poucos e com menos tempo paradas. É só a exibição
  (`pessoal/ClipeFluido.jsx`, ritmo em `clipe.ts`): os arquivos de `catalogue/media/` continuam sem alteração.
- Visual próprio (claro, blocos pretos e um laranja, com tema escuro): `frontend/src/personal.css`.

O código das telas está em `frontend/src/pessoal/`; as contas ficam em `dados.ts`, com testes ao lado. No build pessoal,
`vite.config.js` troca `App.jsx` por `pessoal/AppPessoal.jsx`. Os dados são os mesmos do openGym, no mesmo formato.

### Trazer um recurso de volta

As telas completas do openGym continuam em `frontend/src/views/`, fora do build. Para voltar com uma, importe-a em
`pessoal/AppPessoal.jsx` e acrescente a rota. `components/BackupReminder.jsx` e `components/WeekDial.jsx` são da primeira
versão pessoal e hoje não são usados por ela.

## Comandos

```bash
cd frontend
npm ci
npm run build:pessoal   # gera frontend/dist, pronto para qualquer hospedagem estática com HTTPS
npm test
```

## Vercel

`vercel.json` já diz como instalar, montar e publicar: basta importar este repositório na Vercel, sem mudar nada na tela.
Ele usa `builds` de propósito: sem isso a Vercel transforma cada arquivo da pasta `api/` (o servidor do openGym) em função.
Cada push no branch `pessoal` publica de novo. O endereço é público, mas não carrega dado nenhum: tudo fica no aparelho.
