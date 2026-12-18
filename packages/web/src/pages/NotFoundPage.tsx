import { Compass } from "lucide-react";
import { ButtonLink, Card, EmptyState } from "@/components/ui";

export function NotFoundPage() {
  return (
    <Card>
      <EmptyState
        icon={<Compass size={22} aria-hidden="true" />}
        title="Page not found"
        action={<ButtonLink to="/">Back to today</ButtonLink>}
      />
    </Card>
  );
}
