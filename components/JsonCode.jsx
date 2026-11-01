"use client";
export default function JsonCode({ text, className }) {
  const tokens = String(text).split(
    /("(?:\\.|[^"\\])*"\s*:|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
  );
  return (
    <pre className={className}>
      {tokens.map((token, i) => {
        const color = /^"/.test(token)
          ? /:$/.test(token)
            ? "#a8bfff"
            : "#78dec4"
          : /^(true|false|null)$/.test(token)
            ? "#d6a5fa"
            : /^-?\d/.test(token)
              ? "#f4cb8d"
              : undefined;
        return (
          <span key={i} style={color ? { color } : undefined}>
            {token}
          </span>
        );
      })}
    </pre>
  );
}
