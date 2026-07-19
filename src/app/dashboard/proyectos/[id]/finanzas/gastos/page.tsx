import { ControlGastosView } from "@/components/finanzas/ControlGastosView";

export default async function GastosPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  return <ControlGastosView projectId={resolvedParams.id} />;
}
