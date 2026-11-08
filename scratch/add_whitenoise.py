path = r'c:\Users\ALUNO\.antigravity-ide\PCED\backend\config\settings\base.py'
content = open(path, encoding='utf-8').read()

old = '    "django.middleware.security.SecurityMiddleware",\n    "apps.core.security.middleware.SecurityHeadersMiddleware",'
new = (
    '    "django.middleware.security.SecurityMiddleware",\n'
    '    # WhiteNoise: serve /static/ diretamente do processo (sem Nginx separado em producao)\n'
    '    "whitenoise.middleware.WhiteNoiseMiddleware",\n'
    '    "apps.core.security.middleware.SecurityHeadersMiddleware",'
)

if old in content:
    content = content.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(content)
    print('OK: whitenoise adicionado')
else:
    print('TRECHO NAO ENCONTRADO')

