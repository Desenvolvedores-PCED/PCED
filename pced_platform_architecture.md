# Portal Campo Escola Digital (PCED) & Novos Usos dos Reservatórios Geológicos
## Ecossistema Web: Grupo de Pesquisa, Plataforma PCED e Ambientes em RV
**Salvador, Bahia • 2026**

> **Documento histórico** (planejamento inicial, site estático no Firebase Hosting). O site
> atual é Next.js + TypeScript com servidor Node, nas rotas `/`, `/plataforma` e `/simulador`.
> Veja [docs/arquitetura.md](docs/arquitetura.md) e
> [docs/adr/0005-nextjs-typescript.md](docs/adr/0005-nextjs-typescript.md).

---

## 1. Visão do Fluxo de Páginas

Atendendo ao planejamento e fluxo desenhado, a plataforma está organizada em **páginas dedicadas, leves e conectadas**, garantindo uma separação nítida e profissional entre a identidade institucional do **Grupo de Pesquisa** e o ecossistema técnico da **Plataforma do Campo Escola Digital (PCED)**:

![Mockup do Fluxo de Páginas: Grupo de Pesquisa e Plataforma PCED](assets/images/pced_flow_mockup.jpg)

### Organização da Navegação e Arquitetura:

```
[ PÁGINA 1: GRUPO DE PESQUISA (index.html) ]
  ├── Quem Somos, Histórico & Linhas de Pesquisa
  ├── Membros do Grupo (Fotos, Nomes, Bios)
  ├── Patrocinadores (UFBA, ANP, Petrobras, SENAI CIMATEC, FAPESB)
  ├── Produção Científica Geral & Acervo de Papers
  └── 🌟 PORTAL DE ACESSO EM DESTAQUE ➔ [ PÁGINA 2: PLATAFORMA PCED (pced.html) ]
                                              │
       ┌──────────────────────────────────────┴──────────────────────────────────────┐
       ▼                                                                             ▼
[ MAPA SIG DA BACIA DO RECÔNCAVO ]                              [ PORTAIS DE ACESSO INFERIORES ]
  ├── Mapa Vetorial Responsivo com Zonas e Falhas                 ├── 🥽 Página de Ambientes em RV (rv.html)
  ├── Sumário Lateral com Categorias (Óleo, Gás, BM, BCS...)     ├── ⚙️ Módulos Temáticos de Formação (11 Eixos)
  ├── Resposta Dinâmica do Mapa por Categoria Selecionada        ├── ⚖️ Regulação ANP & Linha do Tempo do PD
  └── Gaveta do Campo Clicado (Quiambina, Mamoeiro, etc.):        └── 🧪 Simulador de Screening de Novos Usos
        ├── Dados Oficiais do BI da ANP (bbl/d, m³/d, BSW, API)
        ├── Quem Opera & Quem Trabalha no Campo
        ├── Produção Científica Pública (TCCs, Teses, Papers)
        └── Entrevistas & Depoimentos de Campo (Áudio + Texto)
```

---

## 2. Como Funciona a Hospedagem no Firebase Hosting (Zero Custos e Leve)

A solução adotada para hospedar o projeto no **Firebase Hosting** possui as seguintes características essenciais:

1. **100% Gratuito no Firebase Hosting (Plano Spark):**
   - O plano gratuito do Firebase oferece **10 GB de armazenamento** e **360 MB de transferência diária**, com CDN global do Google e certificado SSL HTTPS automático.
   - O projeto PCED inteiro (com todas as páginas, imagens, CSS e scripts) tem menos de **4 MB**. Ou seja, consome menos de **0,04%** do limite gratuito. Você não pagará absolutamente nada.
2. **Arquivos Estáticos Super Leves (Carregamento em milissegundos):**
   - Cada página HTML pesa entre 11 KB e 32 KB.
   - Como todas as páginas compartilham os mesmos arquivos de estilo e scripts (`assets/css/` e `assets/js/`), o navegador do visitante baixa esses arquivos **apenas uma vez** e guarda em cache. A navegação entre as páginas é praticamente instantânea.
