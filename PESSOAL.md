# Treino: versão pessoal do openGym

Cópia modificada do [openGym](https://github.com/DuarteSantos8/openGym) (commit `1160bc00`), de Duarte Santos, sob a
[AGPL-3.0](LICENSE). Modificada a partir de 28/12/2026. As animações dos exercícios têm licença separada, só para uso
não comercial e sem alteração: veja [NOTICE.md](NOTICE.md).

## O que muda

Tudo fica atrás de `VITE_PERSONAL=1`; sem ela o build é o openGym original.

- Abre direto no app, sem conta e sem servidor. Os dados ficam só no aparelho.
- Nasce em português, também sem internet, com os planos prontos traduzidos.
- Módulos desligados: coach de IA, comunidade, integrações, check-in, temas sazonais, vídeos, relógio e saúde.
  Configurações → Módulos liga qualquer um de volta.
- Visual próprio (claro, blocos pretos e um laranja; o tema escuro continua em Aparência): `frontend/src/personal.css`.
- Pede armazenamento persistente ao navegador e lembra do backup a cada 14 dias.

O código está em `frontend/src/lib/personal.ts` e `frontend/src/components/BackupReminder.jsx`.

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
