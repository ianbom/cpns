import type { DocumentRecord, ScopedRecord } from "@/lib/data/schema";
import { Sources } from "./sources";
import { Panel } from "./ui";

export function ScopedPanel({ title, items, documents }: { title: string; items: ScopedRecord[]; documents: DocumentRecord[] }) {
  return <Panel title={title}>
    {!items.length && <p className="text-sm text-muted-foreground">Belum tercatat di data terstruktur.</p>}
    {items.length > 0 && <ul className="divide-y divide-border">
      {items.map((item) => <li key={item.id} className="py-2">
        <details>
          <summary className="cursor-pointer break-words text-sm font-medium">{item.title}</summary>
          <p className="my-2 whitespace-pre-wrap break-words text-sm">{item.raw_text}</p>
          {item.condition && <p className="my-2 text-sm">{item.condition}</p>}
          <Sources references={item.source_references} documents={documents} />
        </details>
      </li>)}
    </ul>}
  </Panel>;
}
