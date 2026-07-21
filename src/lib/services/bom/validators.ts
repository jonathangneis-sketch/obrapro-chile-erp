import { BOMItemV1, ValidationResult } from "@/types/engineering";

export const BOMValidator = {
  validate(items: Partial<BOMItemV1>[]): ValidationResult {
    const errors: string[] = [];

    items.forEach((item, index) => {
      if (!item.category || item.category.trim() === "") {
        errors.push(`Item ${index}: Category is required`);
      }
      if (!item.description || item.description.trim() === "") {
        errors.push(`Item ${index}: Description is required`);
      }
      if (!item.unit || item.unit.trim() === "") {
        errors.push(`Item ${index}: Unit is required`);
      }
      if (
        item.quantity === undefined ||
        item.quantity === null ||
        Number.isNaN(item.quantity) ||
        item.quantity <= 0
      ) {
        errors.push(`Item ${index}: Quantity must be a valid positive number`);
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
    };
  },
};
