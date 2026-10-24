/**
 * Markdown das respostas da IA desenhado como elementos React: HTML vindo do modelo vira
 * texto, e só links seguros viram <a>.
 */

import { render } from "@testing-library/react";

import { Markdown } from "@/components/assistant/Markdown";

import { XSS } from "../support/fixtures";

describe("<Markdown>", () => {
  it("mostra HTML como texto, sem criar elementos", () => {
    const { container } = render(<Markdown text={`Olá ${XSS} **negrito**`} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain(XSS);
    expect(container.querySelector("strong")?.textContent).toBe("negrito");
  });

  it("desenha listas e parágrafos", () => {
    const { container } = render(<Markdown text={"Intro\n- um\n- dois\n1. primeiro"} />);
    expect(container.querySelectorAll("p")).toHaveLength(1);
    expect(container.querySelectorAll("ul li")).toHaveLength(2);
    expect(container.querySelectorAll("ol li")).toHaveLength(1);
  });

  it("citação vira link só com endereço seguro", () => {
    const { container } = render(
      <Markdown
        text="Ver [1] e [2]."
        sources={[
          { n: 1, titulo: "Fonte boa", url: "/plataforma#mapa-bacia" },
          { n: 2, titulo: "Fonte ruim", url: "javascript:alert(1)" },
        ]}
      />,
    );
    const cites = container.querySelectorAll(".ai-cite");
    expect(cites).toHaveLength(2);
    expect(cites[0]?.tagName).toBe("A");
    expect(cites[0]?.getAttribute("href")).toBe("/plataforma#mapa-bacia");
    expect(cites[1]?.tagName).toBe("SPAN");
    expect(container.querySelector('[href^="javascript:"]')).toBeNull();
  });
});
