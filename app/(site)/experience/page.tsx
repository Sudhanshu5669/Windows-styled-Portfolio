import { profile } from '@/src/config/profile';
import { entryOf } from '@/src/plate/figures/banyan/entries';
import { pageMeta } from '@/src/site/meta';
import { typeset } from '@/src/site/typeset';

export const metadata = pageMeta({
  path: '/experience',
  title: 'Experience',
  description: `Where ${profile.name} has worked and studied, plus hackathons.`,
  figure: 'banyan',
});

// Every entry has a trunk of its own on the banyan. `data-entry` says which one lights up when you point at it.

export default function ExperiencePage() {
  return (
    <>
      <div className="intro">
        <h1>Experience</h1>
        <p className="mt-3 text-lead text-soft">
          Where I’ve worked, what I’ve studied, and what has taken root along the way.
        </p>
      </div>

      <div className="body">
        <section className="section">
          <h2>Work</h2>
          {profile.experience.map(job => (
            <Entry key={job.company + job.period} of={job} title={job.title} place={job.company} period={job.period}>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-accent">
                {job.highlights.map(line => <li key={line}>{typeset(line)}</li>)}
              </ul>
            </Entry>
          ))}
        </section>

        <section className="section">
          <h2>Education</h2>
          {profile.education.map(study => (
            <Entry
              key={study.school}
              of={study}
              title={study.degree}
              place={`${study.school}, ${study.place}`}
              period={study.period}
              note={study.note}
            />
          ))}
        </section>

        <section className="section">
          <h2>Hackathons</h2>
          {profile.hackathons.map(event => (
            <Entry key={event.name} of={event} title={event.name}><p className="text-soft">{typeset(event.note)}</p></Entry>
          ))}
        </section>
      </div>
    </>
  );
}

interface EntryProps {
  /** Where it comes from in profile.ts. */
  of: object;
  title: string;
  place?: string;
  period?: string;
  note?: string;
  children?: React.ReactNode;
}

/** One thing you did. The dates sit on the right, where they are easy to scan. */
function Entry({ of, title, place, period, note, children }: EntryProps) {
  return (
    <article className="mt-5" data-entry={entryOf(of)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h3 className="text-lead font-semibold">{title}</h3>
        {period && <p className="text-soft">{period}</p>}
      </div>
      {place && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 text-soft">
          <p>{place}</p>
          {note && <p>{note}</p>}
        </div>
      )}
      {children}
    </article>
  );
}
