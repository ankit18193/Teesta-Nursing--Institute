import ContentManager from "@/components/admin/ContentManager";

export default function Page() {
  return <ContentManager title="News" endpoint="/news" fields={{"title":"Title","description":"Story","image":"Image HTTPS URL (optional)","pdf":"Document HTTPS URL (optional)"}} />;
}
