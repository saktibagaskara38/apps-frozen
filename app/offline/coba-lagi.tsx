"use client";

export function CobaLagi() {
  return (
    <button type="button" onClick={() => window.location.reload()}
      className="min-h-11 rounded-md bg-accent px-5 py-3 font-medium text-accent-ink">
      Coba lagi
    </button>
  );
}
