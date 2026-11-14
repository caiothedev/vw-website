
import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
    return {
        id: "/",
        name: "Volkswagen Brasil",
        short_name: "VW Brasil",
        description: "Explore o universo Volkswagen. Volkswagen do Brasil | Hatch, Sedan, SUV, Picape, Elétrico. Tudo o que você imaginar! | A gente sonha porque confia.",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#ffffff",
        theme_color: "#131C5F",
        categories: ["automotive", "lifestyle"],
        lang: "pt-BR",
        icons: [
            {
                src: "/assets/icons/icon-192.png",
                sizes: "192x192",
                type: "image/png",
                purpose: "any",
            },
            {
                src: "/assets/icons/icon-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "any",
            },
            {
                src: "/assets/icons/icon-maskable-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "maskable",
            },
        ],
    }
}