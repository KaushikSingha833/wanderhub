import type { Metadata } from "next";
import GuardianPublicClient from "./GuardianPublicClient";

export const metadata: Metadata = {
  title: "AERO Guardian — Shared Safety Update",
  robots: {
    index: false,
    follow: false,
  },
};

export default function GuardianSharePage() {
  return <GuardianPublicClient />;
}

