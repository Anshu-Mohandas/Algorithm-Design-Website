import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Navbar } from '@/components/Navbar';
import Home from '@/pages/Home';
import NotFound from '@/pages/NotFound';

const IntervalTree = lazy(() => import('@/pages/IntervalTree'));
const AVLTree = lazy(() => import('@/pages/AVLTree'));
const RedBlackTree = lazy(() => import('@/pages/RedBlackTree'));
const Comparison = lazy(() => import('@/pages/Comparison'));
const Challenges = lazy(() => import('@/pages/Challenges'));
const Learning = lazy(() => import('@/pages/Learning'));
const LearnIndex = lazy(() => import('@/pages/Learning').then((m) => ({ default: m.LearnIndex })));

class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-xl px-5 py-24 text-center">
        <h1 className="text-3xl font-bold">This page stopped working</h1>
        <p className="mt-3 text-lg text-haze">Reload to start it again. Your tree will go back to its first example.</p>
        <button type="button" className="btn btn-primary mt-6" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </main>
    );
  }
}

/** The app without a router, so any kind of router can wrap it. */
export function App() {
  const { pathname } = useLocation();
  // Braces matter: newer browsers return a promise from scrollTo, and React
  // would treat a returned value as a cleanup function.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return (
    <>
      <Navbar />
      <PageBoundary key={pathname}>
        <Suspense fallback={<p className="py-24 text-center text-haze">Loading</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/interval" element={<IntervalTree />} />
            <Route path="/avl" element={<AVLTree />} />
            <Route path="/red-black" element={<RedBlackTree />} />
            <Route path="/learn" element={<LearnIndex />} />
            <Route path="/learn/:tree" element={<Learning />} />
            <Route path="/compare" element={<Comparison />} />
            <Route path="/challenges" element={<Challenges />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </PageBoundary>
    </>
  );
}
