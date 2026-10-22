/**
 * Leitor de Server-Sent Events (SSE) para respostas em streaming.
 *
 * O assistente de IA responde com "text/event-stream": blocos separados por
 * uma linha em branco, cada um com uma ou mais linhas "data: {json}". Os
 * pedaços que chegam pela rede podem cortar um bloco no meio, então o parser
 * guarda o resto até o bloco se completar.
 */

export class SseParser {
  constructor() {
    this.buffer = "";
  }

  /**
   * Recebe mais um pedaço de texto e devolve os eventos que ficaram completos.
   * @param {string} chunk
   * @returns {any[]} Eventos já convertidos de JSON.
   */
  feed(chunk) {
    // Normaliza quebras de linha (\r\n e \r também são válidas em SSE)
    this.buffer += chunk.replace(/\r\n?/g, "\n");
    const events = [];
    let boundary;
    while ((boundary = this.buffer.indexOf("\n\n")) !== -1) {
      const block = this.buffer.slice(0, boundary);
      this.buffer = this.buffer.slice(boundary + 2);
      const event = SseParser.parseBlock(block);
      if (event !== undefined) events.push(event);
    }
    return events;
  }

  /**
   * Processa o que sobrou no buffer quando o stream termina sem linha em branco final.
   * @returns {any[]}
   */
  flush() {
    const rest = this.buffer;
    this.buffer = "";
    const event = SseParser.parseBlock(rest);
    return event === undefined ? [] : [event];
  }

  /**
   * Converte um bloco SSE no objeto do evento. Linhas que não são "data:"
   * (comentários ":", "event:", "id:") são ignoradas.
   * @param {string} block
   * @returns {any | undefined} undefined se o bloco não tiver dados.
   */
  static parseBlock(block) {
    const data = block
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("");
    return data ? JSON.parse(data) : undefined;
  }

  /**
   * Lê um ReadableStream de bytes até o fim, entregando cada evento a onEvent.
   * @param {ReadableStream<Uint8Array>} stream
   * @param {(event: any) => void} onEvent
   */
  static async read(stream, onEvent) {
    const parser = new SseParser();
    const reader = stream.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      parser.feed(decoder.decode(value, { stream: true })).forEach(onEvent);
    }
    parser.feed(decoder.decode()).forEach(onEvent);
    parser.flush().forEach(onEvent);
  }
}
