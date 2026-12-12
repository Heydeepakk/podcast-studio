/**
 * Blog section. The AdSense script loads site-wide (in <head>, for verification);
 * the ad units themselves are placed only in blog pages.
 */
export default function BlogLayout({ children }: LayoutProps<"/blog">) {
  return children;
}
