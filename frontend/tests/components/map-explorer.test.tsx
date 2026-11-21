/**
 * Mapa interativo: só camadas da ANP (sem marcadores do conteúdo do site), lista de campos da
 * ANP, clique no mapa e busca abrindo a gaveta, destaque, acervo do campo quando o nome bate
 * com um campo do site e escape dos dados da ANP.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

/** Campo da ANP como vem da busca e da lista (/api/anp/campos/). */
function anpField(titulo: string, operador = "Petrobras") {
  return {
    camada: "campos",
    tipo: "Campo de produção",
    titulo,
    atributos: [
      { chave: "ETAPA", rotulo: "Etapa", valor: "Produção" },
      { chave: "OPERADOR_C", rotulo: "Operador", valor: operador },
      { chave: "NOM_BACIA", rotulo: "Bacia", valor: "Recôncavo" },
    ],
    bbox: [-38.6, -12.8, -38.4, -12.6],
    geometria: SQUARE,
  };
}

const fieldList =
  (...titles: string[]) =>
  () =>
    Response.json({ resultados: titles.map((t) => anpField(t)), indisponiveis: [], fonte: "ANP / GeoMaps" });

/**
 * fetch falso: respostas por trecho do endereço (o PlatformProvider também chama a API, ex.:
 * /api/conta/, que recebe 404). Guarda os endereços pedidos.
 */
function routeFetch(routes: Record<string, () => Response | Promise<Response>>) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      const match = Object.keys(routes).find((part) => url.includes(part));
      return Promise.resolve(match ? routes[match]!() : Response.json({}, { status: 404 }));
    }),
  );
  return calls;
}

/** Resposta falsa do /api/anp/info/ com um poço e o campo dele. */
function anpInfo() {
  return {
    itens: [
      {
        camada: "campos",
        tipo: "Campo de produção",
        titulo: "TAQUIPE",
        atributos: [{ chave: "ETAPA", rotulo: "Etapa", valor: "Produção" }],
      },
      {
        camada: "pocos",
        tipo: "Poço",
        titulo: `7-TQ-6-BA ${XSS}`,
        atributos: [
          { chave: "campo_nome", rotulo: "Campo", valor: "TAQUIPE" },
          { chave: "bacia_nome", rotulo: "Bacia", valor: "Recôncavo" },
          { chave: "profundidade", rotulo: "Profundidade (m)", valor: "1184" },
          { chave: "cadastro", rotulo: "Cadastro ANP", valor: "202400113900" },
        ],
      },
    ],
    indisponiveis: [],
    fonte: "ANP / GeoMaps",
  };
}

