/**
 * Mapa interativo: só camadas da ANP (sem marcadores do conteúdo do site), painel de busca com
 * abas, filtros e resultados agrupados, estado na URL, destaque sem gaveta, gaveta ao clicar no
 * destaque ou num ponto (com o detalhe de /api/anp/item/), ações da gaveta, acervo do campo
 * quando o nome bate com um campo do site e escape dos dados da ANP.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { act } from "react";
import { afterEach, vi } from "vitest";

import { MapExplorer } from "@/components/map/MapExplorer";
import { PlatformProvider } from "@/components/platform/PlatformContext";

import { XSS, makeField } from "../support/fixtures";

const fields = [
  makeField({ id: "quiambina", nome: "Campo de Quiambina", rvDisponivel: true }),
  makeField({ id: "mamoeiro", nome: `Mamoeiro ${XSS}`, tipo: "gas", metodoElevacao: "GasStation" }),
];

function renderMap() {
  return render(
    <PlatformProvider origin="pced" legal={null}>
      <MapExplorer fields={fields} />
    </PlatformProvider>,
  );
}

/** Espera o Leaflet (importado sob demanda, depois da primeira renderização) montar o mapa. */
async function mapReady(container: HTMLElement) {
  await waitFor(() => expect(container.querySelector(".leaflet-container")).toBeTruthy(), { timeout: 3000 });
}

const SQUARE = {
  type: "Polygon",
  coordinates: [
    [
      [-38.6, -12.8],
      [-38.4, -12.8],
      [-38.4, -12.6],
      [-38.6, -12.8],
    ],
  ],
};

/** Item da busca como vem de /api/anp/busca/. */
function searchItem(modalidade: string, titulo: string, extra: Record<string, unknown> = {}) {
  const camada = modalidade === "sismica" ? "sismica3d" : modalidade;
  return {
    camada,
    modalidade,
    id: `0:${titulo}`,
    tipo: modalidade === "campos" ? "Campo de produção" : "Poço",
    titulo,
    atributos: [
      { chave: "ETAPA", rotulo: "Etapa", valor: "Produção" },
      { chave: "OPERADOR_C", rotulo: "Operador", valor: "Petrobras" },
    ],
    subtitulo: "Petrobras • Recôncavo",
    selos: modalidade === "campos" ? ["ÓLEO"] : ["pioneiro"],
    bbox: [-38.6, -12.8, -38.4, -12.6],
    geometria: modalidade === "pocos" ? { type: "Point", coordinates: [-38.5, -12.7] } : SQUARE,
    ...extra,
  };
}

function group(modalidade: string, total: number, itens: unknown[]) {
  return { modalidade, rotulo: modalidade, total, pagina: 1, limite: 20, itens };
}

/** /api/anp/busca/ falso: campos e poços conforme o texto e a aba pedidos. */
function searchRoute(url: string) {
  const params = new URL(url, "http://x").searchParams;
  const q = params.get("q") ?? "";
  const foco = params.get("foco");
  const fields = q.toLowerCase().startsWith("cand")
    ? [searchItem("campos", "CANDEIAS"), searchItem("campos", `BURACICA ${XSS}`)]
    : q === "Sergi"
      ? [searchItem("campos", "MIRANGA", { motivo: "Reservatório: Sergi e Água Grande" })]
      : [searchItem("campos", "QUIAMBINA")];
  const page = Number(params.get("pagina") ?? 1);
  const wells = [searchItem("pocos", page > 1 ? "1-CAN-2-BA" : "1-CAN-1-BA")];
  const grupos = [
    group("bacias", 0, []),
    group("campos", fields.length, foco && foco !== "campos" ? [] : fields),
    group("pocos", 252, foco && foco !== "pocos" ? [] : wells),
  ];
  return Response.json({ grupos, indisponiveis: [], bacia: params.get("bacia"), fonte: "ANP / GeoMaps" });
}

const POCOS_FILTERS = {
  camada: "pocos",
  rotulo: "Poços",
  bacia: "Recôncavo",
  bacias: ["Recôncavo", "Tucano Sul"],
  filtros: [
    {
      chave: "categoria",
      rotulo: "Categoria",
      tipo: "escolha",
      opcoes: [
        { valor: "pioneiro", rotulo: "pioneiro", total: 120 },
        { valor: "desenvolvimento", rotulo: "desenvolvimento", total: 900 },
      ],
    },
    {
      chave: "campo",
      rotulo: "Campo",
      tipo: "escolha",
      opcoes: ["A", "B", "C", "D", "E", "F", "TAQUIPE"].map((v) => ({ valor: v, rotulo: v, total: 1 })),
    },
    { chave: "profundidade", rotulo: "Profundidade (m)", tipo: "intervalo_numero", min: -10000, max: 15000 },
  ],
};

