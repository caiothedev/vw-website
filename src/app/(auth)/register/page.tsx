"use client"

import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { useLanguage } from "@/_lib/contexts/LanguageContext"
import { getCSRFToken } from "@/_hooks/useCSRF"
import ShowPassword from "@/_components/ui/ShowPassword"
import { FormAlert, FieldError } from "@/_components/ui/FormAlert"

type FieldErrors = Partial<Record<"name" | "email" | "password" | "confirmPassword" | "phone", string>>

export default function Register() {
    const router = useRouter()
    const { t } = useLanguage()

    const [showPassword, setShowPassword] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [globalError, setGlobalError] = useState<string | null>(null)
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()
        setGlobalError(null)
        setFieldErrors({})
 
        const form = e.currentTarget
        const name = (form.elements.namedItem("name") as HTMLInputElement).value.trim()
        const email = (form.elements.namedItem("email") as HTMLInputElement).value.trim()
        const password = (form.elements.namedItem("password") as HTMLInputElement).value
        const confirmPassword = (form.elements.namedItem("confirmPassword") as HTMLInputElement).value

        if (!email.includes("@")) {
            setFieldErrors({ email: "Email inválido." })
            return
        }
 
        if (password !== confirmPassword) {
            setFieldErrors({ confirmPassword: "As senhas não conferem." })
            return
        }
 
        setIsLoading(true)
 
        try {
            const csrf = await getCSRFToken()

            const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-csrf-token": csrf,
                },
                body: JSON.stringify({ name, email, password }),
            })
 
            const json = await res.json()
 
            if (!res.ok) {
                if (json.fields) {
                    setFieldErrors(json.fields as FieldErrors)
                } else {
                    setGlobalError(json.error ?? "Erro ao criar conta.")
                }
                return
            }
 
            router.push("/login?registered=1")
        } catch {
            setGlobalError("Erro de conexão. Tente novamente.")
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="min-h-[75vh] max-h-[calc(110vh-100px)] md:max-h-[calc(100vh-124px)] flex flex-col items-center justify-center bg-gradient-to-br from-[#202020] to-[var(--dark-blue)] px-6 py-6 md:py-10 md:px-12 lg:px-20">
            <form onSubmit={handleSubmit} className="w-full max-w-md bg-[var(--white-background)] rounded-2xl p-6 md:p-8 shadow-xl">
                <div className="mb-6">
                    <h1 className="text-4xl font-semibold vw-font mb-1">
                        {t.auth.register.title}
                    </h1>
                    <h2 className="text-lg vw-font leading-none">
                        {t.auth.register.caption}
                    </h2>
                </div>
                <FormAlert type="error" message={globalError} />
                <div className="flex flex-col gap-4">
                    <input
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        aria-invalid={fieldErrors.name ? true : undefined}
                        aria-describedby={fieldErrors.name ? "register-name-error" : undefined}
                        placeholder={t.auth.register.inputs.name}
                        className="w-full px-3 py-2 rounded-lg hover:bg-[var(--white-border)]/10 outline-none border-2 border-[var(--white-border)] focus:border-[var(--white-border-hover)] transition-normal"
                        maxLength={512}
                    />
                    <FieldError id="register-name-error" message={fieldErrors.name} />
                    <input
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        aria-invalid={fieldErrors.email ? true : undefined}
                        aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
                        placeholder={t.auth.register.inputs.email}
                        className="w-full px-3 py-2 rounded-lg hover:bg-[var(--white-border)]/10 outline-none border-2 border-[var(--white-border)] focus:border-[var(--white-border-hover)] transition-normal"
                        minLength={4}
                        maxLength={256}
                    />
                    <FieldError id="register-email-error" message={fieldErrors.email} />
                    <div className="relative">
                        <input
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            required
                            aria-invalid={fieldErrors.password ? true : undefined}
                            aria-describedby={fieldErrors.password ? "register-password-error" : undefined}
                            placeholder={t.auth.register.inputs.password}
                            className="w-full px-3 py-2 rounded-lg hover:bg-[var(--white-border)]/10 outline-none border-2 border-[var(--white-border)] focus:border-[var(--white-border-hover)] transition-normal"
                            minLength={8}
                            maxLength={128}
                        />
                        <ShowPassword show={showPassword} setShow={setShowPassword} />
                    </div>
                    <FieldError id="register-password-error" message={fieldErrors.password} />
                    <div className="relative">
                        <input
                            name="confirmPassword"
                            type={showPassword ? "text" : "password"}
                            autoComplete="new-password"
                            required
                            aria-invalid={fieldErrors.confirmPassword ? true : undefined}
                            aria-describedby={fieldErrors.confirmPassword ? "register-confirmPassword-error" : undefined}
                            placeholder={t.auth.register.inputs.confirmPassword}
                            className="w-full px-3 py-2 rounded-lg hover:bg-[var(--white-border)]/10 outline-none border-2 border-[var(--white-border)] focus:border-[var(--white-border-hover)] transition-normal"
                            minLength={8}
                            maxLength={128}
                        />
                    </div>
                    <FieldError id="register-confirmPassword-error" message={fieldErrors.confirmPassword} />
                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full py-3 rounded-xl bg-[var(--dark-blue)] hover:bg-[var(--medium-blue)] text-[var(--white-text)] font-semibold transition-normal active:scale-95 disabled:opacity-60 cursor-pointer"
                    >
                        {t.auth.register.button[isLoading ? "loading" : "register"]}
                    </button>
                </div>
                <div className="flex flex-col mt-3">
                    <p className="text-sm">{t.auth.footerText.agreeTerms}{" "}
                        <Link href="/terms-of-use" className="font-semibold">{t.auth.footerText.termsOfUse}</Link>.
                    </p>
                    <p className="text-sm">{t.auth.footerText.alreadyHaveAccount}{" "}
                        <Link href="/login" className="font-semibold">{t.auth.footerText.login}</Link>
                    </p>
                </div>
            </form>
        </div>
    )
}