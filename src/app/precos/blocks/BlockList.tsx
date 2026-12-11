import { BathtubIcon, ShowerIcon } from "@/components/icons";
import type { Block } from "@/lib/price-list";
import { Callout } from "./Callout";
import { ExtrasList } from "./ExtrasList";
import { GenericService } from "./GenericService";
import { PriceTable, type TableColumns } from "./PriceTable";
import { SizeCoatGrid } from "./SizeCoatGrid";
import { SizeStrip } from "./SizeStrip";
import { TosaBox } from "./TosaBox";

function key(block: Block, index: number) {
  return `${block.type}-${index}`;
}

/** Renders a group's blocks in the API's order. Every block type has a rendering (FR-013). */
export function BlockList({ blocks, columns }: { blocks: Block[]; columns?: TableColumns }) {
  return blocks.map((block, index) => {
    switch (block.type) {
      case "sizeCoatGrid":
        return (
          <SizeCoatGrid
            key={key(block, index)}
            block={block}
            icon={block.unit === "package" ? <BathtubIcon size={22} /> : <ShowerIcon size={22} />}
          />
        );
      case "sizeStrip":
        return <SizeStrip key={key(block, index)} block={block} />;
      case "tosaBox":
        return <TosaBox key={key(block, index)} block={block} />;
      case "extras":
        return <ExtrasList key={key(block, index)} block={block} />;
      case "table":
        return (
          <PriceTable
            key={key(block, index)}
            block={block}
            columns={columns ?? { name: "Serviço", description: "O que inclui", price: "Preço", caption: "Preços" }}
          />
        );
      case "callout":
        return <Callout key={key(block, index)} block={block} />;
      case "single":
      case "generic":
        return <GenericService key={key(block, index)} block={block} />;
    }
  });
}
