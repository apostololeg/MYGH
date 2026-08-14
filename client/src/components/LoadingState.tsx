import React from "react";
import { AssistiveText, Container, Spinner } from "@homecode/ui";

import S from "./LoadingState.styl";

export default function LoadingState({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Container vertical alignItemsCenter className={S.loadingState}>
      <Spinner />
      <AssistiveText>{children}</AssistiveText>
    </Container>
  );
}
