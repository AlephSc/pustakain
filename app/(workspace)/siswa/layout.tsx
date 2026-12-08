import RoleGuard from "@/app/components/RoleGuard";

export default function SiswaLayout({ children }: { children: React.ReactNode }) {
  return <RoleGuard role="siswa">{children}</RoleGuard>;
}
