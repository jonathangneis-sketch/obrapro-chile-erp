import React from 'react';
import { LicitacionesClient } from './LicitacionesClient';

export default function LicitacionesPage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white">
      <div className="max-w-[1600px] mx-auto p-4 md:p-8">
        <LicitacionesClient />
      </div>
    </div>
  );
}
