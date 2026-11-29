import { Suspense } from "react"
import AdminLoginPage from "./admin-login"
import { passwordLoginEnabled } from "@/lib/staff-login"

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AdminLoginPage passwordLogin={passwordLoginEnabled()} />
    </Suspense>
  )
}
