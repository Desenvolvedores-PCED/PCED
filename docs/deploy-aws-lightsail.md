# Publicação na AWS (Lightsail + Docker Compose)

Tudo roda num único servidor Lightsail com `docker-compose.prod.yml`:

```
Internet ─▶ Caddy :443 (HTTPS automático) ─┬─▶ Next.js :3000 ─▶ Django :8000 ─▶ PostgreSQL
                                           └─▶ Django (só o admin e /static/)
```

- **Caddy** obtém e renova o certificado (Let's Encrypt), redireciona HTTP → HTTPS e é o
  único contêiner com portas abertas.
- **Next.js** atende as páginas e repassa `/api` ao Django pela rede interna.
- **Django** fica só na rede interna. O Caddy manda direto a ele apenas o admin
  (`/<ADMIN_URL>`) e `/static/`.
- **PostgreSQL** e os **documentos enviados no admin** ficam em volumes do Docker.
- O serviço `migrate` roda `migrate` + `createcachetable` a cada `up` antes do Django subir.

Custo: instância Linux de 2 GB ≈ US$ 10–12/mês. Use 4 GB quando o QGIS Server entrar
(ADR 0004).

## 1. Criar o servidor

1. No console do **Lightsail**: *Create instance* → Linux → **Ubuntu 24.04 LTS** (ou mais
   novo) → plano de **2 GB** ou mais. Região: São Paulo se disponível; senão `us-east-1`.
2. *Networking* → crie um **IP estático** e ligue à instância.
3. *Networking* → firewall IPv4 (e IPv6): libere **TCP 80**, **TCP 443** e **UDP 443**
   (HTTP/3); mantenha **SSH 22**, de preferência restrito ao seu IP.
4. No DNS do domínio, crie um registro **A** (e **AAAA**, se usar IPv6) apontando para o IP
   estático. O Caddy só consegue o certificado depois que o DNS propagar.

## 2. Preparar o servidor

Conecte por SSH e rode:

```bash
# Docker + Compose
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker

# 2 GB de swap: o build do Next precisa de memória
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Código
sudo mkdir -p /opt/pced && sudo chown $USER /opt/pced
git clone <url-do-repositório> /opt/pced
cd /opt/pced
```

## 3. Configurar o `.env`

```bash
cp .env.example .env
chmod 600 .env
nano .env
```

Variáveis exigidas pelo `docker-compose.prod.yml` (sem elas o `up` para com erro):

| Variável | Valor |
|---|---|
| `DOMAIN` | domínio do site, sem `https://` (ex.: `campoescola.ufba.br`) |
| `DJANGO_SECRET_KEY` | nova: `python3 -c "import secrets; print(secrets.token_urlsafe(50))"` |
| `POSTGRES_PASSWORD` | senha forte e exclusiva: `python3 -c "import secrets; print(secrets.token_urlsafe(32))"` |
| `ADMIN_URL` | caminho difícil de adivinhar, ex.: `gestao-ced-7x2/` |

Recomendadas: `ANTHROPIC_API_KEY`, `TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY` (sem o
CAPTCHA, robôs podem gastar os créditos de IA), além dos limites `ASSISTANT_*`.

**Não precisa definir**: `DJANGO_ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`,
`POSTGRES_HOST`/`PORT`, `SECURE_BEHIND_PROXY` e `TRUSTED_PROXY_COUNT`. O compose os
calcula a partir de `DOMAIN` e da topologia. `TRUSTED_PROXY_COUNT=1` está correto aqui: o
Caddy descarta qualquer `X-Forwarded-For` vindo da internet e grava só o IP real do
visitante, e o Next o repassa sem alterar (testado com cabeçalho falsificado).

## 4. Subir

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps        # todos "Up"; migrate "Exited (0)"
docker compose -f docker-compose.prod.yml logs -f caddy   # acompanhe a emissão do certificado
```

Primeiro acesso ao admin:

```bash
docker compose -f docker-compose.prod.yml exec backend python manage.py createsuperuser
docker compose -f docker-compose.prod.yml exec backend python manage.py configurar_2fa <usuario>
docker compose -f docker-compose.prod.yml exec backend python manage.py check --deploy
```

O admin fica em `https://<DOMAIN>/<ADMIN_URL>`. Se houver conteúdo inicial a carregar
(`seed_pced`, `index_knowledge`), rode do mesmo jeito com `exec backend python manage.py ...`.

## 5. Atualizar

```bash
cd /opt/pced
git pull
docker compose -f docker-compose.prod.yml up -d --build
docker image prune -f
```

As migrações rodam sozinhas (serviço `migrate`). O site fica fora do ar por alguns segundos
enquanto os contêineres são recriados.

## 6. Backups

`deploy/backup.sh` gera um `pg_dump` do banco e um `.tar.gz` dos documentos enviados em
`./backups`, mantendo 14 dias. Com `BACKUP_S3_URI=s3://<bucket>/pced` no ambiente (e o AWS CLI
configurado), envia também ao S3.

```bash
crontab -e
# 0 3 * * * cd /opt/pced && BACKUP_S3_URI=s3://<bucket>/pced ./deploy/backup.sh >> $HOME/pced-backup.log 2>&1
```

Ative também os **snapshots automáticos** da instância no Lightsail (*Snapshots* →
*Automatic snapshots*).

Restaurar o banco:

```bash
docker compose -f docker-compose.prod.yml exec -T db \
  sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < backups/db_<data>.dump
```

## Problemas comuns

- **Certificado não sai**: o DNS ainda não aponta para o IP estático, ou as portas 80/443
  estão fechadas no firewall do Lightsail. Veja `logs caddy`.
- **Build do frontend morre sem mensagem**: falta memória. Confira o swap (`free -h`).
- **`migrate` com erro**: `docker compose -f docker-compose.prod.yml logs migrate`.
- **Teste local da pilha**: com `DOMAIN=localhost`, o Caddy usa um certificado próprio
  (aceite o aviso do navegador ou use `curl -k`).
