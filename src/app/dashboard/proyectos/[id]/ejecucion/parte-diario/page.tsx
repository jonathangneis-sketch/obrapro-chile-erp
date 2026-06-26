import { ParteDiarioPage } from "@/components/construccion/ParteDiarioForm";

export default async function ParteDiarioAppPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <ParteDiarioPage projectId={resolvedParams.id} />;
}

