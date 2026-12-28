import ContentManager from "@/components/admin/ContentManager";

export default function Page() {
  return <ContentManager title="Courses" endpoint="/courses" fields={{"title":"Title","duration":"Duration (optional)","description":"Description","eligibility":"Eligibility (optional)"}} />;
}
