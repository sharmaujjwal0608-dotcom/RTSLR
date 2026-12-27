import type { Metadata } from "next";
import { CallClient } from "@/components/call/CallClient";

export const metadata: Metadata = {
  title: "Call",
  description:
    "One person signs, the other speaks or types, and both read the conversation as text. Experimental: signs and speech are read with mistakes. Only text is sent; camera and voice stay on each device.",
};

export default function CallPage() {
  return <CallClient />;
}
