"use client";
import { toast } from "sonner";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { APU } from "@/types/apu";
import APUCanvas from "@/components/apus/APUCanvas";
import { ArrowLeft, Loader2 } from "lucide-react";
import { APURepository } from "@/lib/repositories/APURepository";

export default function APUBuilderPage() {
  const params = useParams();
  const router = useRouter();
  const [apu, setApu] = useState<APU | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchApu = async () => {
      try {
        if (!params.id) return;
        const repo = new APURepository();
        const data = await repo.getById(params.id as string);
        if (data) {
          setApu(data);
        } else {
          router.push("/dashboard/apus");
        }
      } catch (error) {
        console.error(error);
        toast.error("Ocurrió un error en la operación.");
      } finally {
        setLoading(false);
      }
    };
    fetchApu();
  }, [params.id, router]);

  if (loading) {
    return (
      <div
        className="flex min-h-[50dvh] items-center justify-center"
        style={{ color: "var(--primary)" }}
      >
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!apu) return null;

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto @3xl:h-full @3xl:min-h-[560px] flex flex-col">
      <div className="flex items-center gap-4 mb-4 min-w-0">
        <button
          onClick={() => router.push("/dashboard/apus")}
          className="p-2 shrink-0 rounded-full transition-colors"
          style={{ color: "var(--text-secondary)" }}
          onMouseEnter={(e) =>
            (e.currentTarget.style.background = "var(--bg-elevated)")
          }
          onMouseLeave={(e) =>
            (e.currentTarget.style.background = "transparent")
          }
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h1
            className="text-xl @md:text-2xl font-bold flex flex-wrap items-center gap-2"
            style={{ color: "var(--text-primary)" }}
          >
            Constructor APU
            <span
              className="text-sm font-mono px-2 py-0.5 rounded"
              style={{
                background: "rgba(45,107,228,0.1)",
                color: "var(--primary)",
              }}
            >
              {apu.codigo}
            </span>
          </h1>
        </div>
      </div>

      <div
        className="flex-1 min-h-0 rounded-xl shadow-sm overflow-hidden flex flex-col"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <APUCanvas initialApu={apu} />
      </div>
    </div>
  );
}
