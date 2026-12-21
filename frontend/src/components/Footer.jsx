export default function Footer() {
  return (
    <footer className="border-t border-white/5 mt-16">
      <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-muted">
        <p className="font-heading font-semibold text-body">RefurbIQ</p>
        <p className="text-center">
          Aspect-based sentiment analysis of refurbished electronics.
          Verdicts use a synthetic demonstration corpus; real-review data is
          labelled separately.
        </p>
      </div>
    </footer>
  );
}