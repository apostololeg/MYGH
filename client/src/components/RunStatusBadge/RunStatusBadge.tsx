import React from "react";
import { Chip } from "@homecode/ui";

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

  return (
    <Chip size="s" className={cn(S.runStatusBadge, S[tone])}>
      {statusLabel(run)}
    </Chip>
  );
}
