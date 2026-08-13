import React from "react";
import { AssistiveText, Container, Spinner } from "@homecode/ui";

export default function LoadingState({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Container vertical alignItemsCenter className="loading-state">
      <Spinner />
      <AssistiveText>{children}</AssistiveText>
    </Container>
  );
}
