import ProfileForm from "@/components/support/profile";
import { Heading } from "@/components/support/ui";

export default function Page() {
  return <div className="page-content">
    <Heading title="Profil pelamar" description="Periksa kecocokan awal dengan kriteria yang tercatat. Profil hanya tersimpan di browser ini." />
    <ProfileForm />
  </div>;
}

