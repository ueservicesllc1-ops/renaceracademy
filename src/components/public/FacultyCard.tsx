import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";

export interface FacultyProfile {
  id: string;
  name: string;
  instrument: string;
  specialty: string;
  teachingArea: string;
  biography: string;
  qualifications: string;
  teachingExperience: string;
  photoSrc?: string;
  initials: string;
}

export function FacultyCard({ member }: { member: FacultyProfile }) {
  return (
    <article className="flex flex-col justify-between rounded-[2px] border border-border-gray bg-white p-6">
      <div>
        <div className="flex items-start justify-between gap-3">
          <Avatar
            src={member.photoSrc}
            initials={member.initials}
            name={member.name}
            size="lg"
            tone="dark"
          />
          <Badge variant="gold">{member.instrument}</Badge>
        </div>

        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">
          {member.teachingArea}
        </p>
        <h3 className="mt-1 font-display text-xl font-medium text-charcoal">
          {member.name}
        </h3>
        <p className="mt-0.5 text-xs font-medium text-neutral-gray">
          {member.specialty}
        </p>

        <p className="mt-4 text-sm leading-relaxed text-neutral-gray">
          {member.biography}
        </p>
      </div>

      <dl className="mt-6 space-y-2 border-t border-border-gray pt-4 text-xs">
        <div>
          <dt className="font-semibold text-charcoal">Qualifications</dt>
          <dd className="text-neutral-gray">{member.qualifications}</dd>
        </div>
        <div>
          <dt className="font-semibold text-charcoal">Teaching Experience</dt>
          <dd className="text-neutral-gray">{member.teachingExperience}</dd>
        </div>
      </dl>
    </article>
  );
}
