import { useEffect, useState } from "react";

// Builds a sticky table of contents from the rule accordion that is already on the page.
export default function RulesToc({ title }: { title: string }) {
  const [items, setItems] = useState<{ id: string; text: string }[]>([]);
  useEffect(() => {
    const nodes = Array.from(document.querySelectorAll<HTMLDetailsElement>(".page-rules .faq-section > details"));
    nodes.forEach((node, index) => { node.id = "rule-" + (index + 1); });
    setItems(nodes.map((node, index) => ({ id: "rule-" + (index + 1), text: node.querySelector("summary")?.textContent?.replace(/^\d+\.\s*/, "") || "" })));
  }, []);
  if (items.length === 0) return null;
  const open = (id: string) => {
    const node = document.getElementById(id) as HTMLDetailsElement | null;
    if (!node) return;
    node.open = true;
    node.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return <nav className="rules-toc" aria-label={title}>
    <strong>{title}</strong>
    <ol>{items.map((item) => <li key={item.id}><a href={"#" + item.id} onClick={(event) => { event.preventDefault(); open(item.id); }}>{item.text}</a></li>)}</ol>
  </nav>;
}
