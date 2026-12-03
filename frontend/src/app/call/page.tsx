import type { Metadata } from "next";
import { CallClient } from "@/components/call/CallClient";

export const metadata: Metadata = {
  title: "Accessible Call",
  description:
    "Skeleton of a call between a person who signs and a person who speaks. Signs are read by the experimental ISL alphabet model (letters only, not validated), speech becomes English text on the device, and the preview exchanges text only between two browser windows on the same RTSLR server.",
};

export default function CallPage() {
  return <CallClient />;
}
