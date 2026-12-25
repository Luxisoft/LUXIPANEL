// SPDX-License-Identifier: AGPL-3.0-only
import { Fragment } from "react";

/** Paints the `<strong>` and `<code>` marks of a translation; anything else stays as text. */
export default function RichText({ text }: { text: string }) {
  return <>{text.split(/(<(?:strong|code)>[^<]*<\/(?:strong|code)>)/).map((part, index) => {
    const mark = /^<(strong|code)>([^<]*)</.exec(part);
    if (!mark) return <Fragment key={index}>{part}</Fragment>;
    const Tag = mark[1] as "strong" | "code";
    return <Tag key={index}>{mark[2]}</Tag>;
  })}</>;
}
