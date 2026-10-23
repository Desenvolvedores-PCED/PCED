# ADR 0001 — Back-end como monólito modular em Django

- **Status:** aceita
- **Data:** 2026-10-22

## Contexto

O projeto começou com um único app Django (`portal`) concentrando conteúdo, cadastros e o
assistente de IA. A equipe é pequena, o tráfego é moderado e vêm aí novos módulos (mapas do
QGIS Server, campos simulados). Microsserviços trariam deploys, redes e bancos separados que
a equipe não precisa manter agora.

## Decisão

Manter **um projeto Django e um banco**, divididos em apps por domínio (`core`, `conteudo`,
`cadastros`, `assistente`), com camadas internas (views → services → selectors/presenters →
models) e dependências numa só direção.

Os modelos foram movidos para os novos apps **sem mover dados**: as tabelas continuam com o
nome `portal_*` (`Meta.db_table`) e as migrações novas só mudam o estado do Django
(`SeparateDatabaseAndState`). O app `portal` ficou só com o histórico de migrações.

## Consequências

- Um único deploy e um único banco; testes rodam juntos.
- Fronteiras claras: se um domínio crescer (ex.: o assistente), ele pode virar um serviço
  separado com pouca mudança, porque já conversa com o resto por interfaces.
- É preciso disciplina para não criar dependências cruzadas entre apps (revisão de código).
