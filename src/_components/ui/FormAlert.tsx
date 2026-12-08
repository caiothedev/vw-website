type FormAlertProps = {
    type: "error" | "success"
    message: string | null | undefined
}

/** Mensagem geral de um formulário (erro ou sucesso), anunciada a leitores de tela. */
export function FormAlert({ type, message }: FormAlertProps) {
    if (!message) return null

    const styles = type === "error"
        ? "bg-red-50 border-red-300 text-red-700"
        : "bg-green-50 border-green-300 text-green-700"

    return (
        <p
            role={type === "error" ? "alert" : "status"}
            className={`mb-4 px-3 py-2 rounded-lg border-2 text-sm ${styles}`}
        >
            {message}
        </p>
    )
}

/** Erro de um campo específico, ligado ao input por `aria-describedby`. */
export function FieldError({ id, message }: { id: string; message: string | undefined }) {
    if (!message) return null
    return (
        <span id={id} className="text-xs text-red-600 -mt-2">
            {message}
        </span>
    )
}