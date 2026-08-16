import { useEffect, useMemo, useState } from "react";
import { useApp } from "../../store/AppContext";
import {
  HELP_ARTICLES,
  HELP_CATEGORIES,
  getHelpArticle,
  type HelpArticle,
  type HelpBlock,
} from "../../help/helpContent";
import { decodeErrorCode, type CodeExplanation } from "../../core/troubleshoot";
import { ChangelogView } from "../../help/ChangelogView";

type Selection = string | "changelog";

function HelpBlockView({ block }: { block: HelpBlock }) {
  switch (block.kind) {
    case "h":
      return <h4 className="help-h">{block.text}</h4>;
    case "p":
      return <p>{block.text}</p>;
    case "ul":
      return (
        <ul>
          {block.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      );
    case "ol":
      return (
        <ol>
          {block.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ol>
      );
    case "code":
      return <pre className="help-code">{block.text}</pre>;
    case "callout":
      return <div className={`help-callout ${block.tone}`}>{block.text}</div>;
    default:
      return null;
  }
}

function ArticleView({ article }: { article: HelpArticle }) {
  return (
    <article className="help-article">
      <h3>{article.title}</h3>
      <p className="muted">{article.summary}</p>
      {article.body.map((block, i) => (
        <HelpBlockView key={i} block={block} />
      ))}
      {article.id === "troubleshooting" && <ErrorCodeLookup />}
    </article>
  );
}

function ErrorCodeLookup() {
  const [code, setCode] = useState("");
  const [result, setResult] = useState<CodeExplanation | null>(null);

  return (
    <div className="help-lookup">
      <h4 className="help-h">Error code lookup</h4>
      <p className="muted">Paste a code such as 1603, 1618, 3010 or 0x80070005.</p>
      <div className="input-row">
        <input
          type="text"
          value={code}
          placeholder="Error code"
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") setResult(decodeErrorCode(code));
          }}
        />
        <button type="button" className="btn btn-primary" onClick={() => setResult(decodeErrorCode(code))}>
          Look up
        </button>
      </div>
      {result && (
        <div className="help-callout info" style={{ marginTop: "0.75rem" }}>
          <strong>
            {result.code} — {result.title}
          </strong>{" "}
          <span className="muted">({result.category})</span>
          <p style={{ margin: "0.4rem 0 0" }}>{result.meaning}</p>
          <p style={{ margin: "0.4rem 0 0" }}>
            <strong>Fix:</strong> {result.recommendation}
          </p>
        </div>
      )}
    </div>
  );
}

export function HelpPage() {
  const { helpArticleId } = useApp();
  const [selected, setSelected] = useState<Selection>(helpArticleId ?? "getting-started");

  // Deep-link from contextual "Learn more" links and the footer changelog button.
  useEffect(() => {
    if (helpArticleId === "changelog" || (helpArticleId && getHelpArticle(helpArticleId))) {
      setSelected(helpArticleId);
    }
  }, [helpArticleId]);

  const grouped = useMemo(() => {
    return HELP_CATEGORIES.map((cat) => ({
      category: cat,
      articles: HELP_ARTICLES.filter((a) => a.category === cat),
    })).filter((g) => g.articles.length > 0);
  }, []);

  const article = selected !== "changelog" ? getHelpArticle(selected) : undefined;

  return (
    <div className="help-layout">
      <nav className="help-nav" aria-label="Help topics">
        {grouped.map((group) => (
          <div key={group.category} className="help-nav-group">
            <div className="help-nav-cat">{group.category}</div>
            {group.articles.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`help-nav-item ${selected === a.id ? "active" : ""}`}
                onClick={() => setSelected(a.id)}
              >
                {a.title}
              </button>
            ))}
          </div>
        ))}
        <div className="help-nav-group">
          <div className="help-nav-cat">Product</div>
          <button
            type="button"
            className={`help-nav-item ${selected === "changelog" ? "active" : ""}`}
            onClick={() => setSelected("changelog")}
          >
            Changelog
          </button>
        </div>
      </nav>

      <div className="help-content-panel panel">
        {selected === "changelog" ? (
          <ChangelogView />
        ) : article ? (
          <ArticleView article={article} />
        ) : (
          <p className="muted">Select a topic.</p>
        )}
      </div>
    </div>
  );
}
