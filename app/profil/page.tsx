import { getData } from "@/lib/data/server";
import ProfileForm from "@/components/support/profile";
import { Heading } from "@/components/support/ui";

export default function Page() {
  const rows = getData().listing.map(({ id, position, agency, agency_id, agency_short, education, province, city, placement, alternative_provinces, need_type, minimum_age, maximum_age, minimum_gpa, compensation_min, compensation_max, field_status }) =>
    ({ id, position, agency, agency_id, agency_short, education, province, city, placement, alternative_provinces, need_type, minimum_age, maximum_age, minimum_gpa, compensation_min, compensation_max, field_status }));
  return <div className="page-content">
    <Heading title="Profil pelamar" description="Periksa kecocokan awal dengan kriteria yang tercatat. Profil hanya tersimpan di browser ini." />
    <ProfileForm rows={rows} />
  </div>;
}