3. **Deploy com o `firebase.json` Criado:**
   - O arquivo `firebase.json` já está configurado na raiz com `cleanUrls: true`, permitindo URLs limpas como `/pced` e `/rv`.

---

## 3. Detalhamento de Cada Página Desenvolvida

### 📄 Página 1: Grupo de Pesquisa (`index.html`)
- **Foco:** Institucional, acadêmico e de governança.
- **Conteúdo:** Apresentação do grupo da **UFBA / SENAI CIMATEC**, histórico na Bacia do Recôncavo, linhas de pesquisa, membros da equipe com fotos e cargos, patrocinadores e publicações científicas gerais.
- **Destaque:** Um card monumental com botão direto de entrada: **"Acessar Plataforma PCED ➔"**, conduzindo para a `pced.html`.

---

### 📄 Página 2: Plataforma Campo Escola Digital (`pced.html`)
- **Cabeçalho:** Identificação do projeto, botão sutil à esquerda *"⬅ Voltar ao Grupo de Pesquisa"* e botão do *"Termo Jurídico & Isenção Técnica"*.
- **Mapa SIG da Bacia do Recôncavo:**
  - Contorno geológico, falhas tectônicas (Salvador, Maragogipe, Mata-Catu), dutos de escoamento, manguezais e blocos em Oferta Permanente (OPC ANP).
  - **Sumário com Categorias:** Ao clicar em *Óleo*, *Gás*, *BM*, *BCP*, *BCS*, etc., o mapa destaca as áreas correspondentes.
  - **Gaveta Dinâmica do Campo (Field Drawer):** Ao clicar em um campo (ex: **Quiambina** ou **Fazenda Mamoeiro**), abre a visão completa com:
    - *BI ANP:* Dados atualizados de produção, histórico dos últimos 12 meses e poços ativos.
    - *Quem Opera & Quem Trabalha:* Concessionário independente, logística de carretas/dutos e grupos de pesquisa parceiros.
    - *Acervo Científico:* TCCs da UFBA, dissertações e papers daquele campo.
    - *Entrevistas & Depoimentos:* Player de áudio com especialistas e operadores locais.
- **Portais Inferiores para os Outros Setores:**
  - 🥽 **Campos Simulados em RV:** Cards de Quiambina (BM) e Fazenda Mamoeiro (Gás), com aviso de cadastro e link para `rv.html`.
  - ⚙️ **Módulos Temáticos de Formação:** Os 11 eixos transversais com accordion interativo.
  - ⚖️ **Regulação & Plano de Desenvolvimento (PD):** Ritos da ANP de 7 etapas.
  - 🧪 **Simulador de Screening:** Ferramenta multicritério de suporte à decisão de novos usos.
- **Assistente IA Flutuante:** Chatbot no canto inferior direito para tirar dúvidas sobre a Bacia.

---

### 📄 Página 3: Ambientes Virtuais em RV / 3D (`rv.html`)
- **Simulador 3D WebGL / Canvas:**
  - **Quiambina:** Bombeio Mecânico em movimento com balancim oscilante, contrapesos rotativos, haste polida, carreta e **Carta Dinamométrica em tempo real**.
  - **Fazenda Mamoeiro:** Manifold de gás, vasos separadores bifásicos e compressores.
  - Controles de SPM (Golpes por Minuto), Curso da Haste, visualização orbital/subsuperfície e injeção de falhas (*Efeito de Gás, Haste Partida, Batida de Fluido*).
- **Cadastro de Acesso:** Modal para identificação do perfil de acesso (estudante, operador, regulador).

---

## 4. Passo a Passo para Publicar no Firebase Hosting

No PowerShell, basta rodar:

```powershell
# 1. Conectar ao projeto que você já criou no Firebase:
firebase use --add

# 2. Publicar gratuitamente:
firebase deploy
```

O Firebase gerará sua URL pública (ex: `https://seu-projeto.web.app`), funcionando perfeitamente em celulares, tablets e computadores.
