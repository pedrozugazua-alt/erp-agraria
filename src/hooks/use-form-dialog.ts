"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

export function useFormDialog(
  result: { error?: string } | null,
  pending: boolean,
  successMessage: string
) {
  const [open, setOpen] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const wasPending = useRef(false)

  useEffect(() => {
    if (pending) { wasPending.current = true; return }
    if (!wasPending.current) return
    wasPending.current = false
    if (!result?.error) {
      setOpen(false)
      setFormKey((k) => k + 1)
      toast.success(successMessage)
    }
  }, [pending, result, successMessage])

  return { open, setOpen, formKey }
}
