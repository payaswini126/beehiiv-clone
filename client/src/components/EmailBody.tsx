import type { Block } from '../lib/api';

/** Renders newsletter blocks. {{name}} becomes a friendly placeholder in previews. */
export default function EmailBody({ blocks, name = 'friend' }: { blocks: Block[]; name?: string }) {
  const t = (s = '') => s.replace(/\{\{\s*name\s*\}\}/gi, name);
  return (
    <div className="ebody">
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'heading': return <h2 key={i}>{t(b.text)}</h2>;
          case 'quote': return <blockquote key={i}>{t(b.text)}</blockquote>;
          case 'button': return <p key={i}><a className="ebody__btn" href={b.url || '#'} target="_blank" rel="noopener noreferrer">{t(b.text) || 'Read more'}</a></p>;
          case 'divider': return <hr key={i} />;
          default: return <p key={i}>{t(b.text)}</p>;
        }
      })}
    </div>
  );
}
