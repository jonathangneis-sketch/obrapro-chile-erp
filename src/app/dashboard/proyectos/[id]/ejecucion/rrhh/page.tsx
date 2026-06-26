import { DirectorioPersonalView } from "@/components/construccion/rrhh/DirectorioPersonalView";

export default async function DirectorioPersonalPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <DirectorioPersonalView projectId={resolvedParams.id} />;
}
