/**
 * Painel de busca do mapa (lógica pura): estado na URL, endereço da API, chips de filtros,
 * contadores, páginas, teclado e comparação de nomes.
 */

import type { AnpSearchGroup, AnpSearchItem } from "@/domain/map/anpLayers";
import {
  activeChips,
  associatedSeedField,
  ALL_TAB_LIMIT,
  appendPage,
  basinName,
  canSearch,
  choiceControl,
  clearFilters,
  EMPTY_SEARCH,
  groupHeading,
  hasFilters,
  hasMore,
  itemKey,
  matchSeedField,
  moveActive,
  normalizeName,
  parseSearchState,
  searchUrl,
  serializeSearchState,
  tabCount,
  TAB_LIMIT,
  visibleGroups,
  withFilter,
} from "@/domain/map/anpSearch";

function item(modalidade: string, id: string, titulo = id): AnpSearchItem {
  return {
    camada: modalidade,
    modalidade,
    id,
    tipo: modalidade,
    titulo,
    atributos: [],
    subtitulo: "",
    selos: [],
    bbox: [-38.5, -12.6, -38.4, -12.5],
    geometria: null,
  };
}

function group(modalidade: string, total: number, ids: string[], pagina = 1): AnpSearchGroup {
  return {
    modalidade,
    rotulo: modalidade,
    total,
    pagina,
    limite: 20,
    itens: ids.map((id) => item(modalidade, id)),
  };
}

describe("estado da busca na URL", () => {
  it("lê texto, aba, bacia e filtros conhecidos", () => {
    const state = parseSearchState(
      "?busca=candeias&aba=pocos&bacia=Tucano%20Sul&pocos.categoria=pioneiro&pocos.profundidade_min=500&utm=x",
    );
    expect(state).toEqual({
      q: "candeias",
      tab: "pocos",
      bacia: "Tucano Sul",
      filters: { "pocos.categoria": "pioneiro", "pocos.profundidade_min": "500" },
    });
  });

  it("ignora abas, modalidades e valores inválidos", () => {
    const state = parseSearchState(`?aba=xyz&xyz.campo=1&pocos.categoria=${"x".repeat(200)}&pocos.CQL=1`);
    expect(state).toEqual(EMPTY_SEARCH);
  });

  it("grava só o que difere do padrão e mantém os outros parâmetros", () => {
    const state = { ...EMPTY_SEARCH, q: " candeias ", filters: { "pocos.categoria": "pioneiro" } };
    expect(serializeSearchState(state, "?utm=x&busca=velha&campos.etapa=a")).toBe(
      "?utm=x&busca=candeias&pocos.categoria=pioneiro",
    );
    expect(serializeSearchState(EMPTY_SEARCH, "?aba=pocos")).toBe("");
  });

  it("ida e volta", () => {
    const state = { q: "Água", tab: "campos", bacia: "Potiguar", filters: { "campos.etapa": "Produção" } };
    expect(parseSearchState(serializeSearchState(state))).toEqual(state);
  });
});

describe("searchUrl", () => {
  it("em Todos, pede todas as modalidades com poucos itens por grupo", () => {
    const params = new URL(searchUrl({ ...EMPTY_SEARCH, q: "  candeias  " }), "http://x").searchParams;
    expect(params.get("camadas")).toBe("bacias,campos,pocos,blocos,sismica,dutos,instalacoes");
    expect(params.get("q")).toBe("candeias");
    expect(params.get("bacia")).toBe("Recôncavo");
    expect(params.get("foco")).toBeNull();
    expect(params.get("limite")).toBe(String(ALL_TAB_LIMIT));
  });

  it("numa aba, usa foco, página e os filtros", () => {
    const state = { ...EMPTY_SEARCH, tab: "pocos", filters: { "pocos.categoria": "pioneiro" } };
    const params = new URL(searchUrl(state, 3), "http://x").searchParams;
    expect(params.get("foco")).toBe("pocos");
    expect(params.get("limite")).toBe(String(TAB_LIMIT));
    expect(params.get("pagina")).toBe("3");
    expect(params.get("pocos.categoria")).toBe("pioneiro");
    expect(params.get("q")).toBeNull();
  });
});

describe("filtros", () => {
  const defs = {
    pocos: [
      {
        chave: "categoria",
        rotulo: "Categoria",
        tipo: "escolha" as const,
        opcoes: [{ valor: "pioneiro", rotulo: "Pioneiro" }],
      },
      { chave: "profundidade", rotulo: "Profundidade (m)", tipo: "intervalo_numero" as const },
    ],
  };

  it("withFilter troca e remove", () => {
    const one = withFilter(EMPTY_SEARCH, "pocos.categoria", " pioneiro ");
    expect(one.filters).toEqual({ "pocos.categoria": "pioneiro" });
    expect(withFilter(one, "pocos.categoria", "").filters).toEqual({});
    expect(hasFilters(one)).toBe(true);
    expect(hasFilters(EMPTY_SEARCH)).toBe(false);
  });

  it("chips com rótulos, intervalos e bacia", () => {
    const state = {
      ...EMPTY_SEARCH,
      tab: "pocos",
      bacia: "Tucano Sul",
      filters: {
        "pocos.categoria": "pioneiro",
        "pocos.profundidade_min": "500",
        "pocos.profundidade_max": "3000",
      },
    };
    expect(activeChips(state, defs)).toEqual([
      { names: ["bacia"], label: "Bacia: Tucano Sul" },
      { names: ["pocos.categoria"], label: "Categoria: Pioneiro" },
      { names: ["pocos.profundidade_min", "pocos.profundidade_max"], label: "Profundidade (m): 500 – 3000" },
    ]);
    const onlyMax = { ...EMPTY_SEARCH, filters: { "pocos.profundidade_max": "10" } };
    expect(activeChips(onlyMax)[0]!.label).toBe("Poços · profundidade: ≤ 10");
  });

  it("limpar filtros (todos ou de uma modalidade) volta a bacia padrão", () => {
    const state = {
      ...EMPTY_SEARCH,
      bacia: "Potiguar",
      filters: { "pocos.categoria": "a", "campos.etapa": "b" },
    };
    expect(clearFilters(state)).toEqual({ ...EMPTY_SEARCH, filters: {} });
    expect(clearFilters(state, "pocos").filters).toEqual({ "campos.etapa": "b" });
  });

  it("pílulas para até 6 opções, lista para mais", () => {
    expect(choiceControl([1, 2, 3, 4, 5, 6])).toBe("pills");
    expect(choiceControl([1, 2, 3, 4, 5, 6, 7])).toBe("select");
  });
});

