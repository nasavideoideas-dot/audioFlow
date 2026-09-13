import { Link } from './router';
import { SiteLayout } from './SiteLayout';

export function NotFoundPage() {
  return (
    <SiteLayout
      title="Page not found"
      description="That page does not exist on AudioFlow."
      heading="404 — nothing here"
      intro="That URL does not match any page."
      noindex
    >
      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          to="/"
          className="px-5 py-2.5 rounded-lg bg-sky-500 text-black text-sm font-semibold hover:bg-sky-400 transition text-center"
        >
          Back to home
        </Link>
        <Link
          to="/docs"
          className="px-5 py-2.5 rounded-lg bg-[#131620] border border-[#212736] text-sm font-medium text-neutral-300 hover:text-white hover:border-neutral-500 transition text-center"
        >
          Read the documentation
        </Link>
      </div>
    </SiteLayout>
  );
}
