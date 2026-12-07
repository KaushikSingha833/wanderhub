"use client";

import { motion } from "framer-motion";

export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <motion.div
        className="fixed top-0 left-0 right-0 h-[2px] bg-emerald-500 z-[100] origin-left pointer-events-none"
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{ scaleX: 1, opacity: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      />
      <div className="h-full w-full">{children}</div>
    </>
  );
}
