import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-sm font-semibold text-indigo-600">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">This path ends here</h1>
      <p className="mt-3 text-slate-600">Like a none end event: nothing more happens on this page.</p>
      <Link to="/" className="mt-8 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
        Back to home
      </Link>
    </div>
  );
}
