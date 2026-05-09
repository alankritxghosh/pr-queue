export function SkeletonRow() {
  return (
    <div className="prq-skeleton">
      <div className="prq-skel-top">
        <div className="prq-skel-bar prq-skel-bar--badge" />
        <div className="prq-skel-bar prq-skel-bar--time" />
      </div>
      <div className="prq-skel-bar prq-skel-bar--title" />
      <div className="prq-skel-meta">
        <div className="prq-skel-bar prq-skel-bar--branch" />
        <div className="prq-skel-bar prq-skel-bar--num" />
        <div className="prq-skel-circle" />
        <div className="prq-skel-bar prq-skel-bar--author" />
        <div className="prq-skel-meta__spacer" />
        <div className="prq-skel-circle prq-skel-circle--small" />
      </div>
    </div>
  );
}

export function SkeletonList({ count = 5 }: { count?: number }) {
  return (
    <div style={{ flex: 1, overflow: 'hidden' }}>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonRow key={`skel-${i}`} />
      ))}
    </div>
  );
}
