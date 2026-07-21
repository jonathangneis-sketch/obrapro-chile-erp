import { BOMItemV1 } from "@/types/engineering";
import { BOMValidator } from "./validators";

export const BOMSerializer = {
  toJSON(items: BOMItemV1[]): string {
    const validation = BOMValidator.validate(items);
    if (!validation.isValid) {
      throw new Error(
        `BOM Serialization Failed: ${validation.errors.join(", ")}`,
      );
    }
    return JSON.stringify(items, null, 2);
  },

  fromJSON(json: string): BOMItemV1[] {
    try {
      const items = JSON.parse(json) as BOMItemV1[];
      const validation = BOMValidator.validate(items);
      if (!validation.isValid) {
        throw new Error(
          `BOM Deserialization Failed: ${validation.errors.join(", ")}`,
        );
      }
      return items;
    } catch (e) {
      throw new Error("Invalid BOM JSON Format");
    }
  },
};
