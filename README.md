# Saude Recife - API (Backend)

Projeto Integrador 3º Periodo &middot; Senac PE
**1ª Entrega: PWA + Backend + Banco de Dados** &middot; **2ª Entrega: mesma API, agora também usada pelo app mobile**

**Integrantes:** Ivan Roberto, Timóteo Batista e Filipe José.

Este repositorio contem apenas a API. Os clientes ficam em repositorios separados:
o PWA em [saude-recife-frontend](https://github.com/alvess29/saude-recife-frontend) e o
app React Native em [saude-recife-app-mobile](https://github.com/alvess29/saude-recife-app-mobile).
A API precisa estar rodando para qualquer um dos dois funcionar.

Stack: **Node.js + Express** (API REST) e **Firebase** (Firestore como banco
de dados e Firebase Authentication para login).

---

## Repositórios e READMEs do projeto

O sistema é dividido em partes que se conectam. Cada uma tem o seu README:

| Parte | O que é | Repositório | README |
|---|---|---|---|
| Backend | API REST (Node.js, Express, Firebase), usada pelo PWA e pelo app | [saude-recife-backend](https://github.com/alvess29/saude-recife-backend) | [`README.md`](README.md) (este) |
| Frontend web (1ª entrega) | PWA em HTML, CSS e JavaScript | [saude-recife-frontend](https://github.com/alvess29/saude-recife-frontend) | [`frontend/README.md`](https://github.com/alvess29/saude-recife-frontend#readme) |
| App mobile (2ª entrega) | App React Native com Expo, para os três perfis | [saude-recife-app-mobile](https://github.com/alvess29/saude-recife-app-mobile) | [`app-mobile/README.md`](https://github.com/alvess29/saude-recife-app-mobile#readme) |

Os dois front-ends consomem a mesma API e o mesmo projeto Firebase. Para o sistema funcionar, o backend precisa estar rodando.

## Divisão de responsabilidades (back-end)

Baseada nos roteiros de explicação de código das duas entregas.

| Integrante | 1ª entrega | 2ª entrega |
|---|---|---|
| **Ivan Roberto** | `middleware/auth.js`: `autenticar` e `permitir`, a segurança de toda a API (token, perfil, 401/403/404) | `modules/triagem/triagem.controller.js`: pré-triagem por IA com o Gemini (autor da pré-triagem). Também participou de outras partes do back-end e da exclusão de horários em lote (especificação e integração entre API, PWA e app) |
| **Timóteo Batista** | `modules/agendamentos/agendamentos.controller.js`: criar, listar e cancelar agendamento, com transações do Firestore | Mesma regra de agendamento, consumida pelo app |
| **Filipe José** | `utils/crudFactory.js`: fábrica de CRUD e exclusão lógica (soft delete) de clínicas, profissionais e especialidades | Mesma base, usada pelas telas de administrador do app |

Os três trabalharam em conjunto na API, então a tabela mostra o arquivo que cada um apresenta, não o único trabalho de cada um. O front-end tem equipe e README próprios: [saude-recife-frontend](https://github.com/alvess29/saude-recife-frontend#readme) e [saude-recife-app-mobile](https://github.com/alvess29/saude-recife-app-mobile#readme).


---

## 1. Estrutura do projeto

```
backend/
├── src/
│   ├── config/         conexao com Firebase, nomes das colecoes
│   ├── middleware/     autenticacao (verifica token), controle de perfil e limites de requisicao
│   ├── modules/        um modulo por recurso (routes + controller)
│   │   ├── auth/             login, cadastro de pacientes e contas da equipe
│   │   ├── clinicas/         cadastro e consulta de clinicas
│   │   ├── especialidades/   cadastro e consulta de especialidades
│   │   ├── profissionais/    cadastro e consulta de profissionais de saude
│   │   ├── disponibilidades/ horarios de atendimento do profissional
│   │   ├── agendamentos/     agendar, listar e cancelar consultas
│   │   └── triagem/          pre-triagem com IA
│   ├── utils/          crudFactory (CRUD generico), validacoes (CPF, CNPJ, e-mail) e fusoHorario (horario de Recife)
│   └── server.js       ponto de entrada
├── openapi.json        documentacao da API (OpenAPI 3), exibida em /api/docs
└── scripts/
    ├── criarAdmin.js   cria o primeiro administrador do sistema
    └── smokeTest.js    teste automatizado de ponta a ponta
```

Cada pasta de `src/modules/` tem os mesmos dois arquivos: `<modulo>.routes.js`
(endpoints e quem pode acessar) e `<modulo>.controller.js` (regras de negocio).
Para criar um modulo novo, copie uma dessas pastas e registre a rota em
`src/server.js`.

As regras do Firestore (`firestore.rules`, que bloqueiam acesso direto do
navegador) tambem ficam neste repositorio.

## 2. Requisitos da 1ª Entrega atendidos por este repositorio

| Requisito do slide | Onde esta implementado |
|---|---|
| Cadastro de Clinicas | `POST /api/clinicas` |
| Cadastro de Profissionais de Saude | `POST /api/profissionais` |
| Cadastro de Especialidades | `POST /api/especialidades` |
| Cadastro de Pacientes | `POST /api/auth/registrar-paciente` |
| Login e Autenticacao | Firebase Authentication (e-mail/senha), validado pelo middleware |
| Perfis e Controle de Acesso | `tipoUsuario` (paciente/profissional/administrador) + middleware `permitir()` |
| Criacao de conta para Profissionais/Equipe | `POST /api/auth/registrar-equipe` |
| Cadastro de Pacientes pelo Administrador | `POST /api/auth/registrar-paciente` (mesma rota usada no autocadastro) |
| Edicao de Dados de Pacientes pelo Administrador | `PUT /api/auth/pacientes/:id` |
| Exclusao de Paciente pelo Administrador | `DELETE /api/auth/pacientes/:id` (remove a conta, o perfil e o cadastro; cancela as consultas confirmadas futuras e libera os horarios; consultas passadas ficam no historico) |
| Consulta do Perfil Logado | `GET /api/auth/perfil` |
| Consulta de Clinicas/Profissionais/Especialidades | `GET /api/clinicas`, `/api/profissionais`, `/api/especialidades` |
| Cadastro de Disponibilidade do Profissional | `POST /api/disponibilidades` (um horário) e `POST /api/disponibilidades/lote` (vários dias e horários de uma vez) |
| Consulta de Horários Disponíveis | `GET /api/disponibilidades` (só mostra de hoje em diante; horários livres cujo início já passou, no fuso de Recife, ficam de fora, e `POST /api/agendamentos` recusa esses horários com `409`) |
| Exclusao de horarios em lote | `POST /api/disponibilidades/remover-lote` (corpo `{ "ids": [...] }` ou `{ "profissionalId": "..." }`). O administrador remove horarios de qualquer profissional; o profissional so os proprios (`403` caso contrario). Horarios ja reservados nunca sao apagados e vem contados em `ignorados` na resposta |
| Limpeza ao excluir profissional | `DELETE /api/profissionais/:id/permanente` tambem apaga os horarios livres do profissional (os reservados ficam, para manter o historico). `GET /api/disponibilidades` nao mostra ao paciente horarios de profissional removido ou desativado |
| Pré-triagem de Sintomas por IA | `POST /api/triagem` |
| Agendamento de Consulta | `POST /api/agendamentos` |
| Cancelamento de Agendamento | `PATCH /api/agendamentos/:id/cancelar`. Pacientes só cancelam até 24 horas antes da consulta; depois disso a API responde `409`. O administrador pode cancelar a qualquer momento. `GET /api/agendamentos` devolve `podeCancelar` e `cancelavelAte` em cada item. O prazo fica em `ANTECEDENCIA_CANCELAMENTO_MINUTOS` (`agendamentoController.js`) |
| Integracao Client-Server (API REST + JSON) | toda a pasta `src/routes` |
| Persistencia em Banco de Dados | Firebase Firestore |

Os requisitos de interface (PWA, responsividade, telas) estao documentados no
README do [repositorio do frontend](https://github.com/alvess29/saude-recife-frontend).

### Documentacao da API (Swagger)

Com o backend rodando, abra **http://localhost:3000/api/docs**. A pagina mostra
todos os endpoints (clinicas, especialidades, profissionais, pacientes,
disponibilidades, agendamentos e triagem), os campos de cada requisicao, as
respostas e os codigos de erro. Para testar uma rota protegida, clique em
**Authorize** e informe o token do Firebase (`Bearer <token>`). A especificacao
fica em `openapi.json` e deve ser atualizada quando uma rota mudar.

### Seguranca e boas praticas HTTP

- Todas as rotas, exceto `/api/saude`, `/api/auth/registrar-paciente` e `/api/auth/resolver-login`, exigem token validado no Firebase e perfil autorizado.
- `helmet` define cabecalhos de seguranca e `express-rate-limit` limita requisicoes por IP (geral, cadastro e login, e triagem por IA).
- CORS: por padrao aceita qualquer origem (bom para desenvolvimento). Em producao, defina `CORS_ORIGINS` com o endereco publicado do frontend (varios enderecos separados por virgula).
- Validacao de entrada: e-mail, CPF (11 digitos) e CNPJ (14 digitos) invalidos retornam `400`; JSON malformado retorna `400`.
- Codigos usados: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `429` e `500`, sempre com `{ "erro": "mensagem" }`.
- Depois de baixar esta versao, rode `npm install` para instalar `helmet`, `express-rate-limit` e `swagger-ui-express`.

## 3. Configurar o Firebase

1. Crie um projeto em https://console.firebase.google.com
2. Ative **Authentication > Sign-in method > E-mail/senha**.
3. Ative **Firestore Database** (modo producao).
4. Em *Configuracoes do projeto > Contas de servico*, gere uma chave privada
   (arquivo JSON) e salve como `serviceAccountKey.json` na raiz deste repositorio.
5. Publique as regras de `firestore.rules` (bloqueiam acesso direto do
   navegador; toda escrita/leitura passa pela API, que usa o Admin SDK).

As chaves web do Firebase (usadas pelo front-end para login) ficam no
repositorio do frontend, nao neste.

## 4. Configurar a pré-triagem por IA (opcional)

A aba "Agendar consulta" do paciente tem um assistente que faz algumas
perguntas sobre os sintomas e recomenda a especialidade adequada, usando a
API gratuita do Google Gemini. Sem essa chave configurada, o resto do
sistema funciona normalmente, só a pré-triagem fica indisponível.

1. Crie uma chave gratuita em https://aistudio.google.com/apikey (só
   precisa de uma conta Google, sem cartão de crédito).
2. Se a pasta do backend ainda nao tem um arquivo `.env`, crie um copiando o
   modelo (`copy .env.example .env` no Windows). No `.env`, preencha:
   ```
   GEMINI_API_KEY=sua-chave-aqui
   ```
3. Reinicie o backend (o `.env` so e lido na inicializacao). O arquivo `.env`
   e secreto e ja esta no `.gitignore`: nunca o envie ao GitHub.
4. (Opcional) O modelo padrao e `gemini-3.6-flash`. Para usar outro, defina
   `GEMINI_MODEL` no `.env`. Na hospedagem (Render), crie `GEMINI_API_KEY` e,
   se quiser, `GEMINI_MODEL` em Environment.

Essa funcionalidade usa o `fetch` nativo do Node, por isso é necessário
**Node 18 ou superior** rodando o backend.

## 5. Rodar o backend

O arquivo `.env` e **opcional** para o Firebase: se voce colocou
`serviceAccountKey.json` na raiz do projeto (passo 4 da seção anterior), o
backend encontra ele sozinho. Ele passa a ser necessário apenas se você for
usar a pré-triagem por IA (seção 4 acima).

```bash
npm install
node scripts/criarAdmin.js "Seu Nome" admin@saude-recife.com SenhaForte123
npm start
```

Se der erro `credenciais do Firebase nao encontradas`, confira se o arquivo
esta exatamente em `serviceAccountKey.json` (mesmo nivel do `package.json`,
nome exato, extensao `.json`).

A API sobe em `http://localhost:3000`. Teste com `GET http://localhost:3000/api/saude`.

## 6. Como testar

### 6.1 Teste automatizado (smoke test)

Com o Firebase real configurado, existe um script que executa o fluxo
completo (especialidade, clinica, profissional, horario, paciente, agendamento
e cancelamento) via linha de comando:

```bash
FIREBASE_API_KEY=SUA_WEB_API_KEY \
ADMIN_EMAIL=admin@saude-recife.com \
ADMIN_SENHA=SenhaForte123 \
node scripts/smokeTest.js
```

- `FIREBASE_API_KEY` fica em *Configuracoes do projeto > Geral > Chave de API
  da Web* no Console do Firebase.
- `ADMIN_EMAIL`/`ADMIN_SENHA` sao os dados do administrador criado com
  `scripts/criarAdmin.js`.

O script imprime o resultado de cada etapa no terminal.

### 6.2 Testar a API sem o front-end (curl)

```bash
# Rota publica
curl http://localhost:3000/api/saude

# Cadastro de paciente (nao exige token)
curl -X POST http://localhost:3000/api/auth/registrar-paciente \
  -H "Content-Type: application/json" \
  -d '{"nome":"Ana Teste","email":"ana@teste.com","senha":"123456","cpf":"11122233344"}'
```

Rotas protegidas exigem `Authorization: Bearer <idToken>`. Para obter um
`idToken` rapidamente fora do navegador, use o endpoint REST do Firebase Auth:

```bash
curl -X POST "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=SUA_WEB_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"email":"ana@teste.com","password":"123456","returnSecureToken":true}'
```

### 6.3 Teste manual completo (backend + frontend)

O checklist passo a passo que cobre os dois repositorios juntos esta no
README do [frontend](https://github.com/alvess29/saude-recife-frontend).

## 7. Publicar no Render

1. No Render, crie um **Web Service** ligado ao repositorio `saude-recife-backend` (branch `main`).
2. Configuracao: Runtime **Node**, Build Command `npm install`, Start Command `npm start` e Health Check Path `/api/saude`.
3. Em **Environment**, crie as variaveis:
   - `FIREBASE_SERVICE_ACCOUNT_JSON`: conteudo do `serviceAccountKey.json` em uma unica linha. Para gerar, rode na pasta do backend: `node -e "console.log(JSON.stringify(require('./serviceAccountKey.json')))"`.
   - `GEMINI_API_KEY`: chave da pre-triagem por IA.
   - `CORS_ORIGINS`: endereco publicado do frontend, sem barra no final (ex.: `https://saude-recife.netlify.app`).
4. Depois do deploy, teste `https://SEU-SERVICO.onrender.com/api/saude` e a documentacao em `/api/docs`.

Servicos gratuitos costumam hibernar depois de um tempo sem uso, e a primeira
chamada demora. Abra a URL da API alguns minutos antes de uma apresentacao.