describe("grupos e páginas", () => {
  const groups = [group("campos", 2, ["a", "b"]), group("pocos", 128, ["c"]), group("blocos", 0, [])];

  it("contadores das abas", () => {
    expect(tabCount(groups, "todos")).toBe(130);
    expect(tabCount(groups, "pocos")).toBe(128);
    expect(tabCount(groups, "sismica")).toBeUndefined();
    expect(tabCount(undefined, "todos")).toBeUndefined();
  });

  it("grupos visíveis e títulos", () => {
    expect(visibleGroups(groups, "todos").map((g) => g.modalidade)).toEqual(["campos", "pocos"]);
    expect(visibleGroups(groups, "blocos").map((g) => g.modalidade)).toEqual(["blocos"]);
    expect(groupHeading(groups[1]!)).toBe("Poços (128)");
    expect(groupHeading({ modalidade: "pocos", total: 6861 })).toBe("Poços (6.861)");
  });

  it("Carregar mais junta a página sem repetir", () => {
    const next = appendPage(groups, [group("pocos", 128, ["c", "d"], 2), group("campos", 2, [])]);
    expect(next[1]!.itens.map((i) => i.id)).toEqual(["c", "d"]);
    expect(next[1]!.pagina).toBe(2);
    expect(next[0]).toBe(groups[0]);
    expect(hasMore(next[1]!)).toBe(true);
    expect(hasMore(groups[0]!)).toBe(false);
    expect(itemKey(next[1]!.itens[1]!)).toBe("pocos:d");
  });
});

describe("texto, nomes e teclado", () => {
  it("canSearch aceita vazio ou de 2 a 60 caracteres", () => {
    expect(canSearch("")).toBe(true);
    expect(canSearch("  ")).toBe(true);
    expect(canSearch("a")).toBe(false);
    expect(canSearch("ab")).toBe(true);
    expect(canSearch("x".repeat(61))).toBe(false);
  });

  it("normalizeName e basinName", () => {
    expect(normalizeName("Campo de Água  Grande")).toBe("agua grande");
    expect(basinName("Bacia do Recôncavo – Terra")).toBe("Recôncavo");
    expect(basinName("Bacia do Recôncavo_Mar")).toBe("Recôncavo");
    expect(basinName("Bacia de Tucano Sul")).toBe("Tucano Sul");
    expect(basinName("Potiguar")).toBe("Potiguar");
  });

  it("moveActive dá a volta", () => {
    expect(moveActive(-1, 1, 3)).toBe(0);
    expect(moveActive(-1, -1, 3)).toBe(2);
    expect(moveActive(2, 1, 3)).toBe(0);
    expect(moveActive(0, -1, 3)).toBe(2);
    expect(moveActive(0, 1, 0)).toBe(-1);
  });

  it("matchSeedField compara sem acento, caixa e prefixo", () => {
    const fields = [{ nome: "Campo de Candeias" }, { nome: "Água Grande" }];
    expect(matchSeedField(fields, "CANDEIAS")).toBe(fields[0]);
    expect(matchSeedField(fields, "AGUA GRANDE")).toBe(fields[1]);
    expect(matchSeedField(fields, "MIRANGA")).toBeNull();
  });
});

describe("associatedSeedField", () => {
  const fields = [{ nome: "Campo de Candeias" }, { nome: "Campo Fazenda Mamoeiro" }];
  const anp = (
    camada: string,
    titulo: string,
    atributos: { chave: string; rotulo: string; valor: string }[] = [],
  ) => ({
    camada,
    titulo,
    atributos,
  });

  it("campo pelo nome", () => {
    expect(associatedSeedField(anp("campos", "CANDEIAS"), fields)).toEqual({
      field: fields[0],
      via: "campo",
    });
  });

  it("poço pelo campo_nome", () => {
    const well = anp("pocos", "7-CD-1-BA", [{ chave: "campo_nome", rotulo: "Campo", valor: "CANDEIAS" }]);
    expect(associatedSeedField(well, fields)).toEqual({ field: fields[0], via: "poco" });
    expect(associatedSeedField(anp("pocos", "1-X-1-BA"), fields)).toBeNull();
  });

  it("sem correspondência e tipos sem campo", () => {
    expect(associatedSeedField(anp("campos", "MIRANGA"), fields)).toBeNull();
    expect(associatedSeedField(anp("bacias", "Candeias"), fields)).toBeNull();
    expect(associatedSeedField(anp("blocos", "CANDEIAS"), fields)).toBeNull();
  });

  it("apelidos: nome da ANP diferente do nome do site", () => {
    const aliases = { mamoeiro: "fazenda mamoeiro" };
    expect(associatedSeedField(anp("campos", "MAMOEIRO"), fields, aliases)).toEqual({
      field: fields[1],
      via: "campo",
    });
    expect(associatedSeedField(anp("campos", "MAMOEIRO"), fields)).toBeNull();
  });
});
