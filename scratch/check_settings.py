path = r'c:\Users\ALUNO\.antigravity-ide\PCED\backend\config\settings\base.py'
content = open(path, encoding='utf-8').read()

# Encontra e mostra o trecho para debug
idx = content.find('SecurityMiddleware')
if idx >= 0:
    print("ENCONTRADO em idx:", idx)
    snippet = content[idx-4:idx+200]
    print(repr(snippet))
else:
    print("NAO ENCONTRADO")

