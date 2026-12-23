import type { MetadataRoute } from "next";

/**
 * Lets phones install the student portal from the browser ("Add to Home Screen" / "Install app"), so iPhone users
 * get an app icon without the App Store. It opens the portal; signed-out people land on the login page.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/student",
    name: "Kitchen Auto Pilot",
    short_name: "KAP",
    description: "Lessons, live classes and certificates for Kitchen Auto Pilot students.",
    start_url: "/student",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f3f1",
    theme_color: "#0b0b0f",
    lang: "en-IN",
    categories: ["education", "business"],
    icons: [
      { src: "/app-icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/app-icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
