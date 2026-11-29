# Testes

## Comandos

- `npm test`: testes unitários e de rotas (Vitest/Node, sem abrir porta ou conectar ao banco).
- `npm run front:test`: testes dos módulos do navegador em JSDOM, com `fetch` e `localStorage` simulados.
- `npm run e2e`: fluxo real no Chromium via Playwright. O servidor inicia automaticamente, usa SQLite isolado em `/tmp`, remove o banco ao fim e desativa e-mail.
- `npm run coverage`: relatórios HTML/texto do servidor e do front em `coverage/`; limites mínimos configurados nos arquivos Vitest fazem o comando falhar se regredirem.
- `npm run build`: verificação TypeScript.
- `npm run typecheck:tests`: verifica também o TypeScript dos próprios testes.

Os testes rápidos (unitários, API e front) não precisam de serviços externos. O E2E exige os navegadores do Playwright instalados (`npx playwright install chromium` na primeira execução).

## Organização

- `tests/unit/`: schemas, token JWT, parsing de autenticação e regra de horário.
- `tests/api/`: rotas Express exercitadas diretamente pelo Supertest; os modelos e e-mails são dublês.
- `tests/front/`: funções do cliente de autenticação testadas em JSDOM.
- `tests/e2e/`: cadastro, login e criação de solicitação na interface com identificador único por execução.
