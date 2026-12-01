import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getCoordinationReport } from "@/lib/admin/reports";
import { MIN_GROUP, parseFilters, profileOptions } from "@/lib/admin/coordination";
import { COURSES, getCourse } from "@/lib/career/courses";
import { RECOMMENDATION_LABELS } from "@/lib/career/gap-analysis";
import { STEP_LABELS } from "@/lib/journey";
import { BarList, Card, Empty, Section, SemesterTable, Stat, dec, pct } from "./ui";

export const metadata = { title: "Painel da coordenação · Jornada Tech" };

const FIT_LABELS = { YES: "Sim", PARTIAL: "Em parte", NO: "Não" } as const;
const KIND_LABELS = { TECH: "Técnicas", BEHAVIORAL: "Comportamentais" } as const;
const HORIZON_LABELS = { SHORT: "Curto prazo", MEDIUM: "Médio prazo" } as const;

const NAV = [
  ["visao-geral", "Visão geral"],
  ["turmas", "Perfil das turmas"],
  ["competencias", "Competências"],
  ["curriculo", "Uso para o currículo"],
  ["percepcao", "Percepção do aluno"],
] as const;

export default async function AdminPage(props: PageProps<"/admin">) {
  await requireAdmin();
  const filters = parseFilters(await props.searchParams);
  const r = await getCoordinationReport(filters);

  const maxSemesters = filters.course ? getCourse(filters.course)!.semesters : 8;
  const semesterCounts = r.bySemester.map((s) => s.count);
  const maxSemCount = Math.max(0, ...semesterCounts);

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 md:py-16">
      <h1 className="font-[family-name:var(--font-display)] text-[30px] leading-tight tracking-tight md:text-[36px]">
        Painel da coordenação
      </h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#456A70]">
        Indicadores pedagógicos da Jornada Tech, sempre agregados e anônimos. Grupos com menos
        de {MIN_GROUP} alunos aparecem como &quot;—&quot;. A autoavaliação é a percepção do próprio
        aluno, não uma medição: leia como &quot;os alunos se avaliam abaixo de X&quot;.
      </p>

      {/* Filtros: formulário GET, sem JavaScript. */}
      <form className="mt-8 flex flex-wrap items-end gap-3 rounded-2xl border border-[#D7DDD8] bg-white p-4">
        <Select label="Curso" name="curso" value={filters.course}>
          <option value="">Todos os cursos</option>
          {COURSES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select label="Semestre" name="semestre" value={filters.semester?.toString()}>
          <option value="">Todos</option>
          {Array.from({ length: maxSemesters }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {i + 1}º semestre
            </option>
          ))}
        </Select>
        <Select label="Perfil profissional" name="perfil" value={filters.profile}>
          <option value="">Todos os perfis</option>
          {profileOptions(filters.course).map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </Select>
        <button
          type="submit"
          className="h-10 rounded-full bg-[#0B5A48] px-5 text-[14px] font-medium text-[#F8F7F3] transition-colors hover:bg-[#09493B]"
        >
          Aplicar
        </button>
        {(filters.course || filters.semester || filters.profile) && (
          <Link href="/admin" className="h-10 px-2 text-[14px] leading-10 text-[#456A70] underline-offset-4 hover:underline">
            Limpar filtros
          </Link>
        )}
      </form>

      <nav aria-label="Seções" className="mt-5 flex flex-wrap gap-2 text-[13px]">
        {NAV.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="rounded-full border border-[#D7DDD8] px-3 py-1 text-[#456A70] transition-colors hover:border-[#0B5A48] hover:text-[#0B5A48]"
          >
            {label}
          </a>
        ))}
      </nav>

      {/* ---------------- Visão geral ---------------- */}
      <Section id="visao-geral" title="Visão geral">
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat
            label="Alunos"
            value={r.total}
            hint={r.withoutCourse > 0 ? `${r.withoutCourse} ainda sem curso informado` : undefined}
          />
          <Stat label="Jornadas concluídas" value={r.completed} />
          <Stat label="Taxa de conclusão" value={pct(r.completionRate)} />
        </div>
        <Card title="Em que etapa os alunos estão">
          <BarList
            max={Math.max(0, ...r.funnel.map((f) => f.count))}
            items={r.funnel.map(({ step, count }) => ({
              key: step,
              label: step === "DONE" ? "Concluída" : STEP_LABELS[step],
              size: count,
              display: String(count),
            }))}
          />
        </Card>
      </Section>

      {/* ---------------- Perfil das turmas ---------------- */}
      <Section
        id="turmas"
        title="Perfil das turmas"
        description="Quem são os alunos, o que desperta curiosidade e que carreira escolhem em cada semestre. Compare a primeira e a última coluna para ver se o interesse muda ao longo do curso."
      >
        <Card title="Alunos por semestre">
          <BarList
            max={maxSemCount}
            items={r.bySemester.map(({ semester, count }) => ({
              key: String(semester),
              label: `${semester}º semestre`,
              size: count,
              display: String(count),
            }))}
          />
        </Card>
        <Card title="Áreas de curiosidade" note="% dos alunos de cada turma que marcaram a área (cada aluno pode marcar várias).">
          <SemesterTable
            rowHeader="Área"
            semesters={r.semesters}
            semesterCounts={semesterCounts}
            rows={r.curiosities.map((c) => ({ key: c.name, label: c.name, total: c.total, bySemester: c.bySemester }))}
          />
        </Card>
        <Card title="Perfil profissional escolhido" note="% dos alunos de cada turma que já escolheram o perfil.">
          <SemesterTable
            rowHeader="Perfil"
            semesters={r.semesters}
            semesterCounts={semesterCounts}
            rows={r.profiles.map((p) => ({ key: p.id, label: p.title, total: p.total, bySemester: p.bySemester }))}
          />
        </Card>
      </Section>

      {/* ---------------- Competências ---------------- */}
      <Section
        id="competencias"
        title="Competências"
        description={`Notas da autoavaliação (0 a 5) dos alunos que já se avaliaram. O mínimo esperado em cada competência é o nível 3 ("Faço sozinho, consultando referências"). Use os filtros para ver por perfil e por semestre.`}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat
            label="Compatibilidade média com o perfil"
            value={r.compatibility.overall === null ? "—" : `${dec(r.compatibility.overall)}%`}
            hint={`${r.compatibility.n} alunos avaliados`}
          />
          {r.kinds.map((k) => (
            <Stat
              key={k.kind}
              label={`Nota média · ${KIND_LABELS[k.kind]}`}
              value={dec(k.avg)}
              hint={`${pct(k.belowMin)} das notas abaixo do mínimo`}
            />
          ))}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <Card
            title="Compatibilidade média por semestre"
            note="Se sobe ao longo do curso, é um indício de que o curso desenvolve as competências."
          >
            <BarList
              max={100}
              items={r.compatibility.bySemester.map(({ semester, n, avg }) => ({
                key: String(semester),
                label: `${semester}º semestre`,
                size: avg ?? 0,
                display: avg === null ? "—" : `${dec(avg)}%`,
                title: `${n} alunos avaliados`,
              }))}
            />
          </Card>
          <Card
            title="Mais alunos abaixo do mínimo"
            note="% dos alunos que avaliaram a competência e se deram nota menor que 3."
          >
            <BarList
              max={100}
              items={r.belowMin.map((s) => ({
                key: s.id,
                label: s.name,
                size: s.belowMin!,
                display: `${pct(s.belowMin)} · ${s.belowMinCount}`,
                title: `${s.belowMinCount} de ${s.n} alunos abaixo do nível 3`,
              }))}
            />
          </Card>
        </div>

        <Card
          title="Nota média de cada competência"
          note="Ordenada da menor para a maior nota. Na trilha: % dos alunos com a competência no perfil para quem ela entrou nas 5 lacunas prioritárias."
        >
          {r.skills.length === 0 ? (
            <Empty>Nenhuma autoavaliação para os filtros escolhidos.</Empty>
          ) : (
            <div className="max-h-[32rem] overflow-auto">
              <table className="w-full min-w-[640px] border-collapse text-[13px]">
                <thead className="sticky top-0 bg-white">
                  <tr className="text-left text-[12px] text-[#456A70]">
                    <th className="py-2 pr-3 font-medium">Competência</th>
                    <th className="px-2 py-2 font-medium">Tipo</th>
                    <th className="px-2 py-2 text-right font-medium">Alunos</th>
                    <th className="px-2 py-2 font-medium">Nota média</th>
                    <th className="px-2 py-2 text-right font-medium">Abaixo do mínimo</th>
                    <th className="px-2 py-2 text-right font-medium">Na trilha</th>
                  </tr>
                </thead>
                <tbody>
                  {r.skills.map((s) => (
                    <tr key={s.id} className="border-t border-[#EEF0EC]">
                      <th scope="row" className="py-2 pr-3 text-left font-normal">{s.name}</th>
                      <td className="px-2 py-2 text-[#456A70]">{s.kind === "TECH" ? "Técnica" : "Comport."}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{s.n}</td>
                      <td className="px-2 py-2">
                        <span className="flex items-center gap-2">
                          <span className="h-1.5 w-20 rounded-full bg-[#EEF0EC]">
                            <span
                              className="block h-1.5 rounded-full bg-[#0B5A48]"
                              style={{ width: `${((s.avg ?? 0) / 5) * 100}%` }}
                            />
                          </span>
                          <span className="tabular-nums font-medium">{dec(s.avg)}</span>
                        </span>
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums">{pct(s.belowMin)}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{pct(s.trackPct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </Section>

      {/* ---------------- Uso para o currículo ---------------- */}
      <Section
        id="curriculo"
        title="Uso para o currículo"
        description="Lacunas recorrentes podem orientar monitorias, oficinas, disciplinas optativas ou cursos de extensão."
      >
        <Card
          title="Lacunas mais recorrentes"
          note="Competências que mais aparecem na trilha sugerida, com o tipo de ação que o sistema recomenda com mais frequência."
        >
          {r.topGaps.length === 0 ? (
            <Empty>Sem lacunas para os filtros escolhidos.</Empty>
          ) : (
            <ol className="grid gap-3">
              {r.topGaps.map((s, i) => (
                <li key={s.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 text-[13.5px]">
                  <span className="tabular-nums text-[#456A70]">{i + 1}.</span>
                  <span>
                    {s.name}
                    {s.recommendation && (
                      <span className="block text-[12px] text-[#456A70]">
                        {RECOMMENDATION_LABELS[s.recommendation]}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums font-medium" title={`${s.inTrack} alunos com a competência na trilha`}>
                    {s.inTrack} {s.inTrack === 1 ? "aluno" : "alunos"}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card
          title="Competências acrescentadas pelos alunos"
          note="Itens que os alunos colocaram no Canvas além das sugestões do sistema."
        >
          <BarList
            max={Math.max(0, ...r.addedSkills.map((s) => s.count))}
            items={r.addedSkills.map((s) => ({
              key: s.name,
              label: s.name,
              size: s.count,
              display: String(s.count),
            }))}
          />
        </Card>

        {!r.texts.shown ? (
          <Card title="Objetivos e metas escritos pelos alunos">
            <Empty>
              Os textos só aparecem quando o filtro reúne pelo menos {MIN_GROUP} alunos, para não
              identificar ninguém.
            </Empty>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            <Card
              title={`Objetivos profissionais (${r.texts.objectives.length})`}
              note="Texto livre do Canvas, em ordem alfabética. Curso e semestre só aparecem em turmas com 3 ou mais alunos."
            >
              <QuoteList quotes={r.texts.objectives} />
            </Card>
            <Card
              title={`Metas do plano de ação (${r.texts.goals.length})`}
              note="Objetivo — ação, em ordem alfabética."
            >
              <QuoteList
                quotes={r.texts.goals.map((g) => ({
                  ...g,
                  context: [HORIZON_LABELS[g.horizon], g.context].filter(Boolean).join(" · "),
                }))}
              />
            </Card>
          </div>
        )}
      </Section>

      {/* ---------------- Percepção do aluno ---------------- */}
      <Section
        id="percepcao"
        title="Percepção do aluno"
        description="Respostas do questionário de fechamento. Só existem para quem concluiu a jornada depois da atualização do questionário."
      >
        <div className="grid gap-5 md:grid-cols-2">
          <Card
            title="As competências sugeridas fazem sentido?"
            note={`${r.perception.fitN} respostas. Mostra se o catálogo está alinhado à realidade do curso.`}
          >
            <BarList
              max={100}
              items={r.perception.fit.map((f) => ({
                key: f.answer,
                label: FIT_LABELS[f.answer],
                size: f.pct ?? 0,
                display: `${pct(f.pct)} · ${f.count}`,
              }))}
            />
          </Card>
          <Card
            title={`Clareza sobre o próximo passo · média ${dec(r.perception.clarityAvg)}`}
            note={`${r.perception.clarityN} respostas, de 1 (nada claro) a 5 (muito claro).`}
          >
            <BarList
              max={100}
              items={r.perception.clarity.map((c) => ({
                key: String(c.level),
                label: `Nota ${c.level}`,
                size: c.pct ?? 0,
                display: `${pct(c.pct)} · ${c.count}`,
              }))}
            />
          </Card>
        </div>
      </Section>
    </main>
  );
}

function Select({
  label,
  name,
  value,
  children,
}: {
  label: string;
  name: string;
  value: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1 text-[12px] font-medium text-[#456A70]">
      {label}
      <select
        name={name}
        defaultValue={value ?? ""}
        className="h-10 min-w-48 rounded-xl border border-[#D7DDD8] bg-[#F8F7F3] px-3 text-[14px] font-normal text-[#123F45]"
      >
        {children}
      </select>
    </label>
  );
}

function QuoteList({ quotes }: { quotes: { text: string; context: string | null }[] }) {
  if (quotes.length === 0) return <Empty>Nenhum texto para os filtros escolhidos.</Empty>;
  return (
    <ul className="grid max-h-96 gap-3 overflow-auto pr-1">
      {quotes.map((q, i) => (
        <li key={i} className="border-l-2 border-[#4A4165]/40 pl-3 text-[13.5px] leading-relaxed">
          “{q.text}”
          {q.context && <span className="block text-[12px] text-[#456A70]">{q.context}</span>}
        </li>
      ))}
    </ul>
  );
}
