import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';

// The editor and the symbol guide are the heavy pages, so load them on demand.
const StudioPage = lazy(() => import('./pages/StudioPage'));
const SymbolGuidePage = lazy(() => import('./pages/SymbolGuidePage'));
const ExamplesPage = lazy(() => import('./pages/ExamplesPage'));
const CaseStudyPage = lazy(() => import('./pages/CaseStudyPage'));

function Loading() {
  return <div className="grid h-64 place-items-center text-sm text-slate-400">Loading…</div>;
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="studio" element={<StudioPage />} />
          <Route path="examples" element={<ExamplesPage />} />
          <Route path="case-study" element={<CaseStudyPage />} />
          <Route path="symbols" element={<SymbolGuidePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
