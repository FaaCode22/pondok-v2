"use client";

import { motion, MotionConfig } from "motion/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export default function RolePageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 22, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.75, ease: EXPO }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
