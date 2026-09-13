import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useLocation } from './router';
import { useDocumentMeta } from './useDocumentMeta';

const NAV_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/docs', label: 'Documentation' },
  { to: '/contact', label: 'Contact' },
  { to: '/terms', label: 'Terms' },
];

interface SiteLayoutProps {
  title: string;
  description: string;
  /** Large page heading. Falls back to `title` when omitted. */
  heading?: string;
  /** Short line under the heading. */
  intro?: string;
  /** Keeps the page out of search results. Used by the 404 page. */
  noindex?: boolean;
  children: React.ReactNode;
}

/**
 * Shared chrome for the public pages. Mirrors the header/footer of LandingView
 * (src/components/LandingView.tsx) so these pages read as part of the same product.
 */
export function SiteLayout({ title, description, heading, intro, noindex, children }: SiteLayoutProps) {
  useDocumentMeta(title, description, { noindex });
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-[#08090c] text-white flex flex-col selection:bg-sky-500 selection:text-black">
      <header className="h-20 px-6 sm:px-8 flex items-center justify-between border-b border-[#141822] sticky top-0 bg-[#08090c]/95 backdrop-blur z-20">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img src="/icon-192.png" alt="AudioFlow Logo" className="w-7 h-7" />
            <span className="font-display font-bold text-sm tracking-widest uppercase group-hover:text-sky-300 transition">
              AUDIOFLOW
            </span>
          </Link>

        <nav className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={`text-xs font-medium transition ${pathname === link.to
                  ? 'text-sky-300'
                  : 'text-neutral-400 hover:text-white'
                }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <Link
          to="/editor"
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#131620] border border-[#212736] text-xs font-medium text-neutral-300 hover:text-white hover:border-neutral-500 transition"
        >
          <span className="hidden sm:inline">Launch Motion Studio</span>
          <span className="sm:hidden">Studio</span>
          <ArrowRight size={13} />
        </Link>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-14 sm:py-20">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight font-display text-white">
          {heading ?? title}
        </h1>
        {intro && (
          <p className="mt-4 text-base sm:text-lg text-neutral-400 font-light leading-relaxed max-w-2xl">
            {intro}
          </p>
        )}
        <div className="mt-12">{children}</div>
      </main>

      <footer className="px-6 sm:px-8 py-6 border-t border-[#141822] text-xs text-neutral-500">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>AUDIOFLOW • Open-Source Motion Design Engine</div>
          <nav className="flex items-center gap-4 flex-wrap justify-center">
            {NAV_LINKS.map((link) => (
              <Link key={link.to} to={link.to} className="hover:text-neutral-300 transition">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Section wrapper with an anchor target, used by the docs page nav. */
export function Section({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mb-14 scroll-mt-24">
      <h2 className="text-xl sm:text-2xl font-semibold font-display text-white mb-4 pb-3 border-b border-[#141822]">
        {title}
      </h2>
      <div className="space-y-4 text-sm text-neutral-400 leading-relaxed">{children}</div>
    </section>
  );
}

/** Dark panel used for cards and callouts. */
export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-[#1f2535] bg-[#0e1117] p-5 ${className}`}>
      {children}
    </div>
  );
}

/** Syntax-neutral code block. */
export function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="rounded-xl border border-[#1f2535] bg-[#0b0d13] p-4 overflow-x-auto text-[12px] leading-relaxed font-mono text-neutral-300">
      <code>{children}</code>
    </pre>
  );
}

/** Reference table for uniforms and context fields. */
export function RefTable({
  columns,
  rows,
}: {
  columns: string[];
  rows: (string | React.ReactNode)[][];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-[#1f2535]">
      <table className="w-full text-left text-[12px]">
        <thead className="bg-[#0e1117] text-neutral-300">
          <tr>
            {columns.map((col) => (
              <th key={col} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#161b27]">
          {rows.map((row, i) => (
            <tr key={i} className="bg-[#0b0d13]">
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={`px-4 py-2.5 align-top ${j === 0 ? 'font-mono text-sky-300 whitespace-nowrap' : 'text-neutral-400'
                    }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
