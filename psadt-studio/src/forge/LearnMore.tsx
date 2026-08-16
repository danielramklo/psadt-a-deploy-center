import { useApp } from "../store/AppContext";

/** Inline contextual help link that opens a specific Help article in-app. */
export function LearnMore({ article, text = "Learn more" }: { article: string; text?: string }) {
  const { openHelp } = useApp();
  return (
    <button type="button" className="learn-more-link" onClick={() => openHelp(article)}>
      {text}
    </button>
  );
}
