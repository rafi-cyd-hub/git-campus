import { TechCategory } from "@prisma/client";
import { Badge } from "@/components/ui/badge";

const CATEGORY_VARIANT: Record<
  TechCategory,
  "default" | "purple" | "green" | "cyan" | "orange" | "secondary"
> = {
  LANGUAGE: "default",
  FRONTEND: "cyan",
  BACKEND: "purple",
  DATABASE: "green",
  STYLING: "orange",
  TOOL: "secondary",
};

interface TechnologyTagProps {
  name: string;
  category: TechCategory;
  evidenceSource?: string;
}

export function TechnologyTag({
  name,
  category,
  evidenceSource,
}: TechnologyTagProps) {
  return (
    <Badge
      variant={CATEGORY_VARIANT[category]}
      title={evidenceSource ? `Evidence: ${evidenceSource}` : undefined}
    >
      {name}
    </Badge>
  );
}
