/**
 * Desenha a árvore produzida por lib/markdown.ts (respostas do assistente) como elementos
 * React. Nenhum HTML é interpretado: todo texto passa pelo escape do React, e os links das
 * citações já chegam aprovados por safeUrl.
 */

import { Fragment } from "react";

import { type BlockNode, type CitationSource, type InlineNode, parseMarkdown } from "@/lib/markdown";

function Inline({ nodes }: { nodes: InlineNode[] }) {
  return nodes.map((node, i) => {
    switch (node.type) {
      case "text":
        return <Fragment key={i}>{node.text}</Fragment>;
      case "strong":
        return (
          <strong key={i}>
            <Inline nodes={node.children} />
          </strong>
        );
      case "em":
        return (
          <em key={i}>
            <Inline nodes={node.children} />
          </em>
        );
      case "cite":
        return node.href ? (
          <a key={i} className="ai-cite" href={node.href} title={node.title}>
            {node.n}
          </a>
        ) : (
          <span key={i} className="ai-cite" title={node.title}>
            {node.n}
          </span>
        );
    }
  });
}

function Block({ block }: { block: BlockNode }) {
  if (block.type === "p") {
    return (
      <p>
        <Inline nodes={block.children} />
      </p>
    );
  }
  const List = block.type;
  return (
    <List>
      {block.items.map((item, i) => (
        <li key={i}>
          <Inline nodes={item} />
        </li>
      ))}
    </List>
  );
}

export function Markdown({ text, sources = [] }: { text: string; sources?: CitationSource[] }) {
  return parseMarkdown(text, sources).map((block, i) => <Block key={i} block={block} />);
}
