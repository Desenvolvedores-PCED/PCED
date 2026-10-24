# ADR 0004 — Mapas do QGIS Server atrás de uma interface de mapa

- **Status:** proposta
- **Data:** 2026-10-22

## Contexto

O mapa da plataforma hoje é um SVG desenhado no front-end. A equipe vai publicar mapas feitos
no QGIS por meio do QGIS Server (WMS/WFS). Filtros, gaveta de detalhes e legenda devem
continuar funcionando com qualquer fonte de mapa.

## Decisão

- O front-end define uma interface de mapa (`MapView`): mostrar campos, destacar por filtro,
  avisar quando um campo é clicado. O SVG atual vira uma implementação; a do QGIS Server
  (OpenLayers consumindo WMS/WFS) entra depois como outra implementação.
- O QGIS Server roda como serviço separado (contêiner próprio), publicado atrás de HTTPS.
  O Django continua sendo a fonte dos dados descritivos (ANP, trabalhos, entrevistas).
- O domínio do QGIS Server entra na CSP do front-end (`img-src`/`connect-src` em
  `frontend/src/lib/security/csp.ts`).

## Consequências

- Trocar o mapa não exige mexer em filtros, gaveta ou API.
- Mais um serviço para hospedar e monitorar; os projetos `.qgs` precisam de versionamento.