/**
 * fetch falso: respostas por trecho do endereço (o PlatformProvider também chama a API, ex.:
 * /api/conta/, que recebe 404). Guarda os endereços pedidos.
 */
function routeFetch(routes: Record<string, (url: string) => Response | Promise<Response>>) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      const match = Object.keys(routes).find((part) => url.includes(part));
      return Promise.resolve(match ? routes[match]!(url) : Response.json({}, { status: 404 }));
    }),
  );
  return calls;
}

const defaultRoutes = {
  "/api/anp/busca/": searchRoute,
  "/api/anp/filtros/": () => Response.json({ ...POCOS_FILTERS, filtros: [] }),
};

/** Resposta falsa do /api/anp/info/ com um poço e o campo dele. */
function anpInfo() {
  return {
    itens: [
      {
        camada: "campos",
        modalidade: "campos",
        id: "0:field.1",
        tipo: "Campo de produção",
        titulo: "TAQUIPE",
        atributos: [{ chave: "ETAPA", rotulo: "Etapa", valor: "Produção" }],
      },
      {
        camada: "pocos",
        modalidade: "pocos",
        id: "0:120517",
        tipo: "Poço",
        titulo: `7-TQ-6-BA ${XSS}`,
        atributos: [
          { chave: "campo_nome", rotulo: "Campo", valor: "TAQUIPE" },
          { chave: "bacia_nome", rotulo: "Bacia", valor: "Recôncavo" },
          { chave: "profundidade", rotulo: "Profundidade (m)", valor: "1184" },
        ],
      },
    ],
    indisponiveis: [],
    fonte: "ANP / GeoMaps",
  };
}

const panel = () => screen.getByRole("complementary", { name: "Busca nas camadas da ANP" });
const searchBox = () => screen.getByRole("combobox", { name: "Buscar nas camadas da ANP" });
const busca = (calls: string[]) => calls.filter((url) => url.startsWith("/api/anp/busca/"));

