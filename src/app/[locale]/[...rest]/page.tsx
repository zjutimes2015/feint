import { notFound } from 'next/navigation';

/**
 * Catching unknown routes
 *
 * all requests that are matched within the [locale] segment will render
 * the not-found page when an unknown route is encountered (e.g. /en/unknown).
 *
 * https://next-intl.dev/docs/environments/error-files#catching-unknown-routes
 */

/**
 * `dynamicParams = false` with no static params turns every unknown segment into a
 * router-level 404. Calling `notFound()` from a dynamically rendered catch-all
 * streams the shell first, which is why unknown URLs used to answer `200 OK`.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return [];
}

export default function CatchAllPage() {
  notFound();
}
