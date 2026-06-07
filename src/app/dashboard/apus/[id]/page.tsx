"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { APU } from "@/types/apu";
import APUCanvas from "@/components/apus/APUCanvas";
import { ArrowLeft, Loader2 } from "lucide-react";

export default function APUBuilderPage() {
  const params = useParams();
  const router = useRouter();
  const [apu, setApu] = useState<APU | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchApu = async () => {
      try {
        const res = await fetch(`/api/apus/${params.id}`, {
          headers: { Authorization: `Bearer DUMMY_TOKEN` }
        });
        if (res.ok) {
          const data = await res.json();
          setApu(data);
        } else {
          router.push("/dashboard/apus");
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchApu();
  }, [params.id, router]);

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center text-indigo-600">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!apu) return null;

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto h-[calc(100vh-4rem)] flex flex-col">
      <div className="flex items-center gap-4 mb-4">
        <button 
          onClick={() => router.push("/dashboard/apus")}
          className="p-2 hover:bg-gray-100 rounded-full transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-gray-600" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            Constructor APU
            <span className="text-sm font-mono bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded">
              {apu.codigo}
            </span>
          </h1>
        </div>
      </div>

      <div className="flex-1 min-h-0 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
        <APUCanvas initialApu={apu} />
      </div>
    </div>
  );
}
