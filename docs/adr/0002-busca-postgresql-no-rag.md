# ADR 0002 — Busca textual do PostgreSQL na recuperação do RAG

- **Status:** aceita
- **Data:** 2026-10-22

## Contexto

O assistente precisa encontrar os trechos mais relevantes da base (conteúdo do site e
documentos enviados) antes de chamar o modelo. As opções eram: busca textual do PostgreSQL,
embeddings com extensão vetorial (pgvector) ou um banco vetorial externo.

## Decisão

Usar a **busca textual (full-text search) do PostgreSQL** com uma configuração em português
sem acentos (`pt_unaccent`), índice GIN e pontuação somada por termo (título vale mais que o
conteúdo).

## Consequências

- Sem custo por consulta e sem serviço extra: roda no mesmo banco do site.
- Funciona bem para perguntas com nomes de campos, siglas e termos técnicos, que dominam o uso.
- Perguntas com sinônimos ou paráfrases encontram menos trechos. Se isso virar problema,
  a busca pode ganhar embeddings (pgvector) atrás da mesma classe `KnowledgeSearch`, sem
  mudar o restante do assistente.
