import React, { useRef, useState } from 'react';
import { Send, CheckCircle2, AlertCircle, Loader2, Github } from 'lucide-react';
import { SiteLayout, Section, Panel } from './SiteLayout';
import { Link } from './router';
import {
  CONTACT_FIELDS,
  CONTACT_TOPICS,
  GOOGLE_FORM_URL,
  isContactFormConfigured,
} from '../config/siteConfig';

type Status = 'idle' | 'sending' | 'sent' | 'error';

const inputClass =
  'w-full px-3.5 py-2.5 rounded-lg bg-[#0b0d13] border border-[#1f2535] text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40 transition';

export function ContactPage() {
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');
  const configured = isContactFormConfigured();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = formRef.current;
    if (!form) return;

    const name = (form.elements.namedItem('user_name') as HTMLInputElement).value.trim();
    const email = (form.elements.namedItem('user_email') as HTMLInputElement).value.trim();
    const topic = (form.elements.namedItem('topic') as HTMLSelectElement).value;
    const body = (form.elements.namedItem('message') as HTMLTextAreaElement).value.trim();

    // Validate before any network call so mistakes are caught instantly.
    if (name.length < 2) return fail('Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Please enter a valid email address.');
    if (!topic) return fail('Please choose what your message is about.');
    if (body.length < 10) return fail('Please add a little more detail (at least 10 characters).');
    
    if (!configured) {
      return fail('The contact form is not configured yet. See the note below.');
    }

    try {
      setStatus('sending');
      setMessage('');

      const formData = new FormData();
      formData.append(CONTACT_FIELDS.name, name);
      formData.append(CONTACT_FIELDS.email, email);
      formData.append(CONTACT_FIELDS.topic, topic);
      formData.append(CONTACT_FIELDS.message, body);

      // Google Forms does not send CORS headers, so the response is opaque and its status
      // cannot be read. A resolved promise means the request left the browser — not that
      // Google accepted it. A wrong entry ID would still resolve here while recording nothing,
      // which is why isContactFormConfigured() checks the IDs up front.
      await fetch(GOOGLE_FORM_URL, {
        method: 'POST',
        mode: 'no-cors',
        body: formData,
      });

      setStatus('sent');
      setMessage("Thanks — your message is on its way. We'll get back to you by email.");
      form.reset();
    } catch {
      setStatus('error');
      setMessage('Could not send your message. Please check your connection and try again.');
    }
  };

  function fail(text: string) {
    setStatus('error');
    setMessage(text);
  }

  return (
    <SiteLayout
      title="Contact"
      description="Get in touch with the AudioFlow team — report a bug, request a feature, ask for help with shaders, or ask about licensing."
      heading="Get in touch"
      intro="Found a bug, want a feature, or stuck on a shader? Send a message and we'll get back to you."
    >
      {!configured && (
        <Panel className="mb-8 border-amber-500/30 bg-amber-950/20">
          <div className="flex gap-3">
            <AlertCircle size={16} className="text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[13px] text-amber-100/90 leading-relaxed">
              <strong className="text-amber-200">Form not configured yet.</strong> Add your Google
              Form's public <code className="font-mono text-amber-200">/formResponse</code> URL as{' '}
              <code className="font-mono text-amber-200">VITE_CONTACT_FORM</code> in a{' '}
              <code className="font-mono text-amber-200">.env</code> file, and fill in the four
              entry IDs in{' '}
              <code className="font-mono text-amber-200">src/config/siteConfig.ts</code>. Until
              then the form validates input but will not send.
            </div>
          </div>
        </Panel>
      )}

      <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="user_name" className="block text-xs font-medium text-neutral-300 mb-1.5">
              Name
            </label>
            <input id="user_name" name="user_name" type="text" placeholder="Your name" className={inputClass} />
          </div>

          <div>
            <label htmlFor="user_email" className="block text-xs font-medium text-neutral-300 mb-1.5">
              Email
            </label>
            <input id="user_email" name="user_email" type="email" placeholder="you@example.com" className={inputClass} />
          </div>
        </div>

        <div>
          <label htmlFor="topic" className="block text-xs font-medium text-neutral-300 mb-1.5">
            What's this about?
          </label>
          <select id="topic" name="topic" defaultValue="" className={inputClass}>
            <option value="" disabled>
              Select a topic
            </option>
            {CONTACT_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="message" className="block text-xs font-medium text-neutral-300 mb-1.5">
            Message
          </label>
          <textarea
            id="message"
            name="message"
            rows={6}
            placeholder="Tell us what's on your mind. For bugs, include your browser and what you were exporting."
            className={`${inputClass} resize-y`}
          />
        </div>

        {status === 'error' && message && (
          <div
            role="alert"
            className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-red-950/60 border border-red-500/40 text-[13px] text-red-200"
          >
            <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-400" />
            <span>{message}</span>
          </div>
        )}

        {status === 'sent' && (
          <div
            role="status"
            className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-[13px] text-emerald-200"
          >
            <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-400" />
            <span>{message}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={status === 'sending'}
          className={`w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition ${
            status === 'sending'
              ? 'bg-sky-500/50 text-black/60 cursor-not-allowed'
              : 'bg-sky-500 text-black hover:bg-sky-400 cursor-pointer'
          }`}
        >
          {status === 'sending' ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Send size={15} />
              Send message
            </>
          )}
        </button>
      </form>

      <div className="mt-16">
        <Section title="Before you write">
          <p>
            If you're stuck on a shader uniform or the custom scene API, the{' '}
            <Link to="/docs" className="text-sky-400 hover:text-sky-300 underline">
              documentation
            </Link>{' '}
            covers the full reference — including the sandbox rules that trip most people up.
          </p>
          <p>
            For bug reports, the most useful details are your browser and version, the resolution
            and frame rate you were exporting at, and anything logged in the browser console.
          </p>
          <div className="flex items-center gap-2 pt-2 text-neutral-500">
            <Github size={14} />
            <span className="text-[13px]">
              Issues and pull requests are welcome on the project repository.
            </span>
          </div>
        </Section>
      </div>
    </SiteLayout>
  );
}
