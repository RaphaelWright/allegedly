import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  const open = process.env.NEXT_PUBLIC_WORKSPACE_ENABLED === "true";
  return {
    id: "/",
    name: "Allegedly.",
    short_name: "Allegedly.",
    description: "Some stories deserve a presentation.",
    start_url: open ? "/desk" : "/",
    scope: "/",
    display: "standalone",
    background_color: "#FAF6ED",
    theme_color: "#FAF6ED",
    icons: [
      { src: "/assets/brand/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/assets/brand/app-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/assets/brand/app-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: open
      ? [
          { name: "Spill the tea", url: "/desk/spill" },
          { name: "Inbox", url: "/desk/inbox" },
        ]
      : [],
  };
}
