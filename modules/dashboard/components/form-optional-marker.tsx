export function FormOptionalMarker({ label }: { label: string }) {
  return <span className="font-normal text-muted-foreground">({label})</span>;
}

export function FormRequiredMarker({ label }: { label: string }) {
  return (
    <>
      <span
        className="ml-0.5 text-destructive"
        aria-hidden="true"
      >
        *
      </span>
      <span className="sr-only"> ({label})</span>
    </>
  );
}
