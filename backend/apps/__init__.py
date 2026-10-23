"""
Aplicações (domínios) do back-end do Campo Escola Digital — um "monólito modular".

Cada pasta é um app Django com uma responsabilidade de negócio bem definida:

- core       base compartilhada: segurança, utilitários HTTP, modelos abstratos.
- conteudo   conteúdo exibido no site (campos, módulos, regulação, equipe...) e a API de leitura.
- cadastros  ações públicas dos visitantes (cadastro de acesso RV, interesse em demandas).
- assistente assistente de IA com RAG (base de conhecimento, busca, chat e custos).

Dentro de cada app, as camadas seguem a mesma organização:
models (dados) -> selectors (consultas) -> services (regras de negócio) -> api (HTTP).
Assim cada camada só conversa com a de baixo, o que facilita testar e trocar partes.
"""
