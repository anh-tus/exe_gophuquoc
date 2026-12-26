import { categoryDetailLabel, type Lang, type ServiceCategory, type ServiceDetail } from '../../app/catalog';

/**
 * Category-specific facts. Phone numbers written for the demo are left out: a made-up
 * number may belong to a real person.
 */
export default function ServiceDetailPanel({ detail, category, lang }: { detail: ServiceDetail; category: ServiceCategory; lang: Lang }) {
  const vi = lang === 'vi';
  const facts = (detail.facts ?? []).filter((fact) => !(fact.illustrative && fact.labelEn === 'Phone'));
  const groups = [
    { label: vi ? detail.listLabelVi : detail.listLabelEn, entries: (vi ? detail.listVi : detail.listEn) ?? [] },
    { label: vi ? detail.chipsLabelVi : detail.chipsLabelEn, entries: (vi ? detail.chipsVi : detail.chipsEn) ?? [] },
  ].filter((group) => group.label && group.entries.length);
  if (!facts.length && !groups.length) return null;

  return (
    <section className="mt-5 border-t border-line pt-4">
      <h3 className="font-bold">{categoryDetailLabel[category][lang]}</h3>
      <dl className="mt-2">
        {facts.map((fact) => (
          <div key={fact.labelVi} className="flex justify-between gap-4 py-1.5">
            <dt className="text-muted">{vi ? fact.labelVi : fact.labelEn}</dt>
            <dd className="text-right font-semibold">{vi ? fact.valueVi : fact.valueEn}</dd>
          </div>
        ))}
        {groups.map((group) => (
          <div key={group.label} className="py-1.5">
            <dt className="text-muted">{group.label}</dt>
            <dd>{group.entries.join(', ')}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