describe("<MapExplorer>", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("clique no mapa abre a gaveta do poço, com o campo em 'Também neste ponto'", async () => {
    let resolve: (r: Response) => void = () => {};
    const calls = routeFetch({ "/api/anp/info/": () => new Promise<Response>((r) => (resolve = r)) });
    const { container } = renderMap();
    await mapReady(container);

    fireEvent.click(container.querySelector(".leaflet-basin-map")!);
    // Abre já carregando, na própria gaveta
    expect(screen.getByRole("dialog", { name: "Consultando a ANP…" })).toBeTruthy();
    expect(calls.find((url) => url.startsWith("/api/anp/info/"))).toContain(
      "camadas=pocos%2Ccampos%2Cbacias",
    );

    resolve(Response.json(anpInfo()));
    const drawer = await screen.findByRole("dialog", { name: `7-TQ-6-BA ${XSS}` });
    expect(within(drawer).getByText("Poço • ANP / GeoMaps")).toBeTruthy();
    expect(within(drawer).getByText("TAQUIPE • Recôncavo")).toBeTruthy();
    expect(within(drawer).getByText("1184")).toBeTruthy();
    expect(within(drawer).getByText("202400113900")).toBeTruthy();
    expect(drawer.querySelector("img")).toBeNull();

    fireEvent.click(within(drawer).getByRole("button", { name: "Campo de produção: TAQUIPE" }));
    expect(screen.getByRole("dialog", { name: "TAQUIPE" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Fechar detalhes da ANP" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("busca: sugestões agrupadas, teclado, destaque no mapa e gaveta; Esc limpa", async () => {
    const candeias = {
      camada: "campos",
      tipo: "Campo de produção",
      titulo: "CANDEIAS",
      atributos: [
        { chave: "ETAPA", rotulo: "Etapa", valor: "Produção" },
        { chave: "NOM_BACIA", rotulo: "Bacia", valor: "Recôncavo" },
      ],
      bbox: [-38.6, -12.8, -38.4, -12.6],
      geometria: {
        type: "Polygon",
        coordinates: [
          [
            [-38.6, -12.8],
            [-38.4, -12.8],
            [-38.4, -12.6],
            [-38.6, -12.8],
          ],
        ],
      },
    };
    const well = {
      ...anpInfo().itens[1]!,
      titulo: "1-CAN-1-BA",
      bbox: [-38.5, -12.7, -38.5, -12.7],
      geometria: null,
    };
    const calls = routeFetch({
      "/api/anp/busca/": () =>
        Response.json({ resultados: [candeias, well], indisponiveis: [], fonte: "ANP / GeoMaps" }),
    });
    const { container } = renderMap();
    await mapReady(container);

    const input = screen.getByRole("combobox", { name: /Buscar poço, campo/ });
    fireEvent.change(input, { target: { value: "C" } });
    fireEvent.change(input, { target: { value: "Cand" } });
    const listbox = screen.getByRole("listbox", { hidden: true });
    await within(listbox).findByRole("option", { name: /CANDEIAS/ }, { timeout: 2000 });
    // Debounce: só a última versão do texto foi para a API
    expect(calls.filter((url) => url.startsWith("/api/anp/busca/"))).toEqual([
      "/api/anp/busca/?q=Cand&camadas=pocos%2Ccampos%2Cbacias%2Cblocos",
    ]);
    expect(input.getAttribute("aria-expanded")).toBe("true");
    // Grupos com nome acessível (o título do grupo), na ordem Poços, Campos
    expect(
      within(listbox)
        .getAllByRole("group")
        .map((group) => group.textContent),
    ).toEqual([expect.stringMatching(/^Poços/), expect.stringMatching(/^Campos/)]);
    expect(within(listbox).getByRole("group", { name: "Campos" })).toBeTruthy();

    // Seta para baixo duas vezes: o campo (2º item) fica ativo; Enter escolhe
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const active = input.getAttribute("aria-activedescendant")!;
    expect(document.getElementById(active)!.textContent).toContain("CANDEIAS");
    fireEvent.keyDown(input, { key: "Enter" });

    const drawer = screen.getByRole("dialog", { name: "CANDEIAS" });
    expect(within(drawer).getByText("Campo • ANP / GeoMaps")).toBeTruthy();
    expect(container.querySelectorAll(".anp-highlight-shape")).toHaveLength(1);
    fireEvent.click(within(drawer).getByRole("button", { name: "Fechar detalhes da ANP" }));

    // Esc com a lista fechada tira o destaque e limpa o texto
    fireEvent.keyDown(input, { key: "Escape" });
    expect((input as HTMLInputElement).value).toBe("");
    expect(container.querySelectorAll(".anp-highlight-shape")).toHaveLength(0);
  });

  it("erro da ANP aparece na gaveta", async () => {
    routeFetch({
      "/api/anp/info/": () => Response.json({ error: "O servidor da ANP não respondeu." }, { status: 502 }),
    });
    const { container } = renderMap();
    await mapReady(container);
    fireEvent.click(container.querySelector(".leaflet-basin-map")!);
    const drawer = await screen.findByRole("dialog", { name: "ANP indisponível" });
    expect(within(drawer).getByRole("alert").textContent).toBe("O servidor da ANP não respondeu.");
  });

  it("mostra só a ANP: lista de campos da ANP, sem marcadores do site nem vista esquemática", async () => {
    const calls = routeFetch({ "/api/anp/campos/": fieldList("CANDEIAS", `TAQUIPE ${XSS}`) });
    const { container } = renderMap();
    await mapReady(container);

    const list = screen.getByRole("complementary", { name: "Campos da ANP na Bacia do Recôncavo" });
    await within(list).findByRole("button", { name: /CANDEIAS/ });
    expect(within(list).getByText("2 campos")).toBeTruthy();
    expect(within(list).getAllByText("Produção • Petrobras")).toHaveLength(2);
    expect(calls).toContain("/api/anp/campos/?bacia=Rec%C3%B4ncavo");
    // Nome com HTML vindo da ANP aparece como texto
    expect(within(list).getByText(`TAQUIPE ${XSS}`)).toBeTruthy();
    expect(container.querySelector("img[src='x']")).toBeNull();

    // Nada do conteúdo do site no mapa: nem marcadores, nem filtros, nem vista esquemática
    expect(container.querySelector(".leaflet-marker-icon")).toBeNull();
    expect(screen.queryByText("Campo de Quiambina")).toBeNull();
    expect(screen.queryByRole("button", { name: "Esquemático" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Tipo de Fluido / Uso" })).toBeNull();
  });

  it("campo da lista: destaque, gaveta e acervo do site quando o nome bate", async () => {
    routeFetch({ "/api/anp/campos/": fieldList("QUIAMBINA", "TAQUIPE") });
    const { container } = renderMap();
    await mapReady(container);

    fireEvent.click(await screen.findByRole("button", { name: /QUIAMBINA/ }));
    let drawer = screen.getByRole("dialog", { name: "QUIAMBINA" });
    expect(within(drawer).getByText("Petrobras • Recôncavo")).toBeTruthy();
    // "Campo de Quiambina" do site = "QUIAMBINA" da ANP: entra o link do simulador
    expect(
      within(drawer)
        .getByRole("link", { name: /Simulador 3D/ })
        .getAttribute("href"),
    ).toBe("/simulador?campo=quiambina");
    expect(container.querySelectorAll(".anp-highlight-shape")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /QUIAMBINA/, pressed: true })).toBeTruthy();
    fireEvent.click(within(drawer).getByRole("button", { name: "Fechar detalhes da ANP" }));

    // Sem campo correspondente no site: só os dados da ANP; o destaque anterior é trocado
    fireEvent.click(screen.getByRole("button", { name: /TAQUIPE/ }));
    drawer = screen.getByRole("dialog", { name: "TAQUIPE" });
    expect(within(drawer).queryByRole("link", { name: /Simulador 3D/ })).toBeNull();
    expect(within(drawer).queryByRole("button", { name: /RV em Desenvolvimento/ })).toBeNull();
    expect(container.querySelectorAll(".anp-highlight-shape")).toHaveLength(1);
  });

  it("lista de campos indisponível mostra o erro", async () => {
    routeFetch({
      "/api/anp/campos/": () => Response.json({ error: "O servidor da ANP não respondeu." }, { status: 502 }),
    });
    renderMap();
    expect((await screen.findByRole("alert")).textContent).toBe("O servidor da ANP não respondeu.");
  });
});
