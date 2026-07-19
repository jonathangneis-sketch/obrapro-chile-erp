import { KanbanAprobacionesView } from "@/components/finanzas/KanbanAprobacionesView";

export default async function AprobacionesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  return <KanbanAprobacionesView projectId={resolvedParams.id} />;
}
