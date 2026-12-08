// Garante que o `src/proxy.ts` entrou no build do Next.
//
// O Next só carrega o proxy (antigo middleware) se ele estiver no mesmo nível
// de `app/`; com `src/app`, isso significa `src/proxy.ts`. Um arquivo no lugar
// errado é ignorado sem erro, e CSRF, rate limit e headers de segurança somem
// em silêncio. Rode depois de `next build`.
import { readFileSync, existsSync } from "node:fs"

const candidates = [
    ".next/server/functions-config-manifest.json",
    ".next/server/middleware-manifest.json",
]

function hasProxy(file) {
    if (!existsSync(file)) return false
    const manifest = JSON.parse(readFileSync(file, "utf8"))
    const entries = {
        ...(manifest.functions ?? {}),
        ...(manifest.middleware ?? {}),
    }
    return Object.keys(entries).some(key => key === "/_middleware" || key === "/")
}

if (!candidates.some(hasProxy)) {
    console.error("[check-proxy] o proxy NÃO está no build. Ele precisa estar em src/proxy.ts.")
    process.exit(1)
}

console.log("[check-proxy] proxy presente no build.")