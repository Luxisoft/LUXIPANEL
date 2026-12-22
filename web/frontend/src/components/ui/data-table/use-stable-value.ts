// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import * as React from "react";
import { sameValue } from "./helpers";

/** Keep the previous reference while the value is structurally the same. */
export function useStableValue<T>(value: T): T {
  const ref = React.useRef(value);
  if (!sameValue(ref.current, value)) ref.current = value;
  return ref.current;
}
