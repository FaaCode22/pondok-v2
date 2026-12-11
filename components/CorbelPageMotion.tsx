"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function CorbelTitle({ text }: { text: string }) {
  const words = text.split(" ");
  let n = 0;
  return (
    <h1 aria-label={text} className="cb-home-title whitespace-nowrap text-[28px] font-semibold leading-[1.04] tracking-[-0.025em] lg:text-[clamp(28px,2.4vw,38px)]">
      {words.map((w, wi) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="inline-block overflow-hidden pb-[.08em] align-top -mb-[.08em]">
            {[...w].map((c, ci) => {
              const d = n++ * 0.02;
              return (
                <motion.span key={ci} className="inline-block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: EXPO, delay: d }}>
                  {c}
                </motion.span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </h1>
  );
}

export function CorbelSub({ children, className = "sub" }: { children: ReactNode; className?: string }) {
  return (
    <motion.p
      className={className}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EXPO, delay: 0.12 }}
    >
      {children}
    </motion.p>
  );
}

export function CorbelCard({ i = 0, className = "card", children }: { i?: number; className?: string; children: ReactNode }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, ease: EXPO, delay: 0.05 + i * 0.07 }}
    >
      {children}
    </motion.div>
  );
}

export function CorbelRow({ i = 0, children }: { i?: number; children: ReactNode }) {
  return (
    <motion.tr
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: CALM, delay: Math.min(i, 10) * 0.035 + 0.18 }}
    >
      {children}
    </motion.tr>
  );
}
