import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

/**
 * Catches any render error below it so a single broken screen shows a recovery
 * card instead of taking the whole app down to a blank page.
 *
 * Deliberately free of router and motion dependencies: this has to keep working
 * when something underneath it has already failed.
 */

type Props = { children: ReactNode };
type State = { error: Error | null };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Replace with a real reporting sink (Sentry, etc.) when there is a backend.
    console.error("Unhandled error in Smart Farmer AI:", error, info.componentStack);
  }

  private reset = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="grid min-h-dvh place-items-center bg-[#eef1ec] px-6 py-10">
        <div className="w-full max-w-[26rem] rounded-[28px] bg-white p-7 text-center shadow-[0_16px_40px_rgba(15,61,46,0.14)]">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fdeaea]">
            <svg
              viewBox="0 0 24 24"
              className="h-8 w-8"
              fill="none"
              stroke="#e5484d"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M12 8v5" />
              <path d="M12 17h.01" />
              <circle cx="12" cy="12" r="9" />
            </svg>
          </div>

          <h1 className="mt-5 font-display text-[22px] font-extrabold leading-tight text-[#0f3d2e]">
            Something went wrong
          </h1>
          <p className="mt-2 text-[14.5px] leading-relaxed text-[#6b7a72]">
            The app hit an unexpected problem. Your data is safe — try again, or
            return to the home screen.
          </p>

          {import.meta.env.DEV && (
            <pre className="mt-4 max-h-40 overflow-auto rounded-2xl bg-[#fbf8f1] p-3 text-left text-[12px] leading-snug text-[#e5484d]">
              {error.message}
            </pre>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={this.reset}
              className="h-14 rounded-2xl bg-[#1b7a45] font-display text-[15px] font-bold text-white transition-colors hover:bg-[#146036] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#34c77b]/45"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = "/";
              }}
              className="h-14 rounded-2xl bg-[#e4f5ea] font-display text-[15px] font-bold text-[#146036] transition-colors hover:bg-[#cfeeda] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#34c77b]/45"
            >
              Go to home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
