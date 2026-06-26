import { MatrizAsistenciaView } from "@/components/construccion/rrhh/MatrizAsistenciaView";

export default async function MatrizAsistenciaPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  return <MatrizAsistenciaView projectId={resolvedParams.id} />;
}
