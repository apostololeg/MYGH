import React from "react";
import { Chip, TextShimmer } from "@homecode/ui";

import {
  RunStatusFields,
  statusLabel,
  statusTone,
} from "../../utils/runStatus";
import { cn } from "../../utils/cn";

import S from "./RunStatusBadge.styl";

type Props = {
  run: RunStatusFields;
};

export default function RunStatusBadge({ run }: Props) {
  const tone = statusTone(run);
  const label = statusLabel(run);
  const inProgress = run.status === "in_progress";

  return (
    <Chip size="s" className={cn(S.runStatusBadge, S[tone])}>
      {inProgress ? (
        <TextShimmer as="span" className={S.shimmer}>
          {label}
        </TextShimmer>
      ) : (
        label
      )}
    </Chip>
  );
}
