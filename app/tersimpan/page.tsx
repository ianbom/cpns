import { PersonalLists } from "@/components/support/personal-lists";
import { Heading } from "@/components/support/ui";

export default function Page() {
  return <div className="page-content">
    <Heading title="Formasi tersimpan" description="Kelola kategori, prioritas, dan catatan. Perubahan tersimpan di browser ini." />
    <PersonalLists kind="saved" />
  </div>;
}
