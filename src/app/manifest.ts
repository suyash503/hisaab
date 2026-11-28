import type { MetadataRoute } from "next";

// Lets each flatmate "Add to Home screen" and open Hisaab full-screen like a native app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hisaab: flat expenses",
    short_name: "Hisaab",
    description: "Who paid, who owes whom, settled every 28th.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f3ee",
    theme_color: "#1f6b4b",
    icons: [
      { src: "/pwa-icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/pwa-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/pwa-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
