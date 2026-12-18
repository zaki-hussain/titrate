import { Compass } from "lucide-react";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" />
      <Card>
        <EmptyState
          icon={<Compass size={22} aria-hidden="true" />}
          title="This page does not exist"
          action={<ButtonLink to="/">Back to today</ButtonLink>}
        />
      </Card>
    </>
  );
}
