import { requireAdmin } from "@/lib/auth";
import { BrandHeader } from "@/components/brand-header";

// O layout bloqueia a renderização para quem não é admin, mas não protege as
// páginas sozinho: cada page.tsx e actions.ts de /admin chama requireAdmin().
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-[#F8F7F3] text-[#123F45]">
      <BrandHeader>
        <span className="rounded-full bg-[#4A4165] px-2.5 py-0.5 text-[12px] font-medium text-[#F8F7F3]">
          Coordenação
        </span>
      </BrandHeader>
      {children}
    </div>
  );
}
