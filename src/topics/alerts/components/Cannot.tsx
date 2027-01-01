/** Why this browser can't have notifications, and what to do about it. */
export function Cannot({ why }: { why: 'install' | 'blocked' | 'no' }) {
  return (
    <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-line bg-surface-2/60 px-4 py-3.5 text-left text-sm">
      {why === 'install' ? <><p className="font-medium">On an iPhone or iPad, put Asyou on your home screen first</p><p className="mt-1 text-muted">Apple only lets apps there send notifications. In Safari, tap Share, then Add to Home Screen. Open Asyou from there and ask again.</p></> : why === 'blocked' ? <><p className="font-medium">Notifications are blocked for Asyou</p><p className="mt-1 text-muted">Allow them for this site in your browser's settings, then reload the page.</p></> : <p className="text-muted">This browser can't get notifications. Try Asyou on your phone, or in another browser.</p>}
    </div>
  );
}
