/**
 * Where a client's brief goes. Everything in the brief form calls this one function.
 *
 * For now it waits 1.5s and resolves, so the whole flow can be tried end to end.
 * Throw (or reject) to make the form show its retry message; the client's input is kept.
 *
 * Never put the brief in the URL: send it in a POST body as below.
 *
 * ── Connect it to Formspree ────────────────────────────────────────────────────────────
 *   const res = await fetch("https://formspree.io/f/<your-form-id>", {
 *     method: "POST",
 *     headers: { "Content-Type": "application/json", Accept: "application/json" },
 *     body: JSON.stringify(data),
 *   })
 *   if (!res.ok) throw new Error("Formspree rejected the brief")
 *
 * ── Connect it to Resend (keep the API key on the server) ───────────────────────────────
 *   1. Add app/api/brief/route.ts:
 *        import { Resend } from "resend"
 *        const resend = new Resend(process.env.RESEND_API_KEY)
 *        export async function POST(req: Request) {
 *          const data = await req.json()
 *          await resend.emails.send({
 *            from: "Briefs <briefs@yourdomain.com>",
 *            to: "you@yourdomain.com",
 *            replyTo: data.email,
 *            subject: `New brief: ${data.business}`,
 *            text: JSON.stringify(data, null, 2),
 *          })
 *          return Response.json({ ok: true })
 *        }
 *   2. Here:
 *        const res = await fetch("/api/brief", { method: "POST", body: JSON.stringify(data) })
 *        if (!res.ok) throw new Error("Could not send the brief")
 *
 * ── Connect it to Supabase ─────────────────────────────────────────────────────────────
 *   Create a `briefs` table with an insert-only RLS policy for the anon role, then:
 *        import { createClient } from "@supabase/supabase-js"
 *        const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
 *        const { error } = await supabase.from("briefs").insert(data)
 *        if (error) throw error
 */

export type ContactMethod = "email" | "whatsapp" | "call"

export interface BriefData {
  /** Theme id from lib/themes.ts, or "custom". */
  styleId: string
  styleName: string
  name: string
  email: string
  phone: string
  business: string
  description: string
  pages: string[]
  features: string[]
  brandAssets: string[]
  references: string[]
  /** yyyy-mm-dd, or "" when not set. */
  deadline: string
  flexible: boolean
  contact: ContactMethod
}

export async function submitBrief(data: BriefData): Promise<void> {
  void data
  await new Promise((resolve) => setTimeout(resolve, 1500))
}
