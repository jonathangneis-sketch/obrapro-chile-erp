import Sidebar from "@/components/kernel/Sidebar";
import CommandCenter from "@/components/kernel/CommandCenter";

export const metadata = {
  title: "Estudios MVP | Terminal de Ingeniería",
  description: "Plataforma de ingeniería de alto rendimiento para auditoría SEC y OGUC.",
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar persistente con Glassmorphism */}
      <Sidebar />
      
      <main className="flex-1 flex flex-col min-w-0 relative bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-zinc-900 via-black to-black">
        {/* Header de Mando */}
        <CommandCenter />
        
        {/* Área de Trabajo con Scroll Independiente */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 lg:p-10">
          <div className="max-w-7xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700">
            {children}
          </div>
        </div>
        
        {/* Decoración de fondo industrial */}
        <div className="absolute inset-0 pointer-events-none carbon-overlay mix-blend-overlay" />
      </main>
    </div>
  );
}
