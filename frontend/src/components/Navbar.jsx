import { Link, NavLink } from "react-router-dom";

const LINKS = [
  { to: "/", label: "Home" },
  { to: "/compare", label: "Compare" },
  { to: "/analyze", label: "Analyze" },
  { to: "/how-it-works", label: "How it works" },
];

export default function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-base/95 backdrop-blur-sm">
      <nav
        className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between"
        aria-label="Main navigation"
      >
        <Link
          to="/"
          className="font-heading text-xl font-bold text-body tracking-tight rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          RefurbIQ
        </Link>
        <ul className="flex items-center gap-1">
          {LINKS.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    isActive
                      ? "text-accent bg-accent/10"
                      : "text-muted hover:text-body"
                  }`
                }
              >
                {link.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}