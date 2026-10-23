/**
 * Testes do leitor de Server-Sent Events (src/core/SseParser.js).
 */

import { describe, expect, it } from "vitest";
import { SseParser } from "../src/core/SseParser.js";

const block = (event) => `data: ${JSON.stringify(event)}\n\n`;

describe("SseParser.feed", () => {
  it("lê vários eventos de um único pedaço", () => {
    const parser = new SseParser();
    const events = parser.feed(
      block({ type: "sources", sources: [] }) + block({ type: "delta", text: "Olá" }),
    );
    expect(events).toEqual([
      { type: "sources", sources: [] },
      { type: "delta", text: "Olá" },
    ]);
  });

  it("junta um evento que chegou cortado em vários pedaços", () => {
    const parser = new SseParser();
    const full = block({ type: "delta", text: "Bacia do Recôncavo" });
    expect(parser.feed(full.slice(0, 10))).toEqual([]);
    expect(parser.feed(full.slice(10, 25))).toEqual([]);
    expect(parser.feed(full.slice(25))).toEqual([{ type: "delta", text: "Bacia do Recôncavo" }]);
  });

  it("aceita quebras de linha \\r\\n", () => {
    const parser = new SseParser();
    expect(parser.feed('data: {"type":"done"}\r\n\r\n')).toEqual([{ type: "done" }]);
  });

  it("ignora comentários, event: e id:", () => {
    const parser = new SseParser();
    expect(parser.feed(': ping\n\nevent: msg\nid: 7\ndata: {"type":"done"}\n\n')).toEqual([{ type: "done" }]);
  });

  it("junta várias linhas data: do mesmo evento", () => {
    const parser = new SseParser();
    expect(parser.feed('data: {"type":\ndata: "delta","text":"x"}\n\n')).toEqual([
      { type: "delta", text: "x" },
    ]);
  });

  it("flush() entrega o último evento sem linha em branco final", () => {
    const parser = new SseParser();
    expect(parser.feed('data: {"type":"done"}')).toEqual([]);
    expect(parser.flush()).toEqual([{ type: "done" }]);
    expect(parser.flush()).toEqual([]);
  });
});

describe("SseParser.read", () => {
  it("lê um ReadableStream de bytes, inclusive com acentos cortados no meio", async () => {
    const bytes = new TextEncoder().encode(block({ type: "delta", text: "ação" }) + block({ type: "done" }));
    // Corta no meio de um caractere de 2 bytes para testar o decodificador em streaming
    const cut = bytes.indexOf(0xc3) + 1;
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, cut));
        controller.enqueue(bytes.slice(cut));
        controller.close();
      },
    });

    const events = [];
    await SseParser.read(stream, (e) => events.push(e));
    expect(events).toEqual([{ type: "delta", text: "ação" }, { type: "done" }]);
  });
});
