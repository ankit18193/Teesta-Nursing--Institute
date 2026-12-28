import ContentManager from "@/components/admin/ContentManager";

export default function Page() {
  return <ContentManager title="Contact" endpoint="/contact" fields={{"address":"Address","phone":"Phone","email":"Email"}} singleton />;
}
