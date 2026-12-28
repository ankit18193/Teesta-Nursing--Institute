import ContentManager from "@/components/admin/ContentManager";

export default function Page() {
  return <ContentManager title="Notices" endpoint="/notices" fields={{"title":"Title","content":"Notice"}} />;
}
