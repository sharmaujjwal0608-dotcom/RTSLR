import type { Metadata } from "next";
import { HomePage } from "@/components/home/HomePage";

export const metadata: Metadata = {
  title: { absolute: "RTSLR — Turn signs into text and speech" },
  description:
    "Try experimental ASL fingerspelling, custom sign samples and a camera-free simulator in your browser. Validated Indian Sign Language recognition is in development.",
};

export default function Page() {
  return <HomePage />;
}
