export function Alert({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="alert" role="alert">
      <strong>{title}</strong>
      {detail ? <p>{detail}</p> : null}
    </div>
  );
}
