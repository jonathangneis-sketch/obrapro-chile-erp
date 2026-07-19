import { F29ConsolidadoView } from "@/components/finanzas/F29ConsolidadoView";

export default async function F29Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  return <F29ConsolidadoView projectId={resolvedParams.id} />;
}
