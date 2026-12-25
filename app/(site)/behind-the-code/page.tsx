import { profile } from '@/src/config/profile';
import Player from '@/src/music/Player';
import { measure } from '@/src/music/tracks';
import { pageMeta } from '@/src/site/meta';
import { typeset } from '@/src/site/typeset';

export const metadata = pageMeta({
  path: '/behind-the-code',
  title: 'Behind the code',
  description: `The stories of ${profile.name} that aren’t about code, starting with music.`,
  figure: 'vishwaroop',
});

export default function BehindTheCodePage() {
  return (
    <>
      <div className="intro">
        <h1>Behind the code…</h1>
        {/* Narrow enough to stay out of his crown. */}
        <p className="mt-3 text-lead text-soft lg:max-w-64">Stories of me other than the code I’ve worked on.</p>
      </div>

      <div className="body">
        {profile.stories.map(({ title, text, music = [] }) => (
          <section key={title} className="section">
            <h2>{typeset(title)}</h2>
            {text ? text.map(paragraph => <p key={paragraph} className="mt-3">{typeset(paragraph)}</p>) : <p className="mt-3 text-soft">Coming soon.</p>}
            {music.map(track => (
              <div key={track.file} className="mt-8">
                <Player {...measure(track)} />
                <noscript><audio controls preload="none" src={`/music/${track.file}`} /></noscript>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
