import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";

function safeChatUrl(value: string): string {
  // No protocol-relative URLs, browser-specific backslashes, opaque schemes or embedded controls.
  if (/[\u0000-\u0020\u007f\\]/u.test(value)) return "";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (!/^https?:\/\//i.test(value)) return "";
  try {
    const url = new URL(value);
    return url.username || url.password ? "" : url.href;
  } catch {
    return "";
  }
}

export function ChatMarkdown({ body }: { body: string }) {
  return (
    <div className="min-w-0 max-w-full break-words [overflow-wrap:anywhere] [&_p+*]:mt-2 [&_li>p]:m-0">
      <Markdown
        skipHtml
        remarkPlugins={[remarkBreaks]}
        disallowedElements={["img"]}
        urlTransform={safeChatUrl}
        components={{
          a: ({ href, children }) =>
            href ? <a href={href} rel="noreferrer noopener" target={href.startsWith("/") ? undefined : "_blank"} className="rounded-sm font-semibold underline underline-offset-2 focus-visible:outline focus-visible:outline-[var(--accent)]">{children}</a> : <span>{children}</span>,
          ul: ({ children }) => <ul className="list-disc space-y-1 ps-5">{children}</ul>,
          ol: ({ children, start }) => <ol className="list-decimal space-y-1 ps-5" start={start}>{children}</ol>,
          blockquote: ({ children }) => <blockquote className="rounded-md bg-[var(--soft)] px-3 py-1">{children}</blockquote>,
          pre: ({ children }) => <pre className="max-w-full overflow-x-auto whitespace-pre rounded-md bg-[var(--soft)] px-2 py-1">{children}</pre>,
          h1: ({ children }) => <p className="font-bold">{children}</p>,
          h2: ({ children }) => <p className="font-bold">{children}</p>,
          h3: ({ children }) => <p className="font-bold">{children}</p>,
          h4: ({ children }) => <p className="font-bold">{children}</p>,
          h5: ({ children }) => <p className="font-bold">{children}</p>,
          h6: ({ children }) => <p className="font-bold">{children}</p>,
        }}
      >
        {body}
      </Markdown>
    </div>
  );
}
