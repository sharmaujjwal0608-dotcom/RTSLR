import type { MetadataRoute } from "next";

/* A manifest cannot read CSS tokens: these two are `--background` (light) and
   the ground of app/icon.svg. Change them together with globals.css. */
const PAGE_GROUND = "#faf6f0";
const MARK_GROUND = "#10292d";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RTSLR",
    short_name: "RTSLR",
    description: "Indian Sign Language letters and a fixed list of word signs, read from your camera in the browser. Experimental.",
    start_url: "/",
    display: "standalone",
    background_color: PAGE_GROUND,
    theme_color: MARK_GROUND,
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
