type LoadingSkeletonProps = {
  variant?: "cards" | "details" | "dashboard" | "list" | "form" | "account";
  label?: string;
};

function Skeleton({ className = "" }: { className?: string }) {
  return <div className={"skeleton " + className} />;
}

function TextLines() {
  return (
    <>
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line skeleton-short" />
    </>
  );
}

export default function LoadingSkeleton({
  variant = "list",
  label = "Loading content",
}: LoadingSkeletonProps) {
  return (
    <div className={"loading-placeholder loading-" + variant} role="status" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div aria-hidden="true">
        {variant === "account" && <Skeleton className="skeleton-account" />}
        {variant === "cards" && (
          <div className="event-grid">
            {Array.from({ length: 6 }, (_, index) => (
              <div className="ui-card" key={index}>
                <Skeleton className="skeleton-poster" />
                <div className="ui-card-content">
                  <TextLines />
                  <Skeleton className="skeleton-button" />
                </div>
              </div>
            ))}
          </div>
        )}
        {variant === "details" && (
          <div className="event-detail-layout">
            <div><Skeleton className="skeleton-cover" /><TextLines /><TextLines /></div>
            <div className="skeleton-panel"><TextLines /><Skeleton className="skeleton-field" /><Skeleton className="skeleton-button" /></div>
          </div>
        )}
        {variant === "dashboard" && (
          <>
            <div className="skeleton-stats">
              {[0, 1, 2].map((index) => <div className="skeleton-panel" key={index}><TextLines /></div>)}
            </div>
            <div className="skeleton-panel"><TextLines /><TextLines /></div>
          </>
        )}
        {variant === "list" && (
          <div className="skeleton-list">
            {[0, 1, 2].map((index) => <div className="skeleton-panel" key={index}><TextLines /><Skeleton className="skeleton-button" /></div>)}
          </div>
        )}
        {variant === "form" && (
          <div className="skeleton-panel skeleton-form">
            <TextLines />
            <Skeleton className="skeleton-field" />
            <Skeleton className="skeleton-field" />
            <Skeleton className="skeleton-field" />
            <Skeleton className="skeleton-button" />
          </div>
        )}
      </div>
    </div>
  );
}
