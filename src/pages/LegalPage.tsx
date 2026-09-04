import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import jampotLogo from "@/assets/jampot-logo.png";

type Block = string | { list: string[] };
interface Section { h: string; body: Block[] }
interface Doc { title: string; updated: string; intro: string; sections: Section[] }

const SUPPORT_EMAIL = "hello@cafejampot.in"; // TODO: confirm the café's support email
const ENTITY = "Café Jampot"; // TODO: replace with the registered legal/business name
const ADDRESS = "Café Jampot, XLRI Campus, Circuit House Area (East), Jamshedpur, Jharkhand 831001, India";
const UPDATED = "17 June 2026";

const DOCS: Record<string, Doc> = {
  privacy: {
    title: "Privacy Policy",
    updated: UPDATED,
    intro: `This policy explains what information ${ENTITY} collects when you order through this website, how we use it, and the choices you have.`,
    sections: [
      { h: "Information we collect", body: [
        "When you place an order or create an account, we collect:",
        { list: [
          "Your name, email address, and mobile number",
          "Your delivery location on campus (hostel) when you choose delivery",
          "Your order history and loyalty points",
          "Payment confirmation details (e.g. a UPI reference) — we do not store your card or UPI credentials",
        ] },
      ] },
      { h: "How we use your information", body: [
        "We use it only to run the café and your orders:",
        { list: [
          "To prepare, confirm, and deliver your order",
          "To send you order updates and let you reorder faster",
          "To run the loyalty points and streak programme",
          "To understand demand and improve our menu and service",
        ] },
      ] },
      { h: "Payments", body: [
        "Online payments are processed by our payment partner (payment gateway). Your card, UPI, or bank credentials are entered on the gateway's secure systems and are never stored by us. We only receive a confirmation that a payment succeeded.",
      ] },
      { h: "Sharing", body: [
        "We do not sell your personal information. We share it only as needed to fulfil your order — with the kitchen and delivery staff, and with the payment gateway to process payment — and where required by law.",
      ] },
      { h: "Data retention & security", body: [
        "We keep order and account information for as long as your account is active or as needed for our records and applicable law. We take reasonable measures to protect your data, but no method of transmission over the internet is completely secure.",
      ] },
      { h: "Your choices", body: [
        `You can ask us to access, correct, or delete your personal data by writing to ${SUPPORT_EMAIL}. Deleting your account removes your saved details; some order records may be retained for accounting.`,
      ] },
      { h: "Contact", body: [
        `Questions about this policy? Email ${SUPPORT_EMAIL} or reach us at ${ADDRESS}.`,
      ] },
    ],
  },
  terms: {
    title: "Terms & Conditions",
    updated: UPDATED,
    intro: `By ordering from ${ENTITY} through this website, you agree to these terms.`,
    sections: [
      { h: "Ordering", body: [
        "Orders can be placed for pickup, dine-in (self-service), or on-campus delivery. Prices are shown in Indian Rupees and are inclusive of applicable GST. Delivery, where offered, carries a small fee shown at checkout.",
      ] },
      { h: "Order acceptance", body: [
        "An order is confirmed once payment is completed (or, for Khata members, once charged to their tab). We may decline or cancel an order if an item is unavailable, if the café is closed, or in case of a suspected error — in which case any amount paid is refunded.",
      ] },
      { h: "Scheduled orders", body: [
        "You may schedule an order for a later time. Scheduled orders are prepared close to the chosen slot; please collect or be available to receive them on time.",
      ] },
      { h: "Availability", body: [
        "The café is open on the days and hours shown on the site. Delivery and ordering may be paused on certain days at the café's discretion.",
      ] },
      { h: "Conduct & liability", body: [
        "Please provide accurate contact and delivery details. We are not liable for delays or failures caused by incorrect information or circumstances beyond our reasonable control. Food is prepared for immediate consumption; please inform us of allergies before ordering.",
      ] },
      { h: "Changes & governing law", body: [
        `We may update these terms from time to time. These terms are governed by the laws of India, with courts in Jamshedpur, Jharkhand having jurisdiction. Contact ${SUPPORT_EMAIL} for any query.`,
      ] },
    ],
  },
  refunds: {
    title: "Refund & Cancellation Policy",
    updated: UPDATED,
    intro: "Because food is made fresh to order, our cancellation window is short. Please read this before you pay.",
    sections: [
      { h: "Cancellations", body: [
        "You may cancel an order only before the kitchen has started preparing it. Once preparation has begun, the order cannot be cancelled. To cancel, contact us immediately on the number below.",
      ] },
      { h: "Refunds", body: [
        "Eligible refunds (failed, duplicate, or cancelled-in-time orders) are returned to your original payment method, typically within 5–7 business days depending on your bank or UPI provider.",
      ] },
      { h: "Quality issues", body: [
        `If something is wrong with your order, tell us within 30 minutes of receiving it with a photo if possible. We will remake the item or issue a refund at our discretion. Reach us at ${SUPPORT_EMAIL} or the number on our Contact page.`,
      ] },
    ],
  },
  contact: {
    title: "Contact Us",
    updated: UPDATED,
    intro: "We'd love to hear from you — for orders, feedback, or anything else.",
    sections: [
      { h: "Reach the café", body: [
        { list: [
          "Phone / WhatsApp: +91 8789 512909",
          `Email: ${SUPPORT_EMAIL}`,
          "Instagram: @cafejampot",
          `Address: ${ADDRESS}`,
        ] },
      ] },
      { h: "Hours", body: [
        "Open daily · 6:30 pm to 1:00 am (ordering may be paused on some days at the café's discretion).",
      ] },
    ],
  },
};

const LegalPage: React.FC<{ slug: keyof typeof DOCS }> = ({ slug }) => {
  const doc = DOCS[slug];
  if (!doc) return null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img src={jampotLogo} alt="Café Jampot" className="h-9 w-9 rounded-lg object-cover" />
            <span className="font-display text-lg font-bold">Café Jampot</span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-12 sm:py-16">
        <h1 className="font-display text-[clamp(30px,5vw,44px)] font-bold tracking-tight">{doc.title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: {doc.updated}</p>
        <p className="mt-6 text-base leading-relaxed text-muted-foreground">{doc.intro}</p>

        <div className="mt-8 space-y-8">
          {doc.sections.map((s) => (
            <section key={s.h}>
              <h2 className="font-display text-xl font-semibold">{s.h}</h2>
              <div className="mt-2 space-y-3 text-base leading-relaxed text-muted-foreground">
                {s.body.map((b, i) =>
                  typeof b === "string" ? (
                    <p key={i}>{b}</p>
                  ) : (
                    <ul key={i} className="list-disc space-y-1.5 pl-5">
                      {b.list.map((li) => <li key={li}>{li}</li>)}
                    </ul>
                  ),
                )}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-6 text-sm">
          <Link to="/privacy" className="text-muted-foreground hover:text-primary">Privacy</Link>
          <Link to="/terms" className="text-muted-foreground hover:text-primary">Terms</Link>
          <Link to="/refunds" className="text-muted-foreground hover:text-primary">Refunds & cancellation</Link>
          <Link to="/contact" className="text-muted-foreground hover:text-primary">Contact</Link>
        </div>
      </main>
    </div>
  );
};

export default LegalPage;
