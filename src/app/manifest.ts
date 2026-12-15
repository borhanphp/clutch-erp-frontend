import type { MetadataRoute } from "next";

/** Lets the app be added to a phone's home screen and open full-screen like a native app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Clutch Inventory",
    short_name: "Clutch",
    description: "Stock, repairs and purchasing for your shop.",
    start_url: "/dashboard",
    display: "standalone",
    orientation: "portrait",
    background_color: "#eef2f0",
    theme_color: "#0f6e56",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
  };
}
