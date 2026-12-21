import { Link } from "react-router-dom";

export default function Home() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-20 text-center">
      <h1 className="font-heading text-4xl font-bold mb-4">
        Where should you buy refurbished?
      </h1>
      <p className="text-muted text-lg mb-8">
        Search coming in the next build step.
      </p>
      <Link
        to="/verdict/iphone-13"
        className="inline-block bg-accent/10 text-accent border border-accent/20 rounded-lg px-5 py-2.5 text-sm font-medium hover:bg-accent/20 transition-colors"
      >
        See an example verdict →
      </Link>
    </div>
  );
}