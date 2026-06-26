import { SubcontratosView } from "@/components/construccion/SubcontratosView";

export default async function SubcontratosPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <SubcontratosView projectId={resolvedParams.id} />;
}
