import ContentManager from "@/components/admin/ContentManager";

export default function Page() {
  return <ContentManager title="Downloads" endpoint="/downloads" fields={{"title":"Title","url":"Document HTTPS URL"}} />;
}
