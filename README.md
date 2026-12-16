# PCED — Portal Campo Escola Digital

Site do Grupo de Pesquisa Petro-Energia (UFBA / SENAI CIMATEC) e da Plataforma PCED.

| Camada         | Tecnologia                       | Pasta       | Endereço local            |
| -------------- | -------------------------------- | ----------- | ------------------------- |
| Front-end      | Next.js + TypeScript (Node.js)   | `frontend/` | http://localhost:3000     |
| Back-end / API | Django                           | `backend/`  | http://127.0.0.1:8000     |
| Banco de dados | PostgreSQL                       | —           | `127.0.0.1:5433` (Docker) |

O conteúdo do site (equipe, patrocinadores, campos, módulos, regulação, screening e
termo jurídico) fica no PostgreSQL e é editado pelo **admin do Django**. Os cadastros
de acesso RV e as manifestações de interesse também são gravados no banco.

Para o site funcionar, os **três** precisam estar rodando: banco, Django e Next.js.

### O que tem no site

| Página | Endereço | Conteúdo |
| ------ | -------- | -------- |
| Grupo de Pesquisa | `/` | Apresentação, linhas de pesquisa, números da plataforma, equipe, publicações e parceiros |
| Plataforma PCED | `/plataforma` | Mapa interativo da Bacia do Recôncavo (filtros, camadas e gaveta com dados da ANP, acervo e entrevistas), portais RV, 11 módulos de formação, linha do tempo regulatória, screening de novos usos do subsolo e assistente de IA |
| Simulador RV | `/simulador` | Gêmeos digitais do bombeio mecânico de Quiambina (carta dinamométrica e falhas) e da estação de gás de Fazenda Mamoeiro; `?campo=mamoeiro` abre direto no gás |

Detalhes técnicos do front-end em [frontend/README.md](frontend/README.md).

---

## 1. Instale os programas (uma vez só)

