"""
Camadas da ANP (GeoMaps) no mapa da Bacia do Recôncavo.

O GeoServer público da ANP (https://geomaps.anp.gov.br/geoserver/wms) desenha as camadas
(poços, campos, blocos, sísmica, dutos...) direto no navegador. Os dados de um ponto clicado
(GetFeatureInfo) passam por aqui porque o servidor da ANP não libera CORS: o Django consulta,
filtra os atributos que interessam e devolve um JSON enxuto, com cache e limite de uso.
"""
