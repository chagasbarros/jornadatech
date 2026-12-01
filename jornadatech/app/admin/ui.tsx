// Peças visuais do painel da coordenação. Server Components, sem JS no cliente:
// a dica de cada barra/célula usa o atributo title.

import type { Share } from "@/lib/admin/coordination";

const nf1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });

/** Grupos pequenos (null) aparecem como "—". */
export function pct(value: number | null) {
  return value === null ? "—" : `${nf0.format(value)}%`;
}

export function dec(value: number | null) {
  return value === null ? "—" : nf1.format(value);
}

export function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-14 scroll-mt-6">
      <h2 className="font-[family-name:var(--font-display)] text-[22px] leading-tight tracking-tight md:text-[26px]">
        {title}
      </h2>
      {description && (
        <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[#456A70]">
          {description}
        </p>
      )}
      <div className="mt-5 grid gap-5">{children}</div>
    </section>
  );
}

export function Card({
  title,
  note,
  children,
  className = "",
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-[#D7DDD8] bg-white p-5 ${className}`}>
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {note && <p className="mt-1 text-[12.5px] leading-relaxed text-[#456A70]">{note}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-2xl border border-[#D7DDD8] bg-white p-5">
      <p className="text-[13px] text-[#456A70]">{label}</p>
      <p className="mt-1 text-[28px] font-semibold tabular-nums text-[#0B5A48]">{value}</p>
      {hint && <p className="mt-0.5 text-[12px] text-[#456A70]">{hint}</p>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-[13.5px] text-[#456A70]">{children}</p>;
}

/**
 * Lista de barras horizontais de uma série só. `size` define o comprimento
 * (0–max); `display` é o texto à direita.
 */
export function BarList({
  items,
  max,
}: {
  items: { key: string; label: string; size: number; display: string; title?: string }[];
  max: number;
}) {
  if (items.length === 0) return <Empty>Sem dados para os filtros escolhidos.</Empty>;
  return (
    <ul className="grid gap-2.5">
      {items.map((item) => (
        <li key={item.key} title={item.title} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-[13.5px]">
          <span className="truncate">{item.label}</span>
          <span className="tabular-nums font-medium">{item.display}</span>
          <span className="col-span-2 h-2 rounded-full bg-[#EEF0EC]">
            <span
              className="block h-2 rounded-full bg-[#0B5A48]"
              style={{ width: `${max > 0 ? Math.max(0, Math.min(1, item.size / max)) * 100 : 0}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Fundo da célula: um tom (verde petróleo), mais escuro quanto maior o %. */
function heat(p: number | null) {
  if (p === null || p === 0) return undefined;
  return { backgroundColor: `rgba(11, 90, 72, ${0.08 + (p / 100) * 0.5})` };
}

/**
 * Tabela linha × semestre com o % de cada turma. Colunas de turmas com menos de
 * MIN_GROUP alunos mostram "—".
 */
export function SemesterTable({
  rows,
  semesters,
  semesterCounts,
  rowHeader,
}: {
  rows: { key: string; label: string; total: Share; bySemester: Share[] }[];
  semesters: number[];
  semesterCounts: number[];
  rowHeader: string;
}) {
  if (rows.length === 0) return <Empty>Sem dados para os filtros escolhidos.</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-[13px]">
        <thead>
          <tr className="text-left text-[12px] text-[#456A70]">
            <th className="py-2 pr-3 font-medium">{rowHeader}</th>
            <th className="px-2 py-2 text-right font-medium">Geral</th>
            {semesters.map((sem, i) => (
              <th key={sem} className="px-2 py-2 text-right font-medium" title={`${semesterCounts[i]} alunos`}>
                {sem}º
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-t border-[#EEF0EC]">
              <th scope="row" className="py-2 pr-3 text-left font-normal">
                {row.label}
              </th>
              <td className="px-2 py-2 text-right tabular-nums font-medium" title={`${row.total.count} alunos`}>
                {pct(row.total.pct)}
              </td>
              {row.bySemester.map((cell, i) => (
                <td
                  key={semesters[i]}
                  className="px-2 py-2 text-right tabular-nums"
                  style={heat(cell.pct)}
                  title={
                    cell.pct === null
                      ? `Turma com menos de 3 alunos`
                      : `${cell.count} de ${semesterCounts[i]} alunos do ${semesters[i]}º semestre`
                  }
                >
                  {pct(cell.pct)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
