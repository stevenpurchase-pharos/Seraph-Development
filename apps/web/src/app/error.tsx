"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const isPrisma = /PrismaClientValidationError|Unknown (field|argument)/i.test(
    error.message
  );

  return (
    <div className="card" style={{ margin: "2rem auto", maxWidth: 520 }}>
      <h1>{isPrisma ? "Database client needs a refresh" : "Something went wrong"}</h1>
      <p className="muted">
        {isPrisma
          ? "The app schema was updated. Restart the HR web server (npm run dev:web) and hard-refresh this page."
          : error.message}
      </p>
      <button className="btn" type="button" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
