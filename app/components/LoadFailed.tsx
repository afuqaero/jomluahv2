"use client";

/** Shown in place of a page's content when it could not be fetched, so it never looks empty. */
export default function LoadFailed({ what }: { what: string }) {
  return (
    <div className="tb-status" role="alert">
      <p><b>Could not load your {what}.</b><br />Nothing is lost. Check your connection and try again.</p>
      <button type="button" className="tb-button" onClick={() => window.location.reload()}>Try again</button>
    </div>
  );
}
