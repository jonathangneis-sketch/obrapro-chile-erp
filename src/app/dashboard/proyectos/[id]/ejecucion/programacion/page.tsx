import { ReactElement, use } from "react";
import GanttView from "@/components/programacion/GanttView";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function ProgramacionPage(props: PageProps): ReactElement {
  const params = use(props.params);
  return <GanttView projectId={params.id} />;
}
