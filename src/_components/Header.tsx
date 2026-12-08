"use client"

import Link from "next/link"
import Image from "next/image"
import { useState, useEffect, useRef } from "react"
import { useLanguage } from "@/_lib/contexts/LanguageContext"
import { useAuth } from "@/_lib/contexts/AuthContext"

export default function Header() {
    const { user, isLoading, logout } = useAuth()
    const [isMenuOpen, setIsMenuOpen] = useState(false)
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false)
    const { t } = useLanguage()

    const handleNavigate = () => {
        setIsMenuOpen(false)
    }

    const profileModalRef = useRef<HTMLDivElement>(null)

    const profileContainerRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                isProfileModalOpen &&
                profileContainerRef.current &&
                profileModalRef.current &&
                !profileContainerRef.current.contains(event.target as Node) &&
                !profileModalRef.current.contains(event.target as Node)
            ) {
                setIsProfileModalOpen(false)
            }
        }

        document.addEventListener("mousedown", handleClickOutside)

        return () => {
            document.removeEventListener("mousedown", handleClickOutside)
        }
    }, [isProfileModalOpen])

    return (
        <header className="w-full flex items-center justify-center px-6 py-5 md:py-8 md:px-12 lg:px-20 relative">
            <div className="w-[25%] flex justify-start items-center">
                <button onClick={() => setIsMenuOpen(true)} className="size-15 p-3 rounded-full cursor-pointer">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 5h16" />
                        <path d="M4 12h16" />
                        <path d="M4 19h16" />
                    </svg>
                </button>
            </div>
            <div className="w-[50%] h-full flex items-center justify-center">
                <Link href="/" className="relative size-15 active:scale-95 hover:scale-105 transition-fast">
                    <svg width="64" height="64" viewBox="0 0 64 64" fill="var(--dark-blue)">
                        <path d="M32 61.056C16.064 61.056 3.008 47.936 3.008 32C3.008 28.416 3.648 25.024 4.864 21.824L21.824 55.936C22.016 56.384 22.336 56.768 22.848 56.768C23.36 56.768 23.68 56.384 23.872 55.936L31.68 38.464C31.744 38.272 31.872 38.08 32.064 38.08C32.256 38.08 32.32 38.272 32.448 38.464L40.256 55.936C40.448 56.384 40.768 56.768 41.28 56.768C41.792 56.768 42.112 56.384 42.304 55.936L59.264 21.824C60.48 25.024 61.12 28.416 61.12 32C60.992 47.936 47.936 61.056 32 61.056ZM32 25.408C31.808 25.408 31.744 25.216 31.616 25.024L22.528 4.544C25.472 3.456 28.672 2.88 32 2.88C35.328 2.88 38.528 3.456 41.472 4.544L32.384 25.024C32.256 25.28 32.192 25.408 32 25.408ZM22.72 46.464C22.528 46.464 22.464 46.272 22.336 46.08L7.616 16.384C10.24 12.352 13.76 8.96 18.048 6.592L28.672 30.208C28.8 30.592 29.12 30.72 29.44 30.72H34.56C34.944 30.72 35.2 30.656 35.392 30.208L46.016 6.592C50.24 8.96 53.824 12.352 56.448 16.384L41.6 46.08C41.536 46.272 41.408 46.464 41.216 46.464C41.024 46.464 40.96 46.272 40.832 46.08L35.264 33.408C35.072 32.96 34.816 32.896 34.432 32.896H29.312C28.928 32.896 28.672 32.96 28.48 33.408L23.104 46.08C23.04 46.272 22.912 46.464 22.72 46.464ZM32 64C49.728 64 64 49.728 64 32C64 14.272 49.728 0 32 0C14.272 0 0 14.272 0 32C0 49.728 14.272 64 32 64Z" />
                    </svg>
                </Link>
            </div>
            <div className="w-[25%] flex justify-end">
                <div ref={profileContainerRef}>
                    <button onClick={() => setIsProfileModalOpen(prev => !prev)} className="group relative size-15 p-3 rounded-full cursor-pointer">
                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="8" r="5" />
                            <path d="M20 21a8 8 0 0 0-16 0" />
                        </svg>
                        {!isLoading && user && (
                            <div className="absolute bg-[var(--dark-blue)] group-hover:bg-[var(--medium-blue)] p-1.5 rounded-full bottom-3.5 right-4 transition-normal" />
                        )}
                    </button>
                </div>
            </div>
            <div onClick={() => setIsMenuOpen(false)} className={`fixed inset-0 z-50 bg-black/50 shadow-[0_0_15px_rgba(0,0,0,0.25)] transition-normal ${isMenuOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0" }`}>
                <div onClick={(e) => e.stopPropagation()} className={`fixed flex flex-col gap-10 h-full w-[90%] sm:w-[80%] md:w-[65%] lg:w-[50%] bg-[var(--white-background)] rounded-r-3xl p-6 lg:p-10 transition-normal ${isMenuOpen ? "opacity-100 translate-x-0" : "opacity-75 -translate-x-25" }`}>
                    <div className="flex flex-row items-start justify-between">
                        <svg width="64" height="64" viewBox="0 0 64 64" fill="var(--dark-blue)">
                            <path d="M32 61.056C16.064 61.056 3.008 47.936 3.008 32C3.008 28.416 3.648 25.024 4.864 21.824L21.824 55.936C22.016 56.384 22.336 56.768 22.848 56.768C23.36 56.768 23.68 56.384 23.872 55.936L31.68 38.464C31.744 38.272 31.872 38.08 32.064 38.08C32.256 38.08 32.32 38.272 32.448 38.464L40.256 55.936C40.448 56.384 40.768 56.768 41.28 56.768C41.792 56.768 42.112 56.384 42.304 55.936L59.264 21.824C60.48 25.024 61.12 28.416 61.12 32C60.992 47.936 47.936 61.056 32 61.056ZM32 25.408C31.808 25.408 31.744 25.216 31.616 25.024L22.528 4.544C25.472 3.456 28.672 2.88 32 2.88C35.328 2.88 38.528 3.456 41.472 4.544L32.384 25.024C32.256 25.28 32.192 25.408 32 25.408ZM22.72 46.464C22.528 46.464 22.464 46.272 22.336 46.08L7.616 16.384C10.24 12.352 13.76 8.96 18.048 6.592L28.672 30.208C28.8 30.592 29.12 30.72 29.44 30.72H34.56C34.944 30.72 35.2 30.656 35.392 30.208L46.016 6.592C50.24 8.96 53.824 12.352 56.448 16.384L41.6 46.08C41.536 46.272 41.408 46.464 41.216 46.464C41.024 46.464 40.96 46.272 40.832 46.08L35.264 33.408C35.072 32.96 34.816 32.896 34.432 32.896H29.312C28.928 32.896 28.672 32.96 28.48 33.408L23.104 46.08C23.04 46.272 22.912 46.464 22.72 46.464ZM32 64C49.728 64 64 49.728 64 32C64 14.272 49.728 0 32 0C14.272 0 0 14.272 0 32C0 49.728 14.272 64 32 64Z" />
                        </svg>
                        <button onClick={() => setIsMenuOpen(false)} className="p-2 opacity-50 hover:opacity-100 transition-normal active:scale-95 rounded-full cursor-pointer">
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 6 6 18" />
                                <path d="m6 6 12 12" />
                            </svg>
                        </button>
                    </div>
                    <div className="flex flex-col gap-6">
                        <div className="flex flex-col gap-1">
                            <label className="text-xl vw-font">{t.footer.useful}</label>
                            {!isLoading && user ? (
                                <>
                                    <Link href="/home" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.home}</Link>
                                    <Link href="/home/profile" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.profile}</Link>
                                    <a onClick={() => {
                                            logout()
                                            handleNavigate()
                                        }} className="hover:text-[var(--black-text-hover)] transition-fast cursor-pointer">{t.nav.logout}
                                    </a>
                                </>
                            ) : (
                                <>
                                    <Link href="/login" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.login}</Link>
                                    <Link href="/register" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.register}</Link>
                                    <Link href="/forgot-password" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.forgotPassword}</Link>
                                </>
                            )}
                        </div>
                        {!isLoading && user ? (
                            <>
                                {(user.role === "STAFF" || user.role === "ADMIN") && (
                                    <div className="flex flex-col gap-1">
                                        <label className="text-xl vw-font">Administrativo</label>
                                        <Link href="/staff" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.dashboard}</Link>
                                        <Link href="/staff/offers" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.offers}</Link>
                                        <Link href="/staff/finance" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.st_finance}</Link>
                                        <Link href="/staff/dealers" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.st_dealers}</Link>
                                        <Link href="/staff/leads" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.leads}</Link>
                                        <Link href="/staff/cars" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.cars}</Link>
                                        <Link href="/staff/users" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.users}</Link>
                                    </div>
                                )}
                            </>
                        ) : null }
                        <div className="flex flex-col gap-1">
                            <label className="text-xl vw-font">{t.footer.buy}</label>
                            <Link href="/build-your-model" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.buildYourModel}</Link>
                            <Link href="/dealers" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.dealers}</Link>
                            <Link href="/sales-and-finance/consortium" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.consortium}</Link>
                            <Link href="/sales-and-finance/finance" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.finance}</Link>
                            <Link href="/sales-and-finance/pre-owned" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.preOwned}</Link>
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-xl vw-font">{t.footer.legal}</label>
                            <Link href="/legal-information" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.legalInformation}</Link>
                            <Link href="/terms-of-use" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.termsOfUse}</Link>
                            <Link href="/privacy-policies" onClick={handleNavigate} className="hover:text-[var(--black-text-hover)] transition-fast">{t.nav.privacyPolicies}</Link>
                        </div>
                    </div>
                </div>
            </div>
            <div ref={profileModalRef} className={`absolute right-6 md:right-12 lg:right-20 top-20 md:top-24 z-50 max-w-250 w-fit p-4 lg:p-5 rounded-xl bg-[var(--white-background)] shadow-[0_0_15px_rgba(0,0,0,0.25)] transition-normal ${isProfileModalOpen ? "opacity-100 pointer-events-auto scale-100" : "opacity-0 pointer-events-none scale-95"}`}>
                {!isLoading && user ? (
                    <div className="flex flex-row gap-4 items-center">
                        <div className="relative size-12 rounded-full overflow-hidden cursor-pointer">
                            <Image src="/assets/avatar-default.jpg" alt="User Avatar" className="rounded-full object-cover" fill draggable="false" />
                        </div>
                        <div className="flex flex-col justify-center">
                            <span className="whitespace-nowrap text-lg font-semibold vw-font leading-tight">{user.name}</span>
                            <span className="whitespace-nowrap truncate vw-font leading-tight">{user.email}</span>
                        </div>
                        <div className="flex flex-row gap-2 items-center">
                            <Link href="/home/profile" onClick={() => setIsProfileModalOpen(false)} className="px-5 py-1.5 rounded-2xl text-[var(--white-text)] bg-[var(--dark-blue)] hover:bg-[var(--medium-blue)] transition-normal">
                                {t.header.profileModal.seeProfile}
                            </Link>
                            {(user.role === "STAFF" || user.role === "ADMIN") ? (
                                <Link href="/staff" onClick={() => setIsProfileModalOpen(false)} className="px-5 py-1.5 rounded-2xl text-[var(--white-text)] bg-[var(--dark-blue)] hover:bg-[var(--medium-blue)] transition-normal">
                                    {t.header.profileModal.manage}
                                </Link>
                            ) : null }
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-2">
                        <div>
                            <h1 className="text-xl font-semibold vw-font">{t.header.profileModal.logWithYourAccount}</h1>
                        </div>
                        <div className="flex flex-row gap-2">
                            <Link
                                href="/login"
                                onClick={() => setIsProfileModalOpen(false)}
                                className="px-8 py-1.5 rounded-2xl text-[var(--white-text)] bg-[var(--dark-blue)] hover:bg-[var(--medium-blue)] transition-normal"
                            >
                                {t.nav.login}
                            </Link>

                            <Link
                                href="/register"
                                onClick={() => setIsProfileModalOpen(false)}
                                className="px-8 py-1.5 rounded-2xl text-[var(--white-text)] bg-[var(--dark-blue)] hover:bg-[var(--medium-blue)] transition-normal"
                            >
                                {t.nav.register}
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </header>
    )
}
