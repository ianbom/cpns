import { PersonalLists } from "@/components/support/personal-lists";
import { Heading } from "@/components/support/ui";
import { getData } from "@/lib/data/server";
import { commitments } from "@/lib/data/commitments";

export default function Page() {
  const data = getData();
  const clauses = commitments([...data.requirements, ...data.selectionRules, ...data.additionalInformation]);
  return <div className="page-content">
    <Heading title="Bandingkan formasi" description="Tinjau hingga empat formasi berdampingan, termasuk persyaratan dan sumbernya." />
    <PersonalLists kind="compare" clauses={clauses} />
  </div>;
}
