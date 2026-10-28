/**
 * Seções da landing alimentadas pela API: equipe e publicações (componentes de servidor:
 * o HTML já chega pronto, sem esqueleto de carregamento). Todo texto vindo da API é escapado
 * pelo React.
 */

import { initials } from "@/lib/text";
import type { Field, ResearchMember } from "@/types/api";

import { staggerClass } from "@/lib/stagger";

function EmptyState({ message }: { message: string }) {
  return <p className="empty-state">{message}</p>;
}

/** Grade "Equipe". */
export function TeamGrid({ team }: { team: ResearchMember[] | null }) {
  if (!team) return <EmptyState message="Conteúdo indisponível no momento." />;
  if (!team.length) return <EmptyState message="A equipe ainda não foi cadastrada." />;
  return (
    <div className="team-grid">
      {team.map((member, i) => (
        <article key={member.id} className={`team-card ${staggerClass(i)}`}>
          <div className="team-card-head">
            <div className="team-avatar" aria-hidden="true">
              {initials(member.nome)}
            </div>
            <div>
              <h3>{member.nome}</h3>
              <div className="team-role">{member.cargo}</div>
            </div>
          </div>
          <p className="team-bio">{member.bio}</p>
          <div className="team-meta">
            <span>{member.instituicao}</span>
            <span className="badge badge-method">{member.area}</span>
          </div>
        </article>
      ))}
    </div>
  );
}

/** Os trabalhos mais recentes de todos os campos, do mais novo para o mais antigo. */
export function latestPapers(fields: Field[], limit: number) {
  return fields
    .flatMap((field) => (field.academicPapers ?? []).map((paper) => ({ ...paper, campo: field.nome })))
    .sort((a, b) => b.ano - a.ano)
    .slice(0, limit);
}

/** Lista "Publicações". */
export function PublicationsList({ fields, limit = 3 }: { fields: Field[] | null; limit?: number }) {
  if (!fields) return <EmptyState message="Conteúdo indisponível no momento." />;
  const papers = latestPapers(fields, limit);
  if (!papers.length) return <EmptyState message="Nenhuma publicação cadastrada ainda." />;
  return (
    <div className="publication-grid">
      {papers.map((paper, i) => (
        <article key={`${paper.campo}-${paper.titulo}`} className={`publication-card ${staggerClass(i)}`}>
          <div className="publication-top">
            <span className="badge badge-gas">{paper.tipo}</span>
            <span className="badge badge-test">Teste</span>
            <span className="publication-year">{paper.ano}</span>
          </div>
          <h3>{paper.titulo}</h3>
          <p>{paper.resumo}</p>
          <div className="publication-meta">
            {paper.autor} • {paper.campo}
          </div>
        </article>
      ))}
    </div>
  );
}
