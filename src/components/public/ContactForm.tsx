"use client";

import { useState, type FormEvent } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { Icon } from "@/components/ui/icons";

/**
 * Front-end contact form. NOTE: submission currently prepares the message
 * client-side only — wire this to a backend endpoint/CRM (or the admissions
 * server action pattern in app/[lang]/apply/actions.ts) before production.
 * Direct phone/email/WhatsApp channels are always available on the page.
 */
export function ContactForm({ dict }: { dict: Dictionary }) {
  const { form } = dict.contact;
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    "mt-1.5 block min-h-12 w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder:text-stone-400 transition-colors focus:border-teal-600 focus:ring-2 focus:ring-teal-600/25 focus:outline-none dark:border-stone-700 dark:bg-stone-900 dark:text-white";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const phone = String(data.get("phone") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();

    if (!name || !phone || !message) {
      setError(dict.common.required);
      return;
    }
    setError(null);
    setSent(true);
  }

  if (sent) {
    return (
      <div className="rounded-3xl border border-teal-200 bg-teal-50 p-8 text-center dark:border-teal-900 dark:bg-teal-950/40" role="status">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-700 text-white">
          <Icon name="check" className="h-8 w-8" />
        </span>
        <h3 className="mt-4 text-2xl font-extrabold text-stone-900 dark:text-white">{form.successTitle}</h3>
        <p className="mx-auto mt-2 max-w-md leading-relaxed text-stone-700 dark:text-stone-200">{form.successBody}</p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-6 inline-flex min-h-11 items-center rounded-full border-2 border-teal-700 px-5 py-2 font-bold text-teal-800 transition-colors hover:bg-teal-700 hover:text-white dark:border-teal-300 dark:text-teal-200 dark:hover:bg-teal-300 dark:hover:text-stone-950"
        >
          {form.sendAnother}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="font-bold text-stone-800 dark:text-stone-100">
            {form.nameLabel}
          </label>
          <input id="contact-name" name="name" type="text" required placeholder={form.namePlaceholder} autoComplete="name" className={inputClass} />
        </div>
        <div>
          <label htmlFor="contact-phone" className="font-bold text-stone-800 dark:text-stone-100">
            {form.phoneLabel}
          </label>
          <input id="contact-phone" name="phone" type="tel" required placeholder={form.phonePlaceholder} autoComplete="tel" dir="ltr" className={inputClass} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-email" className="font-bold text-stone-800 dark:text-stone-100">
            {form.emailLabel}
          </label>
          <input id="contact-email" name="email" type="email" placeholder={form.emailPlaceholder} autoComplete="email" dir="ltr" className={inputClass} />
        </div>
        <div>
          <label htmlFor="contact-subject" className="font-bold text-stone-800 dark:text-stone-100">
            {form.subjectLabel}
          </label>
          <input id="contact-subject" name="subject" type="text" placeholder={form.subjectPlaceholder} className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor="contact-message" className="font-bold text-stone-800 dark:text-stone-100">
          {form.messageLabel}
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={5}
          placeholder={form.messagePlaceholder}
          className={inputClass}
        />
      </div>
      {error ? (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 font-semibold text-red-800 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-teal-700 px-8 py-3 text-lg font-bold text-white shadow-lg shadow-teal-900/20 transition-all duration-300 hover:-translate-y-0.5 hover:bg-teal-600 focus-visible:outline-teal-600 sm:w-auto"
      >
        {form.submit}
        <Icon name="arrow" className="h-5 w-5" />
      </button>
    </form>
  );
}
