"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="page-content" role="alert">
    <div>
      <h1 className="page-title">Halaman gagal dimuat</h1>
      <p className="page-description">Coba muat ulang halaman untuk melanjutkan.</p>
    </div>
    <Button onClick={reset}>Muat ulang</Button>
  </div>;
}
