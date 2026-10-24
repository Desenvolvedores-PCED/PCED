/**
 * Leitor de Server-Sent Events (SSE) para respostas em streaming.
 *
 * O assistente de IA responde com "text/event-stream": blocos separados por uma linha em
 * branco, cada um com uma ou mais linhas "data: {json}". Os pedaços que chegam pela rede
 * podem cortar um bloco no meio, então o parser guarda o resto até o bloco se completar.
 */

export class SseParser<T = unknown> {
  private buffer = "";

  /** Recebe mais um pedaço de texto e devolve os eventos que ficaram completos. */
  feed(chunk: string): T[] {
    // Normaliza quebras de linha (\r\n e \r também são válidas em SSE)
    this.buffer += chunk.replace(/\r\n?/g, "\n");
    const events: T[] = [];
    let boundary: number;
    while ((boundary = this.buffer.indexOf("\n\n")) !== -1) {
      const block = this.buffer.slice(0, boundary);
      this.buffer = this.buffer.slice(boundary + 2);
      const event = SseParser.parseBlock<T>(block);
      if (event !== undefined) events.push(event);
    }
    return events;
  }

  /** Processa o que sobrou quando o stream termina sem linha em branco final. */
  flush(): T[] {
    const rest = this.buffer;
    this.buffer = "";
    const event = SseParser.parseBlock<T>(rest);
    return event === undefined ? [] : [event];
  }

  /**
   * Converte um bloco SSE no objeto do evento. Linhas que não são "data:" (comentários
   * ":", "event:", "id:") são ignoradas. Devolve undefined se o bloco não tiver dados.
   */
  static parseBlock<T>(block: string): T | undefined {
    const data = block
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("");
    return data ? (JSON.parse(data) as T) : undefined;
  }

  /** Lê um ReadableStream de bytes até o fim, entregando cada evento a `onEvent`. */
  static async read<T>(stream: ReadableStream<Uint8Array>, onEvent: (event: T) => void): Promise<void> {
    const parser = new SseParser<T>();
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
