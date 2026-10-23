"""
Peças de segurança reaproveitadas pelos apps.

- client.py      identifica o visitante (IP real atrás de proxy, hash sem guardar o IP)
- rate_limit.py  limita quantas requisições cada visitante faz por período
- captcha.py     verificação anti-robô (Cloudflare Turnstile), com interface substituível
- uploads.py     validação de arquivos enviados (tamanho, extensão e assinatura real)
- middleware.py  cabeçalhos de segurança (CSP, Permissions-Policy)
"""
