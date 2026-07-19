"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { LucideIcon, ArrowRight, Activity, TrendingUp } from "lucide-react";

export interface ModuleLandingProps {
  title: string;
  description: string;
  icon: LucideIcon;
  gradient: [string, string];
  stats: {
    label: string;
    value: string | number;
    icon: LucideIcon;
    color: string;
  }[];
  modules: {
    href: string;
    title: string;
    desc: string;
    kpi: string;
    icon: LucideIcon;
    color: string;
  }[];
}

// ─── ANIMATION VARIANTS ────────────────────────────────────────────────
const containerVariants: any = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const itemVariants: any = {
  hidden: { opacity: 0, y: 15 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 },
  },
};

export function ModuleLanding({
  title,
  description,
  icon: Icon,
  gradient,
  stats,
  modules,
}: ModuleLandingProps) {
  return (
    <div className="relative min-h-screen w-full bg-[var(--bg-base)] text-[var(--text-primary)] p-6 sm:p-8 md:p-10 lg:p-12 overflow-x-hidden">
      {/* Luces de fondo (Glow effects) */}
      <div
        className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full pointer-events-none opacity-10 dark:opacity-20 blur-[120px]"
        style={{ backgroundColor: gradient[0] }}
      />
      <div
        className="absolute bottom-[20%] right-[-10%] w-[30%] h-[40%] rounded-full pointer-events-none opacity-10 dark:opacity-15 blur-[120px]"
        style={{ backgroundColor: gradient[1] }}
      />

      <div className="relative z-10 max-w-[1400px] mx-auto flex flex-col gap-10">
        {/* HEADER */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="flex flex-col gap-2"
        >
          <div className="flex items-center gap-4">
            <div
              className="w-12 h-12 rounded-2xl p-[1px] shadow-xl"
              style={{
                background: `linear-gradient(135deg, ${gradient[0]}, ${gradient[1]})`,
                boxShadow: `0 10px 30px -10px ${gradient[0]}80`,
              }}
            >
              <div className="w-full h-full bg-[var(--bg-surface)] rounded-[15px] flex items-center justify-center backdrop-blur-xl">
                <Icon className="w-6 h-6" style={{ color: gradient[0] }} />
              </div>
            </div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-display bg-clip-text text-transparent bg-gradient-to-r from-gray-900 to-gray-600 dark:from-white dark:to-gray-400">
                {title}
              </h1>
              <div className="flex items-center gap-2 text-[var(--text-muted)] text-sm font-medium mt-1">
                <span>{description}</span>
              </div>
            </div>
          </div>
        </motion.header>

        {/* KPIs FINANCIEROS / STATS */}
        <motion.section
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {stats.map((stat, i) => (
            <motion.div
              key={i}
              variants={itemVariants}
              whileHover={{ y: -4, transition: { duration: 0.2 } }}
              className="relative group overflow-hidden rounded-3xl bg-[var(--bg-surface)] border border-black/5 dark:border-white/5 shadow-sm dark:shadow-none p-5 flex flex-col justify-between"
            >
              {/* Glass reflection */}
              <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent dark:from-white/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

              <div className="flex justify-between items-start mb-4">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: `${stat.color}15` }}
                >
                  <stat.icon
                    className="w-5 h-5"
                    style={{ color: stat.color }}
                  />
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] bg-[var(--bg-base)] px-2.5 py-1 rounded-full border border-[var(--border-subtle)]">
                  <Activity className="w-3 h-3" />
                  <span>En vivo</span>
                </div>
              </div>

              <div>
                <div className="text-3xl font-bold text-[var(--text-primary)] font-mono tracking-tight">
                  {stat.value}
                </div>
                <div className="text-sm font-semibold text-[var(--text-secondary)] mt-1 uppercase tracking-wider text-[10px]">
                  {stat.label}
                </div>
              </div>
            </motion.div>
          ))}
        </motion.section>

        {/* BENTO GRID MODULES */}
        <motion.section
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {modules.map((mod, i) => (
            <Link key={i} href={mod.href} className="block group outline-none">
              <motion.div
                variants={itemVariants}
                className="relative h-full flex flex-col p-6 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[0_4px_20px_-4px_rgba(0,0,0,0.02)] dark:shadow-none hover:shadow-2xl transition-all duration-300 overflow-hidden"
              >
                {/* Fondo iluminado en hover */}
                <div className="absolute inset-0 bg-gradient-to-br from-white/50 to-transparent dark:from-white/[0.02] dark:to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <div
                  className="absolute -right-12 -top-12 w-32 h-32 opacity-0 group-hover:opacity-10 dark:group-hover:opacity-[0.15] blur-2xl transition-all duration-700"
                  style={{
                    background: `linear-gradient(to bottom right, ${mod.color}, transparent)`,
                  }}
                />

                <div className="relative z-10 flex items-start gap-4 mb-5">
                  <div
                    className="w-12 h-12 rounded-2xl p-[1px] flex-shrink-0 shadow-lg transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3"
                    style={{
                      background: `linear-gradient(135deg, ${mod.color}80, transparent)`,
                      boxShadow: `0 8px 24px -8px ${mod.color}80`,
                    }}
                  >
                    <div className="w-full h-full bg-[var(--bg-surface)] rounded-[15px] flex items-center justify-center">
                      <mod.icon className="w-5 h-5 text-[var(--text-primary)]" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[var(--text-primary)] font-display tracking-tight group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-[var(--text-primary)] group-hover:to-[var(--text-muted)] transition-all">
                      {mod.title}
                    </h3>
                    <div
                      className="text-[10px] uppercase font-bold tracking-wider mt-1 px-2 py-0.5 rounded-full inline-block border border-[var(--border-subtle)] bg-[var(--bg-base)]"
                      style={{ color: mod.color }}
                    >
                      {mod.kpi}
                    </div>
                  </div>
                </div>

                <p className="relative z-10 text-sm text-[var(--text-secondary)] leading-relaxed flex-grow">
                  {mod.desc}
                </p>

                <div className="relative z-10 mt-6 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-sm font-semibold text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors">
                  <span>Acceder al módulo</span>
                  <div className="w-8 h-8 rounded-full bg-[var(--bg-base)] flex items-center justify-center border border-[var(--border-subtle)] group-hover:bg-[var(--text-primary)] group-hover:text-[var(--bg-base)] transition-all duration-300 group-hover:translate-x-1">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </motion.div>
            </Link>
          ))}
        </motion.section>
      </div>
    </div>
  );
}
