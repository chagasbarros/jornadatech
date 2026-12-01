import { requireAdmin } from "@/lib/auth";
import { getAdminOverview } from "@/lib/admin/reports";
import { STEP_LABELS } from "@/lib/journey";

export const metadata = { title: "Painel da coordenação · Jornada Tech" };

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-[#D7DDD8] bg-white p-5">
      <p className="text-[13px] text-[#456A70]">{label}</p>
      <p className="mt-1 text-[28px] font-semibold tabular-nums text-[#0B5A48]">
        {value}
      </p>
    </div>
  );
}

export default async function AdminPage() {
  await requireAdmin();
  const { total, completed, byStep, byCourse } = await getAdminOverview();
  const rate = total ? Math.round((completed / total) * 100) : 0;

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 md:py-16">
      <h1 className="font-[family-name:var(--font-display)] text-[30px] leading-tight tracking-tight md:text-[36px]">
        Painel da coordenação
      </h1>
      <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-[#456A70]">
        Visão geral dos alunos na Jornada Tech. Os números são agregados e não
        identificam alunos.
      </p>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        <Stat label="Alunos cadastrados" value={total} />
        <Stat label="Jornadas concluídas" value={completed} />
        <Stat label="Taxa de conclusão" value={`${rate}%`} />
      </section>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-[#D7DDD8] bg-white p-5">
          <h2 className="text-[15px] font-semibold">Alunos por curso</h2>
          <ul className="mt-3 divide-y divide-[#EEF0EC] text-[14px]">
            {byCourse.map((c) => (
              <li key={c.id} className="flex justify-between gap-4 py-2">
                <span>{c.name}</span>
                <span className="tabular-nums font-medium">{c.count}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-[#D7DDD8] bg-white p-5">
          <h2 className="text-[15px] font-semibold">Etapa atual</h2>
          <ul className="mt-3 divide-y divide-[#EEF0EC] text-[14px]">
            {byStep.map(({ step, count }) => (
              <li key={step} className="flex justify-between gap-4 py-2">
                <span>{step === "DONE" ? "Concluída" : STEP_LABELS[step]}</span>
                <span className="tabular-nums font-medium">{count}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
