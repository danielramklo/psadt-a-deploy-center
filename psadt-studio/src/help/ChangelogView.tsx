import { useMemo } from "react";
import { parseChangelog } from "./changelog";
import { APP_VERSION, APP_BUILD_CHANNEL, APP_BUILD_DATE } from "../version";

function sectionClass(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("add")) return "good";
  if (t.includes("fix")) return "info";
  if (t.includes("known")) return "warn";
  return "";
}

export function ChangelogView() {
  const entries = useMemo(() => parseChangelog(), []);

  return (
    <div className="changelog-view">
      <div className="changelog-head">
        <h3>Changelog</h3>
        <span className="muted">
          You are running <strong>{APP_VERSION}</strong> · {APP_BUILD_CHANNEL} · {APP_BUILD_DATE}
        </span>
      </div>

      {entries.length === 0 && <p className="muted">No changelog entries found.</p>}

      {entries.map((entry) => (
        <section key={entry.version} className="changelog-entry">
          <div className="changelog-version">
            <h4>
              {entry.version}
              {entry.version === APP_VERSION && <span className="badge-current">Current</span>}
            </h4>
            <span className="muted">{entry.date}</span>
          </div>
          {entry.sections.map((sec) => (
            <div key={sec.title} className="changelog-section">
              <div className={`changelog-section-title ${sectionClass(sec.title)}`}>{sec.title}</div>
              <ul>
                {sec.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
