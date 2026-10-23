"""
App histórico, mantido só pelas migrações.

Todo o código foi reorganizado em apps/ (conteudo, cadastros, assistente). As migrações
0001 e 0002 continuam aqui porque criam as tabelas "portal_*" que os novos apps usam;
a 0003 transfere os modelos para os novos apps sem mexer nos dados.
"""