| Programa | Versão | Para que serve | Como conferir |
| -------- | ------ | -------------- | ------------- |
| [Node.js](https://nodejs.org/) | 20.9 ou mais nova (recomendado 24) | front-end | `node -v` |
| [Python](https://www.python.org/downloads/) | 3.12 ou mais nova | back-end | `python --version` |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) **ou** [PostgreSQL](https://www.postgresql.org/download/) | PostgreSQL 15+ | banco de dados | `docker --version` ou `psql --version` |

> No Windows, marque **"Add Python to PATH"** ao instalar o Python.

Os comandos abaixo são para o **PowerShell**, abertos na pasta do projeto (`PCED`).
Onde o Git Bash, Linux ou macOS usam um comando diferente, ele aparece logo abaixo.

---

## 2. Primeira configuração (uma vez só)

### 2.1 Crie o arquivo `.env`

Ele guarda as configurações do Django e do banco. O padrão já funciona com o Docker.

```powershell
Copy-Item .env.example .env
```

Git Bash / Linux / macOS: `cp .env.example .env`

### 2.2 Prepare o banco de dados

Escolha **uma** das opções.

**Opção A — Docker (mais simples)**

1. Abra o **Docker Desktop** e espere aparecer "Engine running".
2. Suba o banco:

   ```powershell
   docker compose up -d
   ```

3. Confira se ele ficou `healthy`:

   ```powershell
   docker compose ps
   ```

Não precisa mudar nada no `.env`: o Docker cria o banco `pced` com o usuário e a senha
de lá, na porta **5433**.

**Opção B — PostgreSQL instalado no computador**

1. Abra o `psql` como administrador (pede a senha do usuário `postgres` definida na instalação):

   ```powershell
   psql -U postgres
   ```

2. Crie o usuário e o banco (troque `sua_senha`):

   ```sql
   CREATE USER pced WITH PASSWORD 'sua_senha' CREATEDB;
   CREATE DATABASE pced OWNER pced;
   \q
   ```

3. No `.env`, ajuste:

   ```ini
   POSTGRES_PASSWORD=sua_senha
   POSTGRES_PORT=5432
   ```

### 2.3 Instale o back-end (Django)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py configurar_perfis
python manage.py seed_pced
python manage.py createsuperuser
python manage.py configurar_2fa SEU_USUARIO
cd ..
```

Git Bash: troque a ativação por `source .venv/Scripts/activate`.
Linux / macOS: `source .venv/bin/activate`.

O que cada comando faz:

- `migrate` cria as tabelas no PostgreSQL;
- `seed_pced` carrega o conteúdo inicial do site (equipe, campos, módulos…);
- `createsuperuser` cria seu login do painel de administração (pede usuário, e-mail e uma
  senha de pelo menos 12 caracteres);
- `configurar_2fa` cadastra a **autenticação em dois fatores** desse usuário: mostra um QR code
  para ler com um app autenticador no celular (Google Authenticator, Microsoft Authenticator,
  Authy…) e 8 **códigos de recuperação** de uso único. Guarde os códigos em local seguro.

> Para quem desenvolve: `pip install -r requirements-dev.txt` instala também o Ruff (lint e
> formatação) e o pip-audit (vulnerabilidades nas dependências).

> Se o PowerShell disser que a execução de scripts está desabilitada, rode uma vez
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` e tente de novo.

### 2.4 Instale o front-end (Node.js)

```powershell
cd frontend
npm install
cd ..
```

O front-end já procura o Django em `http://127.0.0.1:8000`. Só se ele estiver em outro
endereço, copie `frontend/.env.example` para `frontend/.env.local` e ajuste `BACKEND_URL`.

### 2.5 Dependências sempre em dia (recomendado)

Ative os ganchos do git do projeto (uma vez em cada clone):

```powershell
git config core.hooksPath .githooks
```

A partir daí, depois de `git pull`, `git pull --rebase` ou da troca de branch, o git confere se
`backend/requirements.txt` ou `frontend/package-lock.json` mudaram e, só nesse caso, roda
sozinho o `pip install` (no `backend/.venv`) ou o `npm install`. Sem isso, um pacote novo no
`requirements.txt` derruba o Django com `ModuleNotFoundError` até alguém instalar à mão.
Se o pull trouxer migrações novas do banco, o gancho também roda `python manage.py migrate`
(com o PostgreSQL ligado). Sem isso, as telas que usam tabelas novas respondem "Erro 500".

---

## 3. Rodando o site (todo dia)

Você vai precisar de **dois terminais** abertos na pasta do projeto.

**Antes:** garanta que o banco está no ar. Com Docker, abra o Docker Desktop e rode
`docker compose up -d`. O PostgreSQL instalado já inicia sozinho com o Windows.

> Puxou mudanças da equipe (`git pull`)? Se os ganchos da seção 2.5 estão ativos, as
> dependências novas já foram instaladas. Se não estão, rode `git config core.hooksPath .githooks`
> uma vez, ou instale à mão: `pip install -r requirements.txt` em `backend` e `npm install`
> em `frontend`.

**Terminal 1 — back-end (Django)**

```powershell
cd backend
.venv\Scripts\Activate.ps1
python manage.py runserver
```

Deixe aberto. Ele deve mostrar `Starting development server at http://127.0.0.1:8000/`.
Esse endereço é só da API e do admin: abrindo `http://127.0.0.1:8000/` você é levado ao site
(`FRONTEND_URL` no `.env`, por padrão http://localhost:3000).

**Terminal 2 — front-end (Next.js)**

```powershell
cd frontend
npm run dev
```

Deixe aberto também. Agora acesse:

| Página | Endereço |
| ------ | -------- |
| Grupo de Pesquisa | http://localhost:3000/ |
| Plataforma PCED | http://localhost:3000/plataforma |
| Simulador RV | http://localhost:3000/simulador |
| Painel de administração | http://127.0.0.1:8000/admin/ (ou http://localhost:3000/admin/) |

O Next repassa `/api` (e, no desenvolvimento, `/admin`) ao Django: o navegador fala só com
o endereço do site. Os endereços antigos (`/pced.html`, `/rv.html`) redirecionam para os novos.

Para parar, pressione `Ctrl + C` em cada terminal. Com Docker, `docker compose stop`
desliga o banco sem apagar os dados.

---

## 4. Editando o conteúdo

Entre em http://127.0.0.1:8000/admin/ com o usuário criado no `createsuperuser`. O login
tem duas etapas: informe usuário e senha e clique em entrar; na tela seguinte, escolha o
dispositivo (**App autenticador** ou **Códigos de recuperação**) e digite o código.

- Trocou de celular ou perdeu o acesso? Quem tem acesso ao servidor roda
  `python manage.py configurar_2fa SEU_USUARIO --recriar`.
- Errou a senha 5 vezes? O login daquele usuário fica bloqueado naquele IP por 1 hora
  (proteção contra força bruta). Para liberar antes: `python manage.py axes_reset`.
- No seu computador, dá para desligar o 2FA com `ADMIN_REQUIRE_2FA=false` no `.env`.
  Em produção ele é sempre obrigatório.

Ali você edita membros, patrocinadores, campos (com os trabalhos acadêmicos),
módulos, ritos regulatórios, tecnologias de screening e o termo jurídico, e vê os
**cadastros de acesso RV** feitos pelo site. As mudanças aparecem no site em até
**1 minuto** (o Next guarda o conteúdo em cache por 60 segundos para não consultar o
Django a cada visita); depois disso, basta recarregar a página.

### Contas da plataforma (login com senha)

Quem usa o site cria uma conta com e-mail e senha (mínimo de 12 caracteres) em **Entrar →
Criar conta**. O tipo do cadastro vem do perfil escolhido: representantes de empresa ou de órgão
público são cadastros institucionais (informam o cargo) e os demais são pessoa física — não há
mais a escolha separada de "tipo de cadastro". O progresso da Minha Área (módulos, conquistas, histórico, perfil complementar)
fica salvo na conta e aparece em qualquer navegador. Essas contas nunca entram no admin
(não são "membros da equipe"). Erros de senha repetidos bloqueiam o login por 1 hora, como
no admin.

Em produção, o endereço do site (Vercel) precisa estar em `CSRF_TRUSTED_ORIGINS` (ou em
`FRONTEND_URL`) no Render; sem isso, o login e o cadastro respondem "Sua sessão expirou".

### Fóruns (com mediação)

Em `/forum`, quem tem conta abre tópicos e responde. Tudo nasce **aguardando moderação** e só
fica público depois de aprovado no admin em **Fóruns e colaboração** (ação "Aprovar e
publicar"; ao recusar, preencha o motivo, que aparece para quem escreveu). A mediação pode
fixar tópicos e destacar respostas. O texto enviado não é editável pela equipe.

### Desafios (fórum das empresas)

Em `/desafios`, empresas e instituições publicam **desafios** (proposta, data de entrega,
forma de envio da resolução e etapas com prazos) e **publicações** (avisos, oportunidades).
Só contas do tipo "Empresa ou instituição" veem o botão de nova publicação, e tudo passa
pela moderação em **Desafios e publicações das empresas** no admin. A equipe também pode
cadastrar um desafio direto pelo admin, já com status "Publicado".

Quem tem conta confirma participação e, quando a forma de envio é "pela plataforma", envia o
link da resolução até a data de entrega. Nos envios por e-mail ou formulário externo, a
página mostra o destino. A proponente vê, na página do desafio, quem participa (nome,
instituição e resolução, sem e-mail). A página inicial mostra o **Painel dos desafios**:
os mais recentes primeiro, aberto/encerrado e o total já lançado.

### Perfis da equipe (permissões por função)

`python manage.py configurar_perfis` cria (ou atualiza) quatro perfis de acesso, cada um
só com as permissões da sua função. O comando roda sozinho em cada deploy do Render.

| Perfil | O que pode fazer no admin |
|---|---|
| **Moderador** | Moderar os fóruns, os desafios das empresas e as demandas de colaboração; ler o conteúdo |
| **Pesquisador** | Incluir e editar conteúdo científico, módulos e a base de conhecimento do assistente |
| **Desenvolvedor** | Ler tudo, inclusive uso do assistente, cadastros e registro de ações (suporte) |
| **Administrador** | Gerenciar conteúdo, termos e contas da equipe; ler cadastros e registro de ações |

Para dar um perfil a alguém: **Usuários → (pessoa)**, marque **Membro da equipe** e escolha
o grupo. Ninguém altera ou apaga cadastros de visitantes nem o **Registro de ações** (tudo
que a equipe faz no admin fica gravado ali). Os **Indicadores da plataforma** (números
agregados, sem dados pessoais) aparecem no topo do painel para Administrador e
Desenvolvedor. Use superusuário só para manutenção.

### Screening de novos usos do subsolo

O simulador de screening (em `/plataforma#screening`) segue a fase 1 do método de Câmara &
Gálvez-Martos (2022): escolha o campo, ajuste os pesos dos 8 temas e, se quiser, mostre só
as tecnologias comprovadas ou maduras (ESTMAP). Tecnologias que não atendem a algum critério
eliminatório (Go/No-Go) aparecem como eliminadas, com o motivo; cada cartão abre a tabela dos
critérios avaliados no campo. O botão **Emitir Relatório Técnico Preliminar** abre o
relatório numa nova janela (pronto para imprimir ou salvar em PDF).

Os dados vêm do admin, em **Conteúdo do site**:

- **Parâmetros do screening**: o catálogo (Go/No-Go ou Desempenho), com o tema e de onde vem
  o valor no campo (ex.: `anpData.profundidadeMediaM`);
- **Referências do screening**: a bibliografia citada nas regras;
- **Tecnologias de screening**: em cada uma, `regras` (faixas Go/No-Go com a referência) e
  `maturidade` (classe ESTMAP);
- **Campos**: em `reservatorio`, porosidade, permeabilidade, espessuras e viscosidade, com a
  `fonte` dos valores. Os valores do seed são **ilustrativos**; substitua-os por dados de
  poço/ANP de cada campo.

#### Agente Geológico de ML

Logo abaixo do simulador fica o **Agente Geológico** (`/plataforma#agente-geologico`), focado
no tema Geologia da planilha do método (`aplicacao_ut.xlsx`, aba *Register*). Ele aplica as
mesmas regras Go/No-Go de geologia da planilha às seis tecnologias (EOR-CO2, CCS, CAES, USG NG,
USG H2 e USG P2G). Quando falta um dado, não descarta o reservatório: estima o que falta com um
modelo aprendido dos intervalos do Recôncavo, simula milhares de cenários e mostra a chance de
cada tecnologia passar, a faixa da nota, o dado que mais vale medir e os intervalos reais mais
parecidos. O painel também traz a qualidade do modelo, uma validação cruzada e uma lista de
pontos das fórmulas da planilha que merecem revisão. Cada tecnologia recebe um parecer
(favorável, com ressalvas, inconclusivo ou desfavorável) com a justificativa.

No fim do painel, **Gerar relatório em PDF** baixa o relatório completo do caso: parecer geral
e recomendações, dados do reservatório, resultado e parecer de cada tecnologia, os gráficos
(em vetor), os análogos, o método com a qualidade do modelo, as notas de auditoria e as
referências. O PDF é montado no próprio navegador, sem servidor e sem biblioteca externa
(`frontend/src/lib/pdf/`).

O agente é uma ferramenta de machine learning em Python que roda no Django
(`backend/apps/geoagent/`, com numpy e scikit-learn, já no `requirements.txt`). Para cada
relação entre propriedades (porosidade × profundidade, permeabilidade × porosidade e
profundidade, grau API × fluido, viscosidade × grau API) ele treina uma regressão linear
bayesiana e um processo gaussiano e fica com o que prevê melhor fora da amostra (validação
cruzada em 10 partes). O modelo é treinado na primeira chamada de cada processo do Django
(alguns segundos) e fica em memória; cada análise simula 3.000 cenários em cerca de 0,2 s. O
front-end (`frontend/src/domain/geoagent/`) só chama a API e desenha o resultado:

| Rota | O que faz |
| ---- | --------- |
| `GET /api/geoagent/` | Intervalos de treino, regras das tecnologias, notas de auditoria e o resumo do modelo |
| `POST /api/geoagent/analise/` | Analisa um reservatório (`{"entradas": {...}, "excluirId": "r84"}`); limite `RATE_LIMIT_GEOAGENT_ANALYSIS` (padrão 60/min) |
| `GET /api/geoagent/validacao/<cenário>/` | Validação deixa-um-fora (`perm`, `selo`, `estrutura`, `minimo`); limite `RATE_LIMIT_GEOAGENT_VALIDATION` (padrão 20/h) |

Os dados de treino vêm da planilha e ficam em
`backend/apps/geoagent/dados/intervalos-reconcavo.json`. Se ela mudar, gere o JSON de novo
(precisa do `openpyxl`) e reinicie o Django:

```powershell
pip install openpyxl
python scripts/extrair_geologia_planilha.py aplicacao_ut.xlsx
```

Para voltar ao conteúdo original do seed (isso **sobrescreve** as edições nesses itens):

```powershell
cd backend
.venv\Scripts\Activate.ps1
python manage.py seed_pced --force
```

---

## 5. Assistente de IA (RAG)

O chat "Assistente IA" da página da plataforma responde perguntas com base no
conteúdo do site (campos, dados da ANP, trabalhos acadêmicos, módulos, regulação,
screening, termo jurídico) **e nos documentos que você enviar**. Ele funciona assim:

1. a pergunta é buscada na **base de conhecimento** do PostgreSQL (busca em português,
   sem custo de API);
2. os trechos mais relevantes vão, numerados, para o **Claude** (modelo da Anthropic),
   que escreve a resposta citando as fontes como [1], [2]…;
3. a resposta aparece em tempo real no chat, com links para as fontes.

### 5.1 Ativando a IA (chave da API)

Sem chave, o chat funciona em **modo de demonstração**: mostra os trechos da base mais
relevantes para a pergunta, sem gerar texto. Para ativar a IA:

1. Crie uma conta em https://console.anthropic.com (a **API** é cobrada à parte da
   assinatura do claude.ai; a assinatura não serve para o site).
2. Em **Billing**, adicione créditos e defina um **limite de gasto mensal** e alertas por e-mail.
3. Em **API Keys**, crie uma chave (uma para desenvolvimento, outra para produção).
4. No `.env` da raiz do projeto, preencha:

   ```ini
   ANTHROPIC_API_KEY=sk-ant-...
   ```

5. Reinicie o Django (`Ctrl + C` no Terminal 1 e `python manage.py runserver` de novo).

A chave fica **só no servidor**: nunca a coloque no código, no front-end nem no GitHub
(o `.env` já está no `.gitignore`).

**Trocar de conta depois** (por exemplo, para a conta da instituição): gere uma chave na
conta nova, substitua `ANTHROPIC_API_KEY` no `.env`, reinicie o Django e **revogue a chave
antiga** no Console. Nenhum código muda, e a base de conhecimento continua no seu banco.

### 5.2 Escolhendo o modelo

`ASSISTANT_MODEL` no `.env` define o modelo. Preços aproximados por 1.000 perguntas
(cerca de 8 mil tokens enviados e 500 recebidos por pergunta):

| Modelo | `ASSISTANT_MODEL` | Custo aproximado |
| ------ | ----------------- | ---------------- |
| Claude Haiku 5.5 (mais barato, bom para desenvolvimento) | `claude-haiku-5-5` | ~US$ 1 |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | ~US$ 20 |
| Claude Opus 5.5 (mais capaz, padrão) | `claude-opus-5-5` | ~US$ 40 |

Com Opus e Sonnet, o assistente usa o *fallback* do servidor da Anthropic: se o modelo
recusar uma pergunta por política de segurança, outro modelo recomendado tenta responder.

### 5.3 Proteções de custo e de abuso

Todas configuráveis no `.env` (veja `.env.example`):

| O quê | Variáveis | Padrão |
| ----- | --------- | ------ |
| Teto de gasto da aplicação (ao atingir, entra o modo de demonstração) | `ASSISTANT_DAILY_BUDGET_USD`, `ASSISTANT_MONTHLY_BUDGET_USD` | US$ 2/dia, US$ 30/mês |
| Perguntas por usuário (identificado pelo hash do IP) | `ASSISTANT_RATE_PER_MINUTE`, `ASSISTANT_RATE_PER_DAY` | 6/min, 40/dia |
| Tamanho máximo da pergunta e da resposta | `ASSISTANT_MAX_QUESTION_CHARS`, `ASSISTANT_MAX_TOKENS` | 800 caracteres, 2.048 tokens |
| Respostas reaproveitadas para perguntas repetidas | `ASSISTANT_CACHE_DAYS` | 7 dias |
| CAPTCHA anti-robô (Cloudflare Turnstile, recomendado em produção) | `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | desligado |

Se a IA não puder responder (sem chave, **créditos esgotados**, teto atingido ou
instabilidade da API), o usuário não vê erro: recebe os trechos da base com links.
No admin, **Uso do assistente** mostra cada pergunta (sem guardar o texto nem o IP),
o motivo quando a IA não respondeu e o **gasto estimado do mês**.

### 5.4 Adicionando os seus documentos

No admin, em **Documentos da base de conhecimento → Adicionar**, envie um **PDF, TXT ou
MD** (o texto é extraído automaticamente) ou cole o conteúdo no campo Texto. Ao salvar,
a base é reindexada e o assistente já passa a usar o documento. PDFs escaneados como
imagem não têm texto: cole o conteúdo manualmente.

O site reindexa sozinho quando qualquer conteúdo é alterado no admin. Depois de uma carga
direta no banco, reindexe manualmente:

```powershell
cd backend
.venv\Scripts\Activate.ps1
python manage.py index_knowledge
```

---

## 6. Problemas comuns

| Sintoma | Causa provável | O que fazer |
| ------- | -------------- | ----------- |
| Aviso vermelho no site: "Não foi possível carregar os dados do servidor" | Django parado | Inicie o Terminal 1 (`python manage.py runserver`) e recarregue a página |
| `connection refused` / `Connection to server at "localhost", port 5433 failed` | Banco parado | Abra o Docker Desktop e rode `docker compose up -d` (ou inicie o serviço do PostgreSQL) |
| `password authentication failed for user "pced"` | Senha do `.env` diferente da do banco | Corrija `POSTGRES_PASSWORD` no `.env` |
| `ImproperlyConfigured: A variável de ambiente DJANGO_SECRET_KEY é obrigatória…` | Configurações de produção sem as variáveis obrigatórias | Defina-as (seção 8) ou, no seu computador, use `manage.py` (que já usa `config.settings.dev`) |
| Login do admin pede "Please select a device" | 2FA obrigatório | Escolha o dispositivo e digite o código do app (seção 4); sem dispositivo, rode `configurar_2fa` |
| Login do admin responde "Account locked" / erro 429 | Bloqueio após 5 senhas erradas | Espere 1 hora ou rode `python manage.py axes_reset` |
| Site mostra "Você atingiu o limite…" | Limites de uso das rotas públicas (proteção contra spam) | Espere o período indicado; os valores ficam no `.env` |
| `relation "portal_field" does not exist` | Tabelas não criadas | `python manage.py migrate` e depois `python manage.py seed_pced` |
| Cadastro da plataforma responde "Erro 500" e o Django mostra `column "tipo_conta" … does not exist` (ou outra coluna que não existe) | Migração nova ainda não aplicada no seu banco depois de um `git pull` | Em `backend`, com o ambiente ativado: `python manage.py migrate` e reinicie o Django |
| Site abre, mas sem membros, campos ou módulos | Banco vazio | `python manage.py seed_pced` |
| Mudança feita no admin não aparece no site | Cache de conteúdo do Next (60 s) | Espere 1 minuto e recarregue a página |
| `No module named 'django'` | Ambiente virtual não ativado | `.venv\Scripts\Activate.ps1` dentro de `backend` |
| `ModuleNotFoundError: No module named '…'` (ex.: `whitenoise`) logo depois de um `git pull`, ou o Agente Geológico e o resto do site param de carregar | Pacote novo no `requirements.txt` ainda não instalado | Em `backend`, com o ambiente ativado: `pip install -r requirements.txt` e reinicie o Django. Para não acontecer de novo, ative os ganchos uma vez: `git config core.hooksPath .githooks` (seção 2.5) |
| `'next' não é reconhecido…` | Dependências do front-end não instaladas | `npm install` dentro de `frontend` |
| `Port 3000 is already in use` | Outro `npm run dev` aberto | Feche o outro terminal |
| Site abre, mas o chat ou o cadastro dão erro de conexão | Django parado ou `BACKEND_URL` errado | Inicie o Terminal 1; confira `frontend/.env.local` (veja `frontend/.env.example`) |
| Chat mostra "Modo de demonstração" | `ANTHROPIC_API_KEY` vazia no `.env` | Siga a seção 5.1 e reinicie o Django |
| Chat responde só com trechos da base | Créditos esgotados, teto atingido ou API instável | Veja o motivo no admin em **Uso do assistente** |
| `text search configuration "pt_unaccent" does not exist` | Migrações pendentes | `python manage.py migrate` e depois `python manage.py index_knowledge` |

---

## 7. Testes

Com o banco no ar:

```powershell
cd backend
.venv\Scripts\Activate.ps1
python manage.py test
ruff check .
ruff format --check .
```

`ruff` vem do `requirements-dev.txt`.

Front-end:

```powershell
cd frontend
npm run lint           # ESLint (inclui as regras de segurança do projeto)
npm run format:check   # Prettier
npm run typecheck      # TypeScript
npm test               # Vitest: domínio, segurança e componentes
npm run e2e            # ponta a ponta (Playwright); precisa do Django no ar com o seed
```

O `npm run e2e` gera um build de produção e sobe um servidor próprio na porta **3100**
(pode rodar com o `npm run dev` aberto). Ele testa as três páginas no desktop e no celular:
CSP sem violações, cabeçalhos de segurança, endereços antigos, filtros e gaveta do mapa,
screening e relatório, termo, cadastro RV (com respostas simuladas, sem gravar no banco),
assistente e simulador. Na primeira vez, baixe o navegador: `npx playwright install chromium`.
Os mesmos comandos (mais `check --deploy`, `pip-audit` e `npm audit`) rodam no GitHub a cada
push, em `.github/workflows/ci.yml`.

Os testes do assistente usam uma IA simulada: **não gastam créditos** nem precisam de chave.
Os testes criam um banco temporário no mesmo PostgreSQL. Por isso o usuário precisa da
permissão `CREATEDB`: o usuário do Docker já tem, e na Opção B ela foi dada no `CREATE USER`.

---

## 8. Gerando a versão de produção

```powershell
cd frontend
npm run build
npm start          # confere o build localmente em http://localhost:3000 (Django no ar)
```

Hoje o site publicado roda na **Vercel** (front-end) e no **Render** (API, `render.yaml`):
cada push no branch `nextjs-typescript` atualiza os dois. A alternativa preparada para migrar
é um **servidor único com Docker Compose na AWS (Lightsail)**: o
`docker-compose.prod.yml` sobe Caddy (HTTPS automático), Next.js, Django e PostgreSQL, e
aplica as migrações (`migrate` + `createcachetable`) a cada atualização. Passo a passo,
backups e atualização em [docs/deploy-aws-lightsail.md](docs/deploy-aws-lightsail.md).

No servidor, o `.env` precisa de `DOMAIN`, `DJANGO_SECRET_KEY` (nova), `POSTGRES_PASSWORD`
(forte) e `ADMIN_URL` (caminho difícil de adivinhar); recomenda-se também
`TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY` e `ANTHROPIC_API_KEY`. O compose deriva o resto
(hosts, origens, proxy). O Django usa `config.settings.prod`, que liga HTTPS obrigatório,
HSTS, cookies seguros e 2FA no admin; confira com:

```bash
docker compose -f docker-compose.prod.yml exec backend python manage.py check --deploy
```

Os cabeçalhos de segurança do site (CSP com nonce, HSTS, `X-Frame-Options`…) saem do próprio
Next (`frontend/proxy.ts` e `frontend/next.config.ts`). O navegador chama `/api` na mesma
origem e o Next repassa ao Django em `BACKEND_URL`, então o CORS do Django fica vazio.

**Atenção ao `TRUSTED_PROXY_COUNT`** (o compose de produção já usa `1`, o valor certo atrás do
Caddy): o Django recebe as chamadas da API pelo servidor Next.
O Next mantém o `X-Forwarded-For` que receber (só o cria quando falta), então conte apenas os
proxies na frente do Next que acrescentam o IP do visitante. Veja `SECURITY.md`.

---

## Referência

### Estrutura de pastas

```
backend/
  config/
    settings/               base, dev, test e prod (configuração por ambiente)
    env.py                  leitura das variáveis do .env
  apps/
    core/                   segurança compartilhada: limites de uso, IP via proxy,
                            cabeçalhos, CAPTCHA, uploads, 2FA (configurar_2fa)
    conteudo/               conteúdo do site, seed (seed_pced) e GET /api/pced-data/
    cadastros/              cadastro RV e interesse em demandas (rotas POST públicas)
    assistente/             assistente de IA: knowledge/ (RAG), llm/ (Claude),
                            services/ (fluxo, limites, custos, cache), index_knowledge
  portal/migrations/        histórico de migrações (tabelas portal_*)
  requirements.txt          dependências de produção
  requirements-dev.txt      + ferramentas (Ruff, pip-audit)
  pyproject.toml            regras do Ruff
frontend/                   Next.js + TypeScript (detalhes em frontend/README.md)
  app/                      rotas: /, /plataforma, /simulador, 404, erro, robots, sitemap
  proxy.ts                  nonce + Content-Security-Policy por requisição
  next.config.ts            repasse de /api ao Django, redirects, cabeçalhos
  src/domain/               regras puras (screening, mapa, simulador), sem React
  src/components/           componentes React por área
  src/lib, src/services     cliente da API, SSE, markdown seguro, tema, cadastro
  styles/                   CSS global
  tests/, e2e/              Vitest e Playwright
  Dockerfile                imagem de produção (saída standalone)
docker-compose.yml          PostgreSQL de desenvolvimento (só em 127.0.0.1)
docker-compose.prod.yml     produção: Caddy + Next + Django + PostgreSQL (docs/deploy-aws-lightsail.md)
deploy/                     Caddyfile e script de backup
.env.example                variáveis do Django e do banco (frontend/.env.example: do Next)
.github/                    CI (testes, lint, auditoria) e Dependabot
docs/                       arquitetura e decisões (ADRs)
SECURITY.md                 medidas de segurança e como reportar vulnerabilidades
```

A arquitetura (camadas, padrões e por quê) está em [docs/arquitetura.md](docs/arquitetura.md).

### API

| Método | Rota                          | Descrição                                   |
| ------ | ----------------------------- | ------------------------------------------- |
| GET    | `/api/health/`                | Verificação de saúde                        |
| GET    | `/api/pced-data/`             | Todo o conteúdo exibido no site             |
| POST   | `/api/rv-access/`             | Cadastro de acesso RV (`nome`, `email`, `instituicao`, `perfil`, `origem`); 5 por hora por visitante |
| POST   | `/api/demands/<id>/interest/` | Registra interesse em uma demanda; 1 por visitante, por demanda, por dia (ainda sem tela no site) |
| GET    | `/api/assistente/config/`     | Se a IA está ativa e a chave pública do CAPTCHA |
| POST   | `/api/assistente/`            | Pergunta ao assistente (`pergunta`, `historico`, `captcha`); resposta em streaming (SSE) |

Rotas POST com corpo exigem `Content-Type: application/json`. Erros vêm como
`{"error": "mensagem", "errors": {...}}`; limites atingidos respondem **429** com o
cabeçalho `Retry-After` (segundos até poder tentar de novo).
