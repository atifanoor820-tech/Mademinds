import "../app/brand-loader.css";

/** Full-screen centred MadeMinds logo loader for the public (landing-style) pages. */
export default function BrandLoader() {
  return (
    <div className="mmLoader" role="status" aria-busy="true" aria-label="Loading">
      <div className="mmLoader__mark">
        <span className="mmLoader__ring" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/mark.webp" alt="MadeMinds logo" width={74} height={50} className="mmLoader__img" />
      </div>
    </div>
  );
}
