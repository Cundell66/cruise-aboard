import { Tag, Waves, Eye, DoorOpen, Accessibility, Bath, Droplets, type LucideIcon } from 'lucide-react';
import styles from '@/app/meraviglia/cabins/10062/cabin.module.css';
import { isNotApplicable } from '@/lib/cabin-display';
const icons: Record<string, LucideIcon> = {'MSC category':Tag, Balcony:Waves, 'Obstructed view':Eye, 'Connecting cabin':DoorOpen, 'Accessible cabin':Accessibility, Bathroom:Bath, Whirlpool:Droplets};
export function CabinFacts({facts}: {facts: readonly (readonly string[])[]}) {
  const applicable = facts.filter(([,value]) => !isNotApplicable(value));
  if (!applicable.length) return null;
  return <dl className={styles.facts}>{applicable.map(([label,value]) => {
    const Icon=icons[label] || Tag;
    return <div key={label}><dt><span className="inline-flex items-center gap-2"><Icon size={16} aria-hidden="true" className="shrink-0" />{label}</span></dt><dd>{value || 'Unknown'}</dd></div>;
  })}</dl>;
}
