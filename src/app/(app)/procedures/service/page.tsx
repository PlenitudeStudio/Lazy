import { DomainProcedures } from "../DomainProcedures";

export const dynamic = "force-dynamic";

export default async function ServicePage() {
  return <DomainProcedures domain="service" />;
}
