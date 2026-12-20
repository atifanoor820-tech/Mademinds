/**
 * Link from a marketing page to the dashboard or sign-in pages. Loads the page in full on purpose: those pages have
 * their own large stylesheets, which must not be fetched ahead of time or stay behind when the visitor comes back.
 */
export default function AppLink({ href, children, ...rest }) {
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}
