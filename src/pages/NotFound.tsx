import { Link } from 'react-router-dom';
import { usePage } from '@/hooks/usePage';

export default function NotFound() {
  usePage('Page not found');
  return (
    <main className="mx-auto max-w-xl px-5 py-24 text-center">
      <h1 className="text-4xl font-extrabold">This branch is NIL</h1>
      <p className="mt-3 text-lg text-haze">There is no page at this address. It may have been typed incorrectly.</p>
      <Link to="/" className="btn btn-primary mt-7">
        Back to the root
      </Link>
    </main>
  );
}
