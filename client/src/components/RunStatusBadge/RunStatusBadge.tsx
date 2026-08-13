import React from "react";
import { Chip } from "@homecode/ui";

import {
  RunStatusFields,
  statusLabel,
  statusTone,
} from "../../utils/runStatus";

type Props = {
  run: RunStatusFields;
};

export default function RunStatusBadge({ run }: Props) {
  const tone = statusTone(run);

  return (
    <Chip size="s" className={`run-status-badge run-status-badge--${tone}`}>
      {statusLabel(run)}
    </Chip>
  );
}