describe("<MapExplorer>", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    window.history.replaceState(null, "", "/");
  });

  it("painel: abas com contadores, grupos, nada do site no mapa e dados da ANP como texto", async () => {
    const calls = routeFetch(defaultRoutes);
    const { container } = renderMap();
    await mapReady(container);

    expect(searchBox().getAttribute("placeholder")).toBe("Buscar bacia, campo, poço, bloco, reservatório…");
    await within(panel()).findByRole("heading", { name: "Campos (1)" });
    expect(within(panel()).getByRole("heading", { name: "Poços (252)" })).toBeTruthy();
    expect(within(panel()).getByRole("button", { name: "Todos 253" })).toBeTruthy();
    expect(within(panel()).getByRole("button", { name: "Poços 252" })).toBeTruthy();
    expect(within(panel()).getByRole("button", { name: "Bacias 0" })).toBeTruthy();
    // Sem texto: lista o que passa nos filtros (Recôncavo por padrão), 5 por grupo
    const first = new URL(busca(calls)[0]!, "http://x").searchParams;
    expect(first.get("q")).toBeNull();
    expect(first.get("bacia")).toBe("Recôncavo");
    expect(first.get("limite")).toBe("5");
    expect(within(panel()).getByRole("button", { name: "Ver todos em Poços" })).toBeTruthy();

    // Nada do conteúdo do site no mapa: nem marcadores, nem vista esquemática
    expect(container.querySelector(".leaflet-marker-icon")).toBeNull();
    expect(screen.queryByText("Campo de Quiambina")).toBeNull();
    expect(screen.queryByRole("button", { name: "Esquemático" })).toBeNull();
    // Resultados desenhados no mapa em estilo leve
    expect(container.querySelectorAll(".anp-result-shape").length).toBeGreaterThan(0);
  });

  it("busca com debounce, teclado e destaque sem gaveta; clicar no destaque abre a gaveta", async () => {
    const calls = routeFetch({
      ...defaultRoutes,
      "/api/anp/item/": () =>
        Response.json({
          item: searchItem("campos", "CANDEIAS", {
            atributos: [
              { chave: "ETAPA", rotulo: "Etapa", valor: "Produção" },
              { chave: "NUM_CONTRA", rotulo: "Contrato", valor: "48000.003" },
            ],
          }),
        }),
    });
    const { container } = renderMap();
    await mapReady(container);
    await within(panel()).findByRole("heading", { name: "Campos (1)" });

    fireEvent.change(searchBox(), { target: { value: "C" } });
    fireEvent.change(searchBox(), { target: { value: "Cand" } });
    await within(panel()).findByRole("heading", { name: "Campos (2)" }, { timeout: 2000 });
    // Debounce: só a última versão do texto foi para a API; o texto foi para a URL
    expect(busca(calls).map((url) => new URL(url, "http://x").searchParams.get("q"))).toEqual([null, "Cand"]);
    expect(window.location.search).toBe("?busca=Cand");
    // Nome com HTML vindo da ANP aparece como texto
    expect(within(panel()).getByText(`BURACICA ${XSS}`)).toBeTruthy();
    expect(container.querySelector("img[src='x']")).toBeNull();

    // Setas mudam a opção ativa; Enter destaca no mapa sem abrir a gaveta
    fireEvent.keyDown(searchBox(), { key: "ArrowDown" });
    const active = searchBox().getAttribute("aria-activedescendant")!;
    expect(document.getElementById(active)!.textContent).toContain("CANDEIAS");
    fireEvent.keyDown(searchBox(), { key: "Enter" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(container.querySelectorAll("path.anp-highlight-shape")).toHaveLength(1);
    expect(within(panel()).getByRole("option", { name: /CANDEIAS/, selected: true })).toBeTruthy();
    expect(container.querySelector(".anp-highlight-tooltip")?.textContent).toBe("CANDEIAS");
    expect(screen.getByText("Destaque:")).toBeTruthy();

    // Clique no destaque: gaveta com os dados da busca, completados pelo detalhe
    fireEvent.click(container.querySelector("path.anp-highlight-shape")!);
    const drawer = screen.getByRole("dialog", { name: "CANDEIAS" });
    expect(within(drawer).getByText("Campo • ANP / GeoMaps")).toBeTruthy();
    expect(await within(drawer).findByText("48000.003")).toBeTruthy();
    expect(calls).toContain("/api/anp/item/?camada=campos&id=0%3ACANDEIAS");
    expect(within(drawer).getByRole("button", { name: "Ver poços deste campo" })).toBeTruthy();
    expect(within(drawer).getByText("Fonte: ANP / GeoMaps")).toBeTruthy();
    fireEvent.click(within(drawer).getByRole("button", { name: "Fechar detalhes da ANP" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    // Esc no campo: limpa o texto; de novo (campo vazio): tira o destaque
    fireEvent.keyDown(searchBox(), { key: "Escape" });
    expect((searchBox() as HTMLInputElement).value).toBe("");
    fireEvent.keyDown(searchBox(), { key: "Escape" });
    expect(container.querySelectorAll("path.anp-highlight-shape")).toHaveLength(0);
  });

  it("reservatório leva ao campo, com o motivo no resultado", async () => {
    window.history.replaceState(null, "", "/?busca=Sergi&aba=campos");
    routeFetch(defaultRoutes);
    renderMap();
    const option = await within(panel()).findByRole("option", { name: /MIRANGA/ });
    expect(within(option).getByText("Reservatório: Sergi e Água Grande")).toBeTruthy();
    expect(within(panel()).getByRole("button", { name: /^Campos/, pressed: true })).toBeTruthy();
    expect((searchBox() as HTMLInputElement).value).toBe("Sergi");
  });

  it("filtros da aba Poços: pílulas, lista, intervalo, chips, URL e Carregar mais", async () => {
    const calls = routeFetch({ ...defaultRoutes, "/api/anp/filtros/": () => Response.json(POCOS_FILTERS) });
    renderMap();
    await within(panel()).findByRole("heading", { name: "Poços (252)" });

    fireEvent.click(within(panel()).getByRole("button", { name: "Poços 252" }));
    const category = await within(panel()).findByRole("group", { name: "Categoria" });
    expect(calls).toContain("/api/anp/filtros/?camada=pocos&bacia=Rec%C3%B4ncavo");
    // Até 6 opções: pílulas; mais que isso: lista com busca
    fireEvent.click(within(category).getByRole("button", { name: "pioneiro 120" }));
    expect(within(panel()).getByRole("combobox", { name: "Campo" }).getAttribute("list")).toBeTruthy();

    const min = within(panel()).getByRole("spinbutton", { name: "Profundidade (m): Mínimo" });
    fireEvent.change(min, { target: { value: "500" } });
    fireEvent.blur(min);
    await waitFor(() =>
      expect(new URL(busca(calls).at(-1)!, "http://x").searchParams.get("pocos.profundidade_min")).toBe(
        "500",
      ),
    );
    const last = new URL(busca(calls).at(-1)!, "http://x").searchParams;
    expect(last.get("foco")).toBe("pocos");
    expect(last.get("pocos.categoria")).toBe("pioneiro");
    expect(window.location.search).toBe("?aba=pocos&pocos.categoria=pioneiro&pocos.profundidade_min=500");

    const chips = within(panel()).getByRole("group", { name: "Filtros ativos" });
    expect(within(chips).getByRole("button", { name: "Remover filtro Categoria: pioneiro" })).toBeTruthy();
    expect(
      within(chips).getByRole("button", { name: "Remover filtro Profundidade (m): ≥ 500" }),
    ).toBeTruthy();

    // Carregar mais: próxima página da aba
    fireEvent.click(await within(panel()).findByRole("button", { name: "Carregar mais" }));
    expect(await within(panel()).findByText("1-CAN-2-BA")).toBeTruthy();
    expect(new URL(busca(calls).at(-1)!, "http://x").searchParams.get("pagina")).toBe("2");

    fireEvent.click(within(chips).getByRole("button", { name: "Limpar filtros" }));
    expect(window.location.search).toBe("?aba=pocos");
  });

  it("clique no mapa: gaveta do item mais específico, 'Também neste ponto' e 'Ver campo'", async () => {
    let resolve: (r: Response) => void = () => {};
    const calls = routeFetch({
      ...defaultRoutes,
      "/api/anp/info/": () => new Promise<Response>((r) => (resolve = r)),
      "/api/anp/item/": () => Response.json({ error: "O servidor da ANP não respondeu." }, { status: 502 }),
    });
    const { container } = renderMap();
    await mapReady(container);

    fireEvent.click(container.querySelector(".leaflet-basin-map")!);
    // Abre já carregando, na própria gaveta
    expect(screen.getByRole("dialog", { name: "Consultando a ANP…" })).toBeTruthy();
    expect(calls.find((url) => url.startsWith("/api/anp/info/"))).toContain(
      "camadas=pocos%2Ccampos%2Cbacias",
    );

    await act(async () => resolve(Response.json(anpInfo())));
    const drawer = await screen.findByRole("dialog", { name: `7-TQ-6-BA ${XSS}` });
    expect(within(drawer).getByText("Poço • ANP / GeoMaps")).toBeTruthy();
    expect(within(drawer).getByText("TAQUIPE • Recôncavo")).toBeTruthy();
    expect(within(drawer).getByText("1184")).toBeTruthy();
    expect(drawer.querySelector("img")).toBeNull();
    // Detalhe completo indisponível: avisa, mas mantém o que veio do clique
    expect((await within(drawer).findByRole("alert")).textContent).toBe("O servidor da ANP não respondeu.");

    fireEvent.click(within(drawer).getByRole("button", { name: "Campo de produção: TAQUIPE" }));
    expect(screen.getByRole("dialog", { name: "TAQUIPE" })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: `Poço: 7-TQ-6-BA ${XSS}` }),
    );

    // "Ver campo": fecha a gaveta e busca o campo na aba Campos
    fireEvent.click(screen.getByRole("button", { name: "Ver campo TAQUIPE" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(window.location.search).toBe("?busca=TAQUIPE&aba=campos");
    expect((searchBox() as HTMLInputElement).value).toBe("TAQUIPE");
  });

  it("campo do site com o mesmo nome: acervo e RV na gaveta do destaque", async () => {
    routeFetch({
      ...defaultRoutes,
      "/api/anp/item/": () => Response.json({ item: searchItem("campos", "QUIAMBINA") }),
    });
    const { container } = renderMap();
    await mapReady(container);
    fireEvent.click(await within(panel()).findByRole("option", { name: /QUIAMBINA/ }));
    fireEvent.click(container.querySelector("path.anp-highlight-shape")!);
    const drawer = screen.getByRole("dialog", { name: "QUIAMBINA" });
    // "Campo de Quiambina" do site = "QUIAMBINA" da ANP: entra o link do simulador
    expect(
      within(drawer)
        .getByRole("link", { name: /Simulador 3D/ })
        .getAttribute("href"),
    ).toBe("/simulador?campo=quiambina");

    // "Ver poços deste campo": aba Poços filtrada pelo campo
    fireEvent.click(within(drawer).getByRole("button", { name: "Ver poços deste campo" }));
    expect(window.location.search).toBe("?aba=pocos&pocos.campo=QUIAMBINA");
  });

  it("erros da ANP: na lista e na gaveta", async () => {
    const down = () => Response.json({ error: "O servidor da ANP não respondeu." }, { status: 502 });
    routeFetch({ "/api/anp/busca/": down, "/api/anp/info/": down, "/api/anp/filtros/": down });
    const { container } = renderMap();
    expect((await within(panel()).findByRole("alert")).textContent).toBe("O servidor da ANP não respondeu.");
    await mapReady(container);
    fireEvent.click(container.querySelector(".leaflet-basin-map")!);
    const drawer = await screen.findByRole("dialog", { name: "ANP indisponível" });
    expect(within(drawer).getByRole("alert").textContent).toBe("O servidor da ANP não respondeu.");
  });
});
